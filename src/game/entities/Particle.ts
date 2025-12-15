import * as THREE from 'three';
import { Particle } from '../../types';

export class ParticlePool {
  private pool: Particle[] = [];
  private scene: THREE.Scene;
  private maxSize: number;
  
  // Shared geometry and material
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, initialSize: number = 100, maxSize: number = 500) {
    this.scene = scene;
    this.maxSize = maxSize;
    
    // Create shared geometry - small box for particles
    this.geometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    this.material = new THREE.MeshBasicMaterial({ 
      color: 0xffffff,
      transparent: true,
      opacity: 0.8
    });
    
    // Pre-populate pool
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.createParticle());
    }
  }

  private createParticle(): Particle {
    const mesh = new THREE.Mesh(this.geometry, this.material.clone());
    mesh.visible = false;
    this.scene.add(mesh);
    
    return {
      mesh,
      velocity: new THREE.Vector3(),
      lifetime: 1,
      age: 0,
      active: false,
      reset: function() {
        this.age = 0;
        this.active = true;
      }
    };
  }

  spawnBurst(
    position: THREE.Vector3,
    count: number,
    color: number,
    speed: number = 5,
    lifetime: number = 0.5
  ): void {
    for (let i = 0; i < count; i++) {
      let particle = this.pool.find(p => !p.active);
      
      if (!particle && this.pool.length < this.maxSize) {
        particle = this.createParticle();
        this.pool.push(particle);
      }
      
      if (!particle) continue;
      
      particle.active = true;
      particle.age = 0;
      particle.lifetime = lifetime + Math.random() * 0.3;
      
      // Random direction
      particle.velocity.set(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.5));
      
      // Set position
      particle.mesh.position.copy(position);
      
      // Set color
      (particle.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      
      // Random scale
      const scale = 0.5 + Math.random() * 0.5;
      particle.mesh.scale.setScalar(scale);
      
      particle.mesh.visible = true;
    }
  }

  spawnHitEffect(position: THREE.Vector3): void {
    this.spawnBurst(position, 5, 0xffff00, 3, 0.3);
  }

  spawnDeathEffect(position: THREE.Vector3, color: number): void {
    this.spawnBurst(position, 15, color, 6, 0.8);
  }

  spawnMuzzleFlash(position: THREE.Vector3): void {
    this.spawnBurst(position, 3, 0xffaa00, 2, 0.1);
  }

  update(deltaTime: number): void {
    const gravity = -15;
    
    for (const particle of this.pool) {
      if (!particle.active) continue;
      
      // Update age
      particle.age += deltaTime;
      
      // Check lifetime
      if (particle.age >= particle.lifetime) {
        particle.active = false;
        particle.mesh.visible = false;
        continue;
      }
      
      // Apply gravity
      particle.velocity.y += gravity * deltaTime;
      
      // Move particle
      particle.mesh.position.add(
        particle.velocity.clone().multiplyScalar(deltaTime)
      );
      
      // Fade out
      const fadeProgress = particle.age / particle.lifetime;
      (particle.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - fadeProgress;
      
      // Shrink
      const scale = (1 - fadeProgress * 0.5) * particle.mesh.scale.x;
      particle.mesh.scale.setScalar(scale);
    }
  }

  releaseAll(): void {
    for (const particle of this.pool) {
      particle.active = false;
      particle.mesh.visible = false;
    }
  }

  destroy(): void {
    for (const particle of this.pool) {
      this.scene.remove(particle.mesh);
      (particle.mesh.material as THREE.Material).dispose();
    }
    
    this.geometry.dispose();
    this.material.dispose();
    
    this.pool = [];
  }
}

