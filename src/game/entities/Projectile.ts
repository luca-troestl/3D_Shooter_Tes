import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { ProjectileData } from '../../types';

export class ProjectilePool {
  private pool: ProjectileData[] = [];
  private scene: THREE.Scene;
  private world: CANNON.World;
  private maxSize: number;
  
  // Shared geometry and materials for performance
  private playerProjectileGeometry: THREE.SphereGeometry;
  private playerProjectileMaterial: THREE.MeshBasicMaterial;
  private enemyProjectileGeometry: THREE.SphereGeometry;
  private enemyProjectileMaterial: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, world: CANNON.World, initialSize: number = 50, maxSize: number = 200) {
    this.scene = scene;
    this.world = world;
    this.maxSize = maxSize;
    
    // Create shared geometries and materials
    this.playerProjectileGeometry = new THREE.SphereGeometry(0.05, 4, 4);
    this.playerProjectileMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x00ff88,
      transparent: true,
      opacity: 0.9
    });
    
    this.enemyProjectileGeometry = new THREE.SphereGeometry(0.08, 4, 4);
    this.enemyProjectileMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xff3366,
      transparent: true,
      opacity: 0.9
    });
    
    // Pre-populate pool
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.createProjectile());
    }
  }

  private createProjectile(): ProjectileData {
    // Create mesh (hidden by default)
    const mesh = new THREE.Mesh(
      this.playerProjectileGeometry,
      this.playerProjectileMaterial.clone()
    );
    mesh.visible = false;
    this.scene.add(mesh);
    
    // Create physics body (sensor - no collision response)
    const body = new CANNON.Body({
      mass: 0.1,
      shape: new CANNON.Sphere(0.05),
      collisionResponse: false,
      type: CANNON.Body.KINEMATIC
    });
    body.collisionFilterGroup = 0; // Disable physics collision, handle manually
    this.world.addBody(body);
    
    return {
      mesh,
      body,
      direction: new THREE.Vector3(),
      speed: 50,
      damage: 20,
      owner: 'player',
      lifetime: 2,
      age: 0,
      active: false,
      reset: function() {
        this.age = 0;
        this.active = true;
      }
    };
  }

  spawn(
    position: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    owner: 'player' | 'enemy'
  ): ProjectileData | null {
    // Find inactive projectile
    let projectile = this.pool.find(p => !p.active);
    
    // Create new if needed
    if (!projectile && this.pool.length < this.maxSize) {
      projectile = this.createProjectile();
      this.pool.push(projectile);
    }
    
    if (!projectile) return null;
    
    // Initialize projectile
    projectile.active = true;
    projectile.age = 0;
    projectile.direction.copy(direction).normalize();
    projectile.speed = speed;
    projectile.damage = damage;
    projectile.owner = owner;
    projectile.lifetime = owner === 'player' ? 2 : 3;
    
    // Set position
    projectile.mesh.position.copy(position);
    projectile.body.position.set(position.x, position.y, position.z);
    
    // Set appearance based on owner
    if (owner === 'player') {
      projectile.mesh.geometry = this.playerProjectileGeometry;
      (projectile.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x00ff88);
    } else {
      projectile.mesh.geometry = this.enemyProjectileGeometry;
      (projectile.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xff3366);
    }
    
    projectile.mesh.visible = true;
    
    return projectile;
  }

  update(deltaTime: number): void {
    for (const projectile of this.pool) {
      if (!projectile.active) continue;
      
      // Update age
      projectile.age += deltaTime;
      
      // Check lifetime
      if (projectile.age >= projectile.lifetime) {
        this.release(projectile);
        continue;
      }
      
      // Move projectile
      const movement = projectile.direction.clone().multiplyScalar(projectile.speed * deltaTime);
      projectile.mesh.position.add(movement);
      projectile.body.position.set(
        projectile.mesh.position.x,
        projectile.mesh.position.y,
        projectile.mesh.position.z
      );
    }
  }

  release(projectile: ProjectileData): void {
    projectile.active = false;
    projectile.mesh.visible = false;
  }

  releaseAll(): void {
    for (const projectile of this.pool) {
      this.release(projectile);
    }
  }

  getActive(): ProjectileData[] {
    return this.pool.filter(p => p.active);
  }

  destroy(): void {
    for (const projectile of this.pool) {
      this.scene.remove(projectile.mesh);
      projectile.mesh.geometry.dispose();
      (projectile.mesh.material as THREE.Material).dispose();
      this.world.removeBody(projectile.body);
    }
    
    this.playerProjectileGeometry.dispose();
    this.playerProjectileMaterial.dispose();
    this.enemyProjectileGeometry.dispose();
    this.enemyProjectileMaterial.dispose();
    
    this.pool = [];
  }
}

