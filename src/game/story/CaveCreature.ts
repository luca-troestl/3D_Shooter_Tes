import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/**
 * Cave Creature - Small, fast, melee-only enemies
 * Weak but aggressive, teaches sword combat
 */

export interface CaveCreatureConfig {
  health: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
}

export type CaveCreatureState = 'idle' | 'chasing' | 'attacking' | 'staggered' | 'dead';

export class CaveCreature {
  readonly id: string;
  
  private scene: THREE.Scene;
  private world: CANNON.World;
  
  private mesh: THREE.Group;
  private body: CANNON.Body;
  
  // Stats
  private health: number;
  private maxHealth: number;
  private damage: number;
  private speed: number;
  private attackRange: number;
  private attackCooldown: number;
  
  // State
  private state: CaveCreatureState = 'idle';
  private lastAttackTime: number = 0;
  private staggerTimer: number = 0;
  private deathTimer: number = 0;
  
  // Animation
  private animationTime: number = 0;
  private bodySwayPhase: number = 0;
  
  // Detection
  private detectionRange: number = 15;
  private aggroRange: number = 20;
  private isAggro: boolean = false;

  constructor(
    scene: THREE.Scene,
    world: CANNON.World,
    position: THREE.Vector3,
    config?: Partial<CaveCreatureConfig>
  ) {
    this.id = `creature_${Math.random().toString(36).substr(2, 9)}`;
    this.scene = scene;
    this.world = world;
    
    // Apply config
    const finalConfig: CaveCreatureConfig = {
      health: 30,
      damage: 10,
      speed: 6,
      attackRange: 2,
      attackCooldown: 1.5,
      ...config
    };
    
    this.health = finalConfig.health;
    this.maxHealth = finalConfig.health;
    this.damage = finalConfig.damage;
    this.speed = finalConfig.speed;
    this.attackRange = finalConfig.attackRange;
    this.attackCooldown = finalConfig.attackCooldown;
    
    // Create mesh
    this.mesh = this.createMesh();
    this.mesh.position.copy(position);
    scene.add(this.mesh);
    
    // Create physics body
    this.body = this.createBody(position);
    world.addBody(this.body);
  }

  private createMesh(): THREE.Group {
    const group = new THREE.Group();
    
    // Creature colors - dark, cave-dwelling
    const skinColor = 0x3a3a4a;
    const eyeColor = 0xff3333;
    const clawColor = 0x222222;
    
    // Main body - hunched, humanoid shape
    const bodyGeometry = new THREE.SphereGeometry(0.4, 8, 8);
    const bodyMaterial = new THREE.MeshToonMaterial({ 
      color: skinColor,
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.scale.set(1, 1.2, 0.8);
    body.position.y = 0.6;
    group.add(body);
    
    // Head - elongated, predatory
    const headGeometry = new THREE.SphereGeometry(0.25, 8, 8);
    const head = new THREE.Mesh(headGeometry, bodyMaterial);
    head.scale.set(1, 0.8, 1.3);
    head.position.set(0, 1.1, 0.1);
    group.add(head);
    
    // Glowing eyes (scary in the dark)
    const eyeGeometry = new THREE.SphereGeometry(0.05, 6, 6);
    const eyeMaterial = new THREE.MeshBasicMaterial({ 
      color: eyeColor,
    });
    
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.1, 1.15, 0.2);
    group.add(leftEye);
    
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.1, 1.15, 0.2);
    group.add(rightEye);
    
    // Eye glow
    const eyeLight = new THREE.PointLight(eyeColor, 0.3, 3);
    eyeLight.position.set(0, 1.15, 0.3);
    group.add(eyeLight);
    
    // Arms - long, thin, with claws
    const armGeometry = new THREE.CylinderGeometry(0.06, 0.04, 0.6, 6);
    const armMaterial = new THREE.MeshToonMaterial({ color: skinColor });
    
    // Left arm
    const leftArm = new THREE.Mesh(armGeometry, armMaterial);
    leftArm.position.set(-0.4, 0.7, 0);
    leftArm.rotation.z = Math.PI / 4;
    group.add(leftArm);
    
    // Right arm
    const rightArm = new THREE.Mesh(armGeometry, armMaterial);
    rightArm.position.set(0.4, 0.7, 0);
    rightArm.rotation.z = -Math.PI / 4;
    group.add(rightArm);
    
    // Claws
    const clawGeometry = new THREE.ConeGeometry(0.03, 0.15, 4);
    const clawMaterial = new THREE.MeshToonMaterial({ color: clawColor });
    
    for (let i = 0; i < 3; i++) {
      // Left claws
      const leftClaw = new THREE.Mesh(clawGeometry, clawMaterial);
      leftClaw.position.set(-0.6 - i * 0.03, 0.5, 0.05 - i * 0.03);
      leftClaw.rotation.z = Math.PI / 2 + 0.3;
      group.add(leftClaw);
      
      // Right claws
      const rightClaw = new THREE.Mesh(clawGeometry, clawMaterial);
      rightClaw.position.set(0.6 + i * 0.03, 0.5, 0.05 - i * 0.03);
      rightClaw.rotation.z = -Math.PI / 2 - 0.3;
      group.add(rightClaw);
    }
    
    // Legs - short, bent
    const legGeometry = new THREE.CylinderGeometry(0.08, 0.06, 0.4, 6);
    
    const leftLeg = new THREE.Mesh(legGeometry, armMaterial);
    leftLeg.position.set(-0.2, 0.2, 0);
    group.add(leftLeg);
    
    const rightLeg = new THREE.Mesh(legGeometry, armMaterial);
    rightLeg.position.set(0.2, 0.2, 0);
    group.add(rightLeg);
    
    // Creature outline for visibility
    const outlineMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x000000,
      side: THREE.BackSide
    });
    
    const outlineBody = new THREE.Mesh(bodyGeometry, outlineMaterial);
    outlineBody.scale.set(1.1, 1.3, 0.9);
    outlineBody.position.y = 0.6;
    group.add(outlineBody);
    
    return group;
  }

  private createBody(position: THREE.Vector3): CANNON.Body {
    const shape = new CANNON.Sphere(0.4);
    const body = new CANNON.Body({
      mass: 20,
      position: new CANNON.Vec3(position.x, position.y, position.z),
      linearDamping: 0.9,
      angularDamping: 0.99
    });
    body.addShape(shape, new CANNON.Vec3(0, 0.6, 0));
    body.fixedRotation = true;
    
    return body;
  }

  update(
    deltaTime: number,
    playerPosition: THREE.Vector3,
    currentTime: number
  ): { shouldAttack: boolean; attackType: 'melee' } | null {
    if (this.state === 'dead') {
      this.deathTimer -= deltaTime;
      if (this.deathTimer <= 0) {
        return null;
      }
      // Death animation - fade and sink
      this.mesh.position.y -= deltaTime * 0.5;
      this.mesh.traverse(child => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
          if ('opacity' in child.material) {
            child.material.opacity = Math.max(0, (child.material as any).opacity - deltaTime);
          }
        }
      });
      return null;
    }
    
    // Update animation
    this.animationTime += deltaTime;
    this.updateAnimation(deltaTime);
    
    // Sync mesh with physics
    this.mesh.position.set(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
    
    // Handle stagger
    if (this.state === 'staggered') {
      this.staggerTimer -= deltaTime;
      if (this.staggerTimer <= 0) {
        this.state = 'chasing';
      }
      return null;
    }
    
    // Calculate distance to player
    const toPlayer = new THREE.Vector3().subVectors(playerPosition, this.getPosition());
    const distance = toPlayer.length();
    toPlayer.normalize();
    
    // Detection and aggro
    if (!this.isAggro && distance < this.detectionRange) {
      this.isAggro = true;
      this.state = 'chasing';
    }
    
    if (!this.isAggro) {
      this.state = 'idle';
      return null;
    }
    
    // In attack range?
    if (distance <= this.attackRange) {
      // Try to attack
      if (currentTime - this.lastAttackTime >= this.attackCooldown) {
        this.state = 'attacking';
        this.lastAttackTime = currentTime;
        return { shouldAttack: true, attackType: 'melee' };
      }
    } else if (distance < this.aggroRange) {
      // Chase player
      this.state = 'chasing';
      
      // Move toward player
      const moveSpeed = this.speed;
      this.body.velocity.x = toPlayer.x * moveSpeed;
      this.body.velocity.z = toPlayer.z * moveSpeed;
      
      // Face player
      const angle = Math.atan2(toPlayer.x, toPlayer.z);
      this.mesh.rotation.y = angle;
    } else {
      // Lost aggro
      this.isAggro = false;
      this.state = 'idle';
      this.body.velocity.x *= 0.9;
      this.body.velocity.z *= 0.9;
    }
    
    return null;
  }

  private updateAnimation(deltaTime: number): void {
    // Body sway animation
    this.bodySwayPhase += deltaTime * 5;
    
    if (this.state === 'chasing') {
      // Running animation - more intense movement
      const runBob = Math.sin(this.bodySwayPhase * 2) * 0.1;
      const runSway = Math.sin(this.bodySwayPhase) * 0.05;
      
      this.mesh.position.y += runBob * 0.5;
      this.mesh.rotation.z = runSway;
    } else if (this.state === 'attacking') {
      // Attack lunge animation
      const attackProgress = Math.min(1, (performance.now() / 1000 - this.lastAttackTime) / 0.3);
      const lunge = Math.sin(attackProgress * Math.PI) * 0.3;
      
      // Lunge forward
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
      this.mesh.position.add(forward.multiplyScalar(lunge * 0.1));
    } else if (this.state === 'idle') {
      // Subtle idle breathing
      const breathe = Math.sin(this.bodySwayPhase * 0.5) * 0.02;
      this.mesh.scale.setScalar(1 + breathe);
    } else if (this.state === 'staggered') {
      // Stagger animation - recoil
      this.mesh.rotation.x = Math.sin(this.staggerTimer * 20) * 0.2;
    }
  }

  takeDamage(amount: number): boolean {
    if (this.state === 'dead') return false;
    
    this.health -= amount;
    
    // Stagger on hit
    this.state = 'staggered';
    this.staggerTimer = 0.3;
    
    // Knockback
    const knockbackDir = new THREE.Vector3(
      (Math.random() - 0.5) * 0.5,
      0.3,
      -1
    ).normalize();
    this.body.velocity.x += knockbackDir.x * 5;
    this.body.velocity.y += knockbackDir.y * 3;
    this.body.velocity.z += knockbackDir.z * 5;
    
    if (this.health <= 0) {
      this.die();
      return true;
    }
    
    return false;
  }

  private die(): void {
    this.state = 'dead';
    this.deathTimer = 1.5;
    
    // Disable physics collision
    this.body.collisionResponse = false;
    this.body.velocity.set(0, 0, 0);
    
    // Make materials transparent for fade out
    this.mesh.traverse(child => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
        child.material.transparent = true;
      }
    });
  }

  getPosition(): THREE.Vector3 {
    return new THREE.Vector3(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
  }

  getHealth(): number {
    return this.health;
  }

  getMaxHealth(): number {
    return this.maxHealth;
  }

  getDamage(): number {
    return this.damage;
  }

  getAttackRange(): number {
    return this.attackRange;
  }

  isDead(): boolean {
    return this.state === 'dead' && this.deathTimer <= 0;
  }

  isFullyDead(): boolean {
    return this.state === 'dead';
  }

  getScoreValue(): number {
    return 50;
  }

  destroy(): void {
    this.scene.remove(this.mesh);
    this.world.removeBody(this.body);
    
    // Dispose geometries and materials
    this.mesh.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (child.material instanceof THREE.Material) {
          child.material.dispose();
        }
      }
    });
  }
}

