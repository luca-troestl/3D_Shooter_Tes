import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { InputState, WeaponType } from '../../types';
import { Weapon } from '../weapons/Weapon';
import { WeaponAnimations } from '../weapons/WeaponAnimations';
import { AdvancedMovement, MovementState } from '../movement/AdvancedMovement';
import { MeleeCombat, SwordAttackResult } from '../combat/MeleeCombat';
import { clamp } from '../../utils';

export interface PlayerUpdateResult {
  meleeHit: SwordAttackResult | null;
  movementState: MovementState;
  isDashing: boolean;
  isSliding: boolean;
  isWallrunning: boolean;
  wallrunSide: 'left' | 'right' | null;
}

export class Player {
  // Three.js
  private camera: THREE.PerspectiveCamera;
  private weaponGroup: THREE.Group; // Legacy, kept for compatibility
  private weaponAnimations: WeaponAnimations;
  private scene: THREE.Scene;
  
  // Cannon.js physics
  body: CANNON.Body;
  private world: CANNON.World;
  
  // Player state
  private health: number = 100;
  private maxHealth: number = 100;
  private isDead: boolean = false;
  
  // Look
  private pitch: number = 0;
  private yaw: number = 0;
  private sensitivity: number = 0.002;
  private baseFov: number = 75;
  
  // Weapons
  private weapons: Map<WeaponType, Weapon> = new Map();
  private currentWeapon: WeaponType = 'rifle';
  
  // Recoil
  private recoilOffset: number = 0;
  private targetRecoil: number = 0;
  private recoilRecoverySpeed: number = 15;
  
  // Advanced Movement System
  private movement: AdvancedMovement;
  
  // Melee Combat System (V key)
  private meleeCombat: MeleeCombat;
  
  // Visual effects
  private weaponBob: THREE.Vector3 = new THREE.Vector3();
  private weaponSway: THREE.Vector3 = new THREE.Vector3();
  private lastMouseDelta: THREE.Vector2 = new THREE.Vector2();
  
  // Cartoon colors
  private colors = {
    weapon: 0xFFE135,      // Yellow
    weaponAlt: 0xFF6B6B,   // Red
    weaponAccent: 0x4ECDC4, // Teal
    outline: 0x2C3E50      // Dark
  };

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene, world: CANNON.World) {
    this.camera = camera;
    this.scene = scene;
    this.world = world;
    this.baseFov = camera.fov;
    
    // Create physics body - capsule shape
    const radius = 0.4;
    const height = 1.8;
    
    this.body = new CANNON.Body({
      mass: 70,                         // Slightly lighter for snappier movement
      position: new CANNON.Vec3(0, 3, 0),
      shape: new CANNON.Cylinder(radius, radius, height, 12),
      fixedRotation: true,
      linearDamping: 0.01,              // Very low damping for smooth movement
      angularDamping: 1.0,
      material: new CANNON.Material({ friction: 0.05, restitution: 0 }) // Less friction
    });
    
    world.addBody(this.body);
    
    // Initialize weapons
    this.weapons.set('rifle', new Weapon('rifle'));
    this.weapons.set('shotgun', new Weapon('shotgun'));
    
    // Create weapon animations system
    this.weaponAnimations = new WeaponAnimations(scene);
    
    // Legacy weapon group (for compatibility)
    this.weaponGroup = new THREE.Group();
    scene.add(this.weaponGroup);
    
    // Initialize movement system
    this.movement = new AdvancedMovement();
    this.movement.setBody(this.body);
    this.movement.setCamera(camera);
    this.movement.setCallbacks({
      onDash: () => {
        // Visual feedback handled by UI
      },
      onDoubleJump: () => {
        // Visual feedback
      },
      onLand: (velocity) => {
        // Landing impact
        if (velocity > 10) {
          this.targetRecoil += velocity * 0.01;
        }
      },
      onWallrunStart: (side) => {
        // Wallrun visual
      }
    });
    
    // Initialize melee combat - attached to camera for first-person view
    this.meleeCombat = new MeleeCombat(camera);
    this.meleeCombat.setCallbacks({
      onSlashStart: () => {
        // Hide gun during slash
        this.weaponGroup.visible = false;
      },
      onSlashEnd: () => {
        // Show gun after slash
        this.weaponGroup.visible = true;
      }
    });
  }

  private createCartoonWeapon(): THREE.Group {
    const group = new THREE.Group();
    
    // Main body - chunky cartoon style
    const bodyGeometry = new THREE.BoxGeometry(0.12, 0.18, 0.55);
    const bodyMaterial = new THREE.MeshToonMaterial({ color: this.colors.weapon });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.set(0.22, -0.18, -0.4);
    group.add(body);
    
    // Outline for cartoon effect
    const outlineGeometry = new THREE.BoxGeometry(0.14, 0.20, 0.57);
    const outlineMaterial = new THREE.MeshBasicMaterial({ 
      color: this.colors.outline,
      side: THREE.BackSide 
    });
    const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
    outline.position.copy(body.position);
    group.add(outline);
    
    // Barrel - cylindrical with rounded end
    const barrelGeometry = new THREE.CylinderGeometry(0.035, 0.04, 0.35, 8);
    const barrelMaterial = new THREE.MeshToonMaterial({ color: this.colors.weaponAlt });
    const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.22, -0.14, -0.72);
    group.add(barrel);
    
    // Barrel outline
    const barrelOutlineGeometry = new THREE.CylinderGeometry(0.045, 0.05, 0.37, 8);
    const barrelOutline = new THREE.Mesh(barrelOutlineGeometry, outlineMaterial);
    barrelOutline.rotation.x = Math.PI / 2;
    barrelOutline.position.copy(barrel.position);
    group.add(barrelOutline);
    
    // Muzzle glow
    const muzzleGeometry = new THREE.SphereGeometry(0.025, 8, 8);
    const muzzleMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.8
    });
    const muzzle = new THREE.Mesh(muzzleGeometry, muzzleMaterial);
    muzzle.position.set(0.22, -0.14, -0.9);
    group.add(muzzle);
    
    // Grip
    const gripGeometry = new THREE.BoxGeometry(0.08, 0.15, 0.08);
    const gripMaterial = new THREE.MeshToonMaterial({ color: this.colors.weaponAccent });
    const grip = new THREE.Mesh(gripGeometry, gripMaterial);
    grip.position.set(0.22, -0.32, -0.3);
    grip.rotation.x = 0.2;
    group.add(grip);
    
    // Sight - triangular for cartoon look
    const sightGeometry = new THREE.ConeGeometry(0.025, 0.06, 4);
    const sightMaterial = new THREE.MeshToonMaterial({ color: this.colors.weaponAlt });
    const sight = new THREE.Mesh(sightGeometry, sightMaterial);
    sight.position.set(0.22, -0.06, -0.4);
    group.add(sight);
    
    // Decorative stripes
    const stripeGeometry = new THREE.BoxGeometry(0.005, 0.14, 0.1);
    const stripeMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    [-0.02, 0.02].forEach(offsetX => {
      const stripe = new THREE.Mesh(stripeGeometry, stripeMaterial);
      stripe.position.set(0.22 + offsetX, -0.18, -0.5);
      group.add(stripe);
    });
    
    return group;
  }

  update(deltaTime: number, input: InputState, currentTime: number): PlayerUpdateResult {
    if (this.isDead) {
      return {
        meleeHit: null,
        movementState: 'idle',
        isDashing: false,
        isSliding: false,
        isWallrunning: false,
        wallrunSide: null
      };
    }
    
    // Store mouse delta for weapon sway
    this.lastMouseDelta.set(input.mouseDeltaX, input.mouseDeltaY);
    
    // Handle look input
    this.handleLook(input);
    
    // Get look direction
    const lookDir = this.getLookDirection();
    
    // Update movement system
    this.movement.update(
      deltaTime,
      {
        forward: input.forward,
        backward: input.backward,
        left: input.left,
        right: input.right,
        jump: input.jump,
        sprint: input.sprint,
        crouch: input.crouch,
        dash: input.dash || (input.sprint && this.movement.canUseDash())
      },
      lookDir,
      () => this.checkGrounded(),
      (dir) => this.checkWall(dir)
    );
    
    // Handle weapon switching (1, 2 keys)
    this.handleWeaponSwitch(input);
    
    // Handle reload (R key)
    this.handleReload(input, currentTime);
    
    // Update weapon reload
    const weapon = this.getCurrentWeapon();
    weapon.updateReload(currentTime);
    
    // Handle melee attack (V key)
    let meleeResult: SwordAttackResult | null = null;
    if (input.melee && this.meleeCombat.canAttack(currentTime)) {
      this.meleeCombat.startAttack(currentTime);
    }
    
    // Update melee combat - sword always visible
    meleeResult = this.meleeCombat.update(
      deltaTime,
      currentTime,
      this.camera.position,
      lookDir,
      this.camera.rotation
    );
    
    // Update sword position to follow camera
    const swordGroup = (this.meleeCombat as any).swordGroup;
    if (swordGroup) {
      const swordBasePos = new THREE.Vector3(0.4, -0.3, -0.4);
      swordBasePos.applyQuaternion(this.camera.quaternion);
      swordGroup.position.copy(this.camera.position).add(swordBasePos);
      swordGroup.rotation.copy(this.camera.rotation);
      swordGroup.rotation.z += Math.PI / 3;
      swordGroup.rotation.y += Math.PI / 6;
    }
    
    // Update recoil
    this.updateRecoil(deltaTime);
    
    // Sync camera with physics body
    this.syncCameraWithBody(deltaTime);
    
    // Update weapon mesh position
    this.updateWeaponMesh(deltaTime, currentTime);
    
    // Get movement state info
    const movementState = this.movement.getState();
    const isWallrunning = movementState === 'wallrunning_left' || movementState === 'wallrunning_right';
    
    return {
      meleeHit: meleeResult,
      movementState,
      isDashing: movementState === 'dashing',
      isSliding: movementState === 'sliding',
      isWallrunning,
      wallrunSide: isWallrunning ? (movementState === 'wallrunning_left' ? 'left' : 'right') : null
    };
  }

  private handleLook(input: InputState): void {
    // Instant mouse response - no smoothing or lag (matching requirement)
    this.yaw -= input.mouseDeltaX * this.sensitivity;
    this.pitch -= input.mouseDeltaY * this.sensitivity;
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.1, Math.PI / 2 - 0.1);
  }

  private handleWeaponSwitch(input: InputState): void {
    if (input.weapon1 && this.currentWeapon !== 'rifle') {
      this.currentWeapon = 'rifle';
      this.getCurrentWeapon().cancelReload();
      this.weaponAnimations.setWeaponType('rifle');
    } else if (input.weapon2 && this.currentWeapon !== 'shotgun') {
      this.currentWeapon = 'shotgun';
      this.getCurrentWeapon().cancelReload();
      this.weaponAnimations.setWeaponType('shotgun');
    }
  }

  private handleReload(input: InputState, currentTime: number): void {
    if (input.reload) {
      const weapon = this.getCurrentWeapon();
      if (weapon.startReload(currentTime)) {
        this.weaponAnimations.startReload(this.currentWeapon, currentTime);
      }
    }
  }

  private updateRecoil(deltaTime: number): void {
    // Smoothly recover from recoil
    this.recoilOffset = THREE.MathUtils.lerp(
      this.recoilOffset, 
      this.targetRecoil, 
      deltaTime * 20
    );
    this.targetRecoil *= Math.max(0, 1 - this.recoilRecoverySpeed * deltaTime);
    
    if (Math.abs(this.targetRecoil) < 0.001) {
      this.targetRecoil = 0;
    }
  }

  addRecoil(amount: number): void {
    this.targetRecoil += amount * 0.08;
    // Also add slight pitch kick
    this.pitch += amount * 0.015;
  }

  private checkGrounded(): boolean {
    // Raycast down to check for ground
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

  private checkWall(direction: THREE.Vector3): { hit: boolean; normal: THREE.Vector3; distance: number } {
    const start = new CANNON.Vec3(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
    const end = new CANNON.Vec3(
      this.body.position.x + direction.x * 1.5,
      this.body.position.y,
      this.body.position.z + direction.z * 1.5
    );
    
    const result = new CANNON.RaycastResult();
    this.world.raycastClosest(start, end, { skipBackfaces: true }, result);
    
    if (result.hasHit) {
      return {
        hit: true,
        normal: new THREE.Vector3(result.hitNormalWorld.x, result.hitNormalWorld.y, result.hitNormalWorld.z),
        distance: result.distance
      };
    }
    
    return { hit: false, normal: new THREE.Vector3(), distance: Infinity };
  }

  private syncCameraWithBody(deltaTime: number): void {
    // Base position from physics body
    const targetPos = new THREE.Vector3(
      this.body.position.x,
      this.body.position.y + 0.7, // Eye height
      this.body.position.z
    );
    
    // Add head bob - more pronounced when sprinting
    const headBob = this.movement.getHeadBob();
    const movementState = this.movement.getState();
    const bobIntensity = movementState === 'sprinting' ? 0.08 : 0.04;
    targetPos.y += Math.sin(headBob) * bobIntensity;
    targetPos.x += Math.cos(headBob * 0.5) * (bobIntensity * 0.4);
    
    // INSTANT camera position - no lag for responsive feel
    // Use very high lerp factor for near-instant response
    const cameraLerpSpeed = 50; // Much faster camera follow
    this.camera.position.lerp(targetPos, Math.min(1, deltaTime * cameraLerpSpeed));
    
    // Apply rotation - instant, no smoothing needed
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch + this.recoilOffset;
    this.camera.rotation.z = this.movement.getTiltAngle();
    
    // Apply FOV from movement - smooth transitions
    const targetFov = this.baseFov * this.movement.getFovMultiplier();
    const fovLerpSpeed = movementState === 'dashing' ? 20 : 12; // Faster FOV change on dash
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, deltaTime * fovLerpSpeed);
    this.camera.updateProjectionMatrix();
  }

  private updateWeaponMesh(deltaTime: number, currentTime?: number): void {
    // Base position relative to camera
    const basePos = new THREE.Vector3(0.25, -0.2, -0.5);
    
    // Weapon bob based on movement
    const speed = this.movement.getVelocity().length();
    const headBob = this.movement.getHeadBob();
    
    if (speed > 2) {
      this.weaponBob.x = Math.sin(headBob) * 0.02;
      this.weaponBob.y = Math.abs(Math.cos(headBob)) * 0.015;
    } else {
      this.weaponBob.lerp(new THREE.Vector3(), deltaTime * 5);
    }
    
    // Weapon sway from mouse movement
    const targetSwayX = -this.lastMouseDelta.x * 0.0005;
    const targetSwayY = -this.lastMouseDelta.y * 0.0003;
    this.weaponSway.x = THREE.MathUtils.lerp(this.weaponSway.x, targetSwayX, deltaTime * 8);
    this.weaponSway.y = THREE.MathUtils.lerp(this.weaponSway.y, targetSwayY, deltaTime * 8);
    
    // Combine all offsets
    const offset = basePos.clone()
      .add(this.weaponBob)
      .add(new THREE.Vector3(this.weaponSway.x, this.weaponSway.y, 0));
    
    // Reload animation offset
    const reloadOffset = new THREE.Vector3();
    const weapon = this.getCurrentWeapon();
    if (weapon.isReloading()) {
      reloadOffset.y -= 0.15;
      reloadOffset.z += 0.1;
      
      // Update reload animation
      const reloadProgress = weapon.getReloadProgress(currentTime || 0);
      this.weaponAnimations.updateReload(deltaTime, this.currentWeapon, reloadProgress);
    } else {
      this.weaponAnimations.finishReload();
    }
    
    // Apply to weapon animations
    const finalRotation = this.camera.rotation.clone();
    finalRotation.z += this.movement.getTiltAngle() * 0.5;
    this.weaponAnimations.updateWeaponPosition(
      basePos.clone().add(reloadOffset),
      finalRotation,
      reloadOffset,
      this.camera.position
    );
    
    // Legacy weapon group (for compatibility)
    offset.add(reloadOffset);
    offset.applyQuaternion(this.camera.quaternion);
    this.weaponGroup.position.copy(this.camera.position).add(offset);
    this.weaponGroup.rotation.copy(this.camera.rotation);
    this.weaponGroup.rotation.z += this.movement.getTiltAngle() * 0.5;
    this.weaponGroup.visible = false; // Hide legacy, use new system
  }

  // Fire weapon
  fire(currentTime: number): { fired: boolean; direction: THREE.Vector3; spread: number } | null {
    const weapon = this.getCurrentWeapon();
    
    if (weapon.fire(currentTime)) {
      const direction = this.getLookDirection();
      this.addRecoil(weapon.getStats().recoil);
      
      return {
        fired: true,
        direction,
        spread: weapon.getStats().spread
      };
    }
    
    return null;
  }

  // Getters
  getCurrentWeapon(): Weapon {
    return this.weapons.get(this.currentWeapon)!;
  }

  getCurrentWeaponType(): WeaponType {
    return this.currentWeapon;
  }

  getMeleeCombat(): MeleeCombat {
    return this.meleeCombat;
  }

  getMovement(): AdvancedMovement {
    return this.movement;
  }

  getWeaponAnimations(): WeaponAnimations {
    return this.weaponAnimations;
  }

  setMeleeCallbacks(callbacks: import('../combat/MeleeCombat').MeleeCombatCallbacks): void {
    this.meleeCombat.setCallbacks(callbacks);
  }

  getHealth(): number {
    return this.health;
  }

  getMaxHealth(): number {
    return this.maxHealth;
  }

  getIsDead(): boolean {
    return this.isDead;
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

  getLookDirection(): THREE.Vector3 {
    const direction = new THREE.Vector3(0, 0, -1);
    direction.applyQuaternion(this.camera.quaternion);
    return direction;
  }

  // Damage handling
  takeDamage(amount: number): void {
    if (this.isDead) return;
    
    this.health = Math.max(0, this.health - amount);
    
    // Visual feedback - slight camera kick
    this.targetRecoil += 0.05;
    
    if (this.health <= 0) {
      this.isDead = true;
    }
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  // Settings
  setSensitivity(sensitivity: number): void {
    this.sensitivity = sensitivity * 0.002;
  }

  setBaseFov(fov: number): void {
    this.baseFov = fov;
  }

  // Reset
  reset(position: THREE.Vector3 = new THREE.Vector3(0, 3, 0)): void {
    this.body.position.set(position.x, position.y, position.z);
    this.body.velocity.set(0, 0, 0);
    this.body.angularVelocity.set(0, 0, 0);
    
    this.pitch = 0;
    this.yaw = 0;
    
    this.health = this.maxHealth;
    this.isDead = false;
    
    this.currentWeapon = 'rifle';
    this.weapons.forEach(weapon => weapon.reset());
    
    this.recoilOffset = 0;
    this.targetRecoil = 0;
    
    this.movement.reset();
    
    this.weaponBob.set(0, 0, 0);
    this.weaponSway.set(0, 0, 0);
  }

  setHealth(health: number): void {
    this.health = clamp(health, 0, this.maxHealth);
    if (this.health <= 0) {
      this.isDead = true;
    }
  }

  destroy(scene: THREE.Scene, world: CANNON.World): void {
    scene.remove(this.weaponGroup);
    this.weaponGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
    world.removeBody(this.body);
    this.meleeCombat.destroy();
  }
}
