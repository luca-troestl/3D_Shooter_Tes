import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { StoryMovement } from '../movement/StoryMovement';
import { MeleeCombat, MeleeCombatCallbacks, SwordAttackResult } from '../combat/MeleeCombat';
import { Pistol } from '../weapons/Pistol';
import { clamp } from '../../utils';

/**
 * Story Mode Player
 * Simplified movement - NO wallrunning, NO dash, NO slide
 * Starts with only sword, can unlock pistol later
 */

export type StoryWeaponType = 'sword' | 'pistol';

export class StoryPlayer {
  private camera: THREE.PerspectiveCamera;
  private scene: THREE.Scene;
  private world: CANNON.World;
  private body: CANNON.Body;
  
  // Movement (simplified - no wallrun)
  private movement: StoryMovement;
  
  // Combat
  private meleeCombat: MeleeCombat;
  private pistol: Pistol | null = null;
  private hasPistol: boolean = false;
  private currentWeapon: StoryWeaponType = 'sword';
  
  // Stats
  private health: number = 100;
  private maxHealth: number = 100;
  
  // Camera control
  private yaw: number = 0;
  private pitch: number = 0;
  private sensitivity: number = 0.002;
  private baseFov: number = 75;
  
  // Visual effects
  private recoilOffset: number = 0;
  private targetRecoil: number = 0;
  private cameraSway: number = 0;
  
  // Weapon visuals
  private weaponGroup: THREE.Group;
  private weaponBob: THREE.Vector3 = new THREE.Vector3();
  private weaponSway: THREE.Vector2 = new THREE.Vector2();
  private lastMouseDelta: THREE.Vector2 = new THREE.Vector2();
  
  // Player light (so you can always see around you)
  private playerLight: THREE.PointLight;

  constructor(
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    world: CANNON.World
  ) {
    this.camera = camera;
    this.scene = scene;
    this.world = world;
    
    // Create physics body
    this.body = this.createBody();
    world.addBody(this.body);
    
    // Create simplified movement (NO wallrun)
    this.movement = new StoryMovement();
    this.movement.setBody(this.body);
    this.movement.setCallbacks({
      onJump: () => {
        // Jump sound handled elsewhere
      },
      onLand: (velocity) => {
        // Land sound
      }
    });
    
    // Create melee combat
    this.meleeCombat = new MeleeCombat(scene);
    
    // Create weapon display group
    this.weaponGroup = new THREE.Group();
    this.camera.add(this.weaponGroup);
    
    // Create player light - subtle ambient light around player
    this.playerLight = new THREE.PointLight(0xffffff, 0.8, 12);
    this.playerLight.position.set(0, 0, 0);
    this.camera.add(this.playerLight);
    
    // Set camera FOV
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  private createBody(): CANNON.Body {
    const shape = new CANNON.Sphere(0.5);
    const body = new CANNON.Body({
      mass: 70,
      position: new CANNON.Vec3(0, 2, 0),
      linearDamping: 0.9,
      angularDamping: 0.99
    });
    body.addShape(shape, new CANNON.Vec3(0, 0, 0));
    body.addShape(shape, new CANNON.Vec3(0, 0.5, 0));
    body.fixedRotation = true;
    
    return body;
  }

  setSensitivity(value: number): void {
    this.sensitivity = value * 0.002;
  }

  setBaseFov(fov: number): void {
    this.baseFov = fov;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  reset(position: THREE.Vector3): void {
    this.body.position.set(position.x, position.y, position.z);
    this.body.velocity.set(0, 0, 0);
    this.body.angularVelocity.set(0, 0, 0);
    
    this.health = this.maxHealth;
    this.yaw = 0;
    this.pitch = 0;
    this.recoilOffset = 0;
    this.targetRecoil = 0;
    
    this.movement.reset();
    this.meleeCombat.reset();
    
    if (this.pistol) {
      this.pistol.reset();
    }
  }

  setMeleeCallbacks(callbacks: MeleeCombatCallbacks): void {
    this.meleeCombat.setCallbacks(callbacks);
  }

  update(
    deltaTime: number,
    input: any,
    currentTime: number
  ): { meleeHit: SwordAttackResult | null; movementState: string } {
    // Handle look
    this.handleLook(input);
    this.lastMouseDelta.set(input.mouseDeltaX, input.mouseDeltaY);
    
    // Get look direction
    const lookDir = this.getLookDirection();
    
    // Update movement (NO wallrun check - removed)
    this.movement.update(
      deltaTime,
      {
        forward: input.forward,
        backward: input.backward,
        left: input.left,
        right: input.right,
        jump: input.jump,
        sprint: input.sprint
      },
      lookDir,
      () => this.checkGrounded()
    );
    
    // Handle weapon switching (only if has pistol)
    if (this.hasPistol) {
      if (input.weapon1 && this.currentWeapon !== 'sword') {
        this.currentWeapon = 'sword';
      } else if (input.weapon2 && this.currentWeapon !== 'pistol') {
        this.currentWeapon = 'pistol';
      }
    }
    
    // Handle reload (pistol only)
    if (input.reload && this.pistol && this.currentWeapon === 'pistol') {
      this.pistol.startReload(currentTime);
    }
    
    // Update pistol reload
    if (this.pistol) {
      this.pistol.updateReload(currentTime);
      this.pistol.update(deltaTime);
    }
    
    // Handle melee attack
    let meleeResult: SwordAttackResult | null = null;
    if (input.melee && this.meleeCombat.canAttack(currentTime)) {
      this.meleeCombat.startAttack(currentTime);
    }
    
    // Update melee combat
    meleeResult = this.meleeCombat.update(
      deltaTime,
      currentTime,
      this.camera.position,
      lookDir,
      this.camera.rotation
    );
    
    // Keep sword visible when equipped - positioned in lower right, out of view
    const swordGroup = (this.meleeCombat as any).swordGroup;
    if (swordGroup && this.currentWeapon === 'sword') {
      // Position sword in lower right corner, angled down
      const swordBasePos = new THREE.Vector3(0.5, -0.5, -0.3);
      swordBasePos.applyQuaternion(this.camera.quaternion);
      swordGroup.position.copy(this.camera.position).add(swordBasePos);
      swordGroup.rotation.copy(this.camera.rotation);
      swordGroup.rotation.x += Math.PI / 4;  // Angle down
      swordGroup.rotation.z += Math.PI / 2;  // Rotated to side
      swordGroup.rotation.y += Math.PI / 8;
      swordGroup.scale.setScalar(0.7);  // Slightly smaller
      swordGroup.visible = true;
    } else if (swordGroup) {
      swordGroup.visible = false;
    }
    
    // Update recoil
    this.updateRecoil(deltaTime);
    
    // Sync camera with body
    this.syncCameraWithBody(deltaTime);
    
    // Update weapon mesh
    this.updateWeaponMesh(deltaTime);
    
    return {
      meleeHit: meleeResult,
      movementState: this.movement.getState()
    };
  }

  private handleLook(input: any): void {
    this.yaw -= input.mouseDeltaX * this.sensitivity;
    this.pitch -= input.mouseDeltaY * this.sensitivity;
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.1, Math.PI / 2 - 0.1);
  }

  private updateRecoil(deltaTime: number): void {
    this.recoilOffset = THREE.MathUtils.lerp(
      this.recoilOffset,
      this.targetRecoil,
      deltaTime * 20
    );
    this.targetRecoil *= Math.max(0, 1 - 15 * deltaTime);
    
    if (Math.abs(this.targetRecoil) < 0.001) {
      this.targetRecoil = 0;
    }
  }

  private checkGrounded(): boolean {
    const start = new CANNON.Vec3(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
    const end = new CANNON.Vec3(
      this.body.position.x,
      this.body.position.y - 1.1,
      this.body.position.z
    );
    
    const result = new CANNON.RaycastResult();
    this.world.raycastClosest(start, end, { skipBackfaces: true }, result);
    
    return result.hasHit && result.distance < 1.0;
  }

  private syncCameraWithBody(deltaTime: number): void {
    const targetPos = new THREE.Vector3(
      this.body.position.x,
      this.body.position.y + 0.7,
      this.body.position.z
    );
    
    // Add head bob
    const headBob = this.movement.getHeadBob();
    const state = this.movement.getState();
    const bobIntensity = state === 'running' ? 0.06 : 0.03;
    targetPos.y += Math.sin(headBob) * bobIntensity;
    targetPos.x += Math.cos(headBob * 0.5) * (bobIntensity * 0.3);
    
    // Smooth camera
    this.camera.position.lerp(targetPos, Math.min(1, deltaTime * 40));
    
    // Apply rotation
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch + this.recoilOffset + this.cameraSway;
    this.camera.rotation.z = 0;
    
    // Decay camera sway
    this.cameraSway *= 0.95;
  }

  private updateWeaponMesh(deltaTime: number): void {
    if (!this.pistol || this.currentWeapon !== 'pistol') return;
    
    // Position pistol in view
    const pistolGroup = this.pistol.getGroup();
    const basePos = new THREE.Vector3(0.2, -0.15, -0.35);
    
    // Add bob
    const speed = this.movement.getVelocity().length();
    const headBob = this.movement.getHeadBob();
    
    if (speed > 2) {
      this.weaponBob.x = Math.sin(headBob) * 0.015;
      this.weaponBob.y = Math.abs(Math.cos(headBob)) * 0.01;
    } else {
      this.weaponBob.lerp(new THREE.Vector3(), deltaTime * 5);
    }
    
    // Add sway
    const targetSwayX = -this.lastMouseDelta.x * 0.0003;
    const targetSwayY = -this.lastMouseDelta.y * 0.0002;
    this.weaponSway.x = THREE.MathUtils.lerp(this.weaponSway.x, targetSwayX, deltaTime * 8);
    this.weaponSway.y = THREE.MathUtils.lerp(this.weaponSway.y, targetSwayY, deltaTime * 8);
    
    const offset = basePos.clone()
      .add(this.weaponBob)
      .add(new THREE.Vector3(this.weaponSway.x, this.weaponSway.y, 0));
    
    // Apply to pistol
    const worldPos = offset.clone().applyQuaternion(this.camera.quaternion);
    pistolGroup.position.copy(this.camera.position).add(worldPos);
    pistolGroup.rotation.copy(this.camera.rotation);
    
    pistolGroup.visible = true;
  }

  applyCameraSway(amount: number): void {
    this.cameraSway = amount;
  }

  getLookDirection(): THREE.Vector3 {
    const direction = new THREE.Vector3(0, 0, -1);
    direction.applyQuaternion(this.camera.quaternion);
    return direction;
  }

  getPosition(): THREE.Vector3 {
    return new THREE.Vector3(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
  }

  getEyePosition(): THREE.Vector3 {
    return this.camera.position.clone();
  }

  getMovement(): StoryMovement {
    return this.movement;
  }

  getMeleeCombat(): MeleeCombat {
    return this.meleeCombat;
  }

  // Pistol methods
  unlockPistol(): void {
    this.hasPistol = true;
    this.pistol = new Pistol();
    this.scene.add(this.pistol.getGroup());
    this.currentWeapon = 'pistol'; // Auto-equip
  }

  getPistol(): Pistol | null {
    return this.pistol;
  }

  getCurrentWeaponType(): StoryWeaponType {
    return this.currentWeapon;
  }

  firePistol(currentTime: number): { direction: THREE.Vector3 } | null {
    if (!this.pistol || this.currentWeapon !== 'pistol') return null;
    
    const result = this.pistol.fire(currentTime);
    if (result) {
      this.targetRecoil += 0.02;
    }
    return result;
  }

  // Health
  takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }

  getHealth(): number {
    return this.health;
  }

  getMaxHealth(): number {
    return this.maxHealth;
  }

  getIsDead(): boolean {
    return this.health <= 0;
  }

  setHealth(value: number): void {
    this.health = clamp(value, 0, this.maxHealth);
  }

  destroy(scene: THREE.Scene, world: CANNON.World): void {
    world.removeBody(this.body);
    this.meleeCombat.destroy();
    
    if (this.pistol) {
      scene.remove(this.pistol.getGroup());
    }
    
    this.camera.remove(this.weaponGroup);
    this.camera.remove(this.playerLight);
  }
}

