import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { EnemyType, EnemyStats } from '../../types';
import { generateId } from '../../utils';

const ENEMY_STATS: Record<EnemyType, EnemyStats> = {
  grunt: {
    health: 50,
    speed: 4,
    damage: 15,
    attackRange: 2,
    attackCooldown: 1.0,
    scoreValue: 100
  },
  shooter: {
    health: 30,
    speed: 2,
    damage: 10,
    attackRange: 20,
    attackCooldown: 2.0,
    scoreValue: 150
  }
};

export class Enemy {
  id: string;
  type: EnemyType;
  mesh: THREE.Group;
  body: CANNON.Body;
  
  private stats: EnemyStats;
  private health: number;
  private isDead: boolean = false;
  private lastAttackTime: number = 0;
  
  // AI state
  private targetPosition: THREE.Vector3 = new THREE.Vector3();
  private aiState: 'idle' | 'chase' | 'attack' | 'retreat' = 'idle';
  
  // For shooter type
  private preferredDistance: number = 12;
  
  // Animation
  private animationTime: number = 0;
  private baseY: number = 0;

  constructor(
    type: EnemyType,
    position: THREE.Vector3,
    scene: THREE.Scene,
    world: CANNON.World,
    healthMultiplier: number = 1
  ) {
    this.id = generateId();
    this.type = type;
    this.stats = { ...ENEMY_STATS[type] };
    this.stats.health *= healthMultiplier;
    this.health = this.stats.health;
    
    // Create mesh
    this.mesh = this.createMesh();
    this.mesh.position.copy(position);
    scene.add(this.mesh);
    
    // Create physics body
    const radius = type === 'grunt' ? 0.5 : 0.4;
    const height = type === 'grunt' ? 1.8 : 1.5;
    
    this.body = new CANNON.Body({
      mass: 50,
      position: new CANNON.Vec3(position.x, position.y, position.z),
      shape: new CANNON.Cylinder(radius, radius, height, 8),
      fixedRotation: true,
      linearDamping: 0.9,
      material: new CANNON.Material({ friction: 0.1, restitution: 0 })
    });
    
    world.addBody(this.body);
    this.baseY = position.y;
  }

  private createMesh(): THREE.Group {
    const group = new THREE.Group();
    
    if (this.type === 'grunt') {
      // Body - larger, bulkier
      const bodyGeometry = new THREE.CapsuleGeometry(0.4, 1, 4, 8);
      const bodyMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xff3333,
        emissive: 0x331111,
        roughness: 0.7
      });
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.position.y = 0.9;
      body.castShadow = true;
      group.add(body);
      
      // Head
      const headGeometry = new THREE.SphereGeometry(0.25, 8, 6);
      const headMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xff5555,
        emissive: 0x331111
      });
      const head = new THREE.Mesh(headGeometry, headMaterial);
      head.position.y = 1.7;
      head.castShadow = true;
      group.add(head);
      
      // Eyes (glowing)
      const eyeGeometry = new THREE.SphereGeometry(0.05, 4, 4);
      const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
      
      const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
      leftEye.position.set(-0.1, 1.75, 0.2);
      group.add(leftEye);
      
      const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
      rightEye.position.set(0.1, 1.75, 0.2);
      group.add(rightEye);
      
      // Arms
      const armGeometry = new THREE.CapsuleGeometry(0.1, 0.5, 4, 8);
      const armMaterial = new THREE.MeshStandardMaterial({ color: 0xcc2222 });
      
      const leftArm = new THREE.Mesh(armGeometry, armMaterial);
      leftArm.position.set(-0.5, 1.0, 0);
      leftArm.rotation.z = 0.3;
      group.add(leftArm);
      
      const rightArm = new THREE.Mesh(armGeometry, armMaterial);
      rightArm.position.set(0.5, 1.0, 0);
      rightArm.rotation.z = -0.3;
      group.add(rightArm);
      
    } else {
      // Shooter - slimmer, different color
      const bodyGeometry = new THREE.CapsuleGeometry(0.3, 0.8, 4, 8);
      const bodyMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x3366ff,
        emissive: 0x112233,
        roughness: 0.5
      });
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.position.y = 0.7;
      body.castShadow = true;
      group.add(body);
      
      // Head
      const headGeometry = new THREE.SphereGeometry(0.2, 8, 6);
      const headMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x5588ff,
        emissive: 0x112233
      });
      const head = new THREE.Mesh(headGeometry, headMaterial);
      head.position.y = 1.35;
      head.castShadow = true;
      group.add(head);
      
      // Visor (glowing)
      const visorGeometry = new THREE.BoxGeometry(0.3, 0.08, 0.1);
      const visorMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff });
      const visor = new THREE.Mesh(visorGeometry, visorMaterial);
      visor.position.set(0, 1.38, 0.15);
      group.add(visor);
      
      // Gun arm
      const armGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.4);
      const armMaterial = new THREE.MeshStandardMaterial({ color: 0x222244 });
      const gunArm = new THREE.Mesh(armGeometry, armMaterial);
      gunArm.position.set(0.35, 0.8, 0.2);
      group.add(gunArm);
    }
    
    return group;
  }

  update(deltaTime: number, playerPosition: THREE.Vector3, currentTime: number): { shouldAttack: boolean; attackType: 'melee' | 'ranged' } | null {
    if (this.isDead) return null;
    
    this.animationTime += deltaTime;
    
    // Update target position
    this.targetPosition.copy(playerPosition);
    
    // Calculate distance to player
    const currentPos = new THREE.Vector3(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
    const distance = currentPos.distanceTo(this.targetPosition);
    
    // Update AI state
    this.updateAI(distance);
    
    // Execute behavior based on state
    const attackResult = this.executeBehavior(deltaTime, distance, currentTime);
    
    // Sync mesh with physics
    this.syncMeshWithBody();
    
    // Face player
    this.faceTarget(playerPosition);
    
    // Animation
    this.animate();
    
    return attackResult;
  }

  private updateAI(distance: number): void {
    if (this.type === 'grunt') {
      // Grunt always chases and attacks when close
      if (distance <= this.stats.attackRange) {
        this.aiState = 'attack';
      } else {
        this.aiState = 'chase';
      }
    } else {
      // Shooter tries to maintain distance
      if (distance < this.preferredDistance * 0.5) {
        this.aiState = 'retreat';
      } else if (distance > this.preferredDistance * 1.5) {
        this.aiState = 'chase';
      } else if (distance <= this.stats.attackRange) {
        this.aiState = 'attack';
      } else {
        this.aiState = 'chase';
      }
    }
  }

  private executeBehavior(deltaTime: number, distance: number, currentTime: number): { shouldAttack: boolean; attackType: 'melee' | 'ranged' } | null {
    const direction = new THREE.Vector3()
      .subVectors(this.targetPosition, new THREE.Vector3(
        this.body.position.x,
        this.body.position.y,
        this.body.position.z
      ))
      .normalize();
    
    switch (this.aiState) {
      case 'chase':
        this.moveTowards(direction, this.stats.speed);
        break;
        
      case 'retreat':
        this.moveTowards(direction.negate(), this.stats.speed * 0.7);
        break;
        
      case 'attack':
        // Stop moving when attacking
        this.body.velocity.x *= 0.5;
        this.body.velocity.z *= 0.5;
        
        // Check attack cooldown
        if (currentTime - this.lastAttackTime >= this.stats.attackCooldown) {
          this.lastAttackTime = currentTime;
          return {
            shouldAttack: true,
            attackType: this.type === 'grunt' ? 'melee' : 'ranged'
          };
        }
        break;
    }
    
    return null;
  }

  private moveTowards(direction: THREE.Vector3, speed: number): void {
    // Only move in XZ plane
    direction.y = 0;
    direction.normalize();
    
    this.body.velocity.x = direction.x * speed;
    this.body.velocity.z = direction.z * speed;
  }

  private faceTarget(target: THREE.Vector3): void {
    const direction = new THREE.Vector3()
      .subVectors(target, this.mesh.position)
      .normalize();
    
    const angle = Math.atan2(direction.x, direction.z);
    this.mesh.rotation.y = angle;
  }

  private syncMeshWithBody(): void {
    this.mesh.position.set(
      this.body.position.x,
      this.body.position.y - (this.type === 'grunt' ? 0.9 : 0.75),
      this.body.position.z
    );
  }

  private animate(): void {
    // Idle bob animation
    const bobAmount = Math.sin(this.animationTime * 3) * 0.05;
    this.mesh.position.y += bobAmount;
    
    // Lean slightly when moving
    const speed = Math.sqrt(
      this.body.velocity.x * this.body.velocity.x +
      this.body.velocity.z * this.body.velocity.z
    );
    this.mesh.rotation.x = speed * 0.02;
  }

  takeDamage(amount: number): boolean {
    if (this.isDead) return false;
    
    this.health -= amount;
    
    // Flash effect
    this.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        const originalEmissive = child.material.emissive.clone();
        child.material.emissive.setHex(0xffffff);
        setTimeout(() => {
          if (child.material instanceof THREE.MeshStandardMaterial) {
            child.material.emissive.copy(originalEmissive);
          }
        }, 50);
      }
    });
    
    if (this.health <= 0) {
      this.isDead = true;
      return true; // Enemy died
    }
    
    return false;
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

  getScoreValue(): number {
    return this.stats.scoreValue;
  }

  getDamage(): number {
    return this.stats.damage;
  }

  getAttackRange(): number {
    return this.stats.attackRange;
  }

  destroy(scene: THREE.Scene, world: CANNON.World): void {
    scene.remove(this.mesh);
    
    // Dispose geometry and materials
    this.mesh.traverse((child) => {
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
  }
}

