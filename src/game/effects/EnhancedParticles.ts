import * as THREE from 'three';

export type ParticleType = 
  | 'impact' 
  | 'muzzleFlash' 
  | 'death' 
  | 'sparks' 
  | 'slash'
  | 'dash'
  | 'doubleJump'
  | 'land'
  | 'heal'
  | 'hit';

interface ParticleConfig {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  count: number;
  lifetime: number;
  speed: number;
  gravity: number;
  scale: number;
  scaleDecay: number;
  rotationSpeed: number;
  colors: number[];
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifetime: number;
  maxLifetime: number;
  rotationSpeed: THREE.Vector3;
  scaleDecay: number;
  gravity: number;
}

export class EnhancedParticles {
  private scene: THREE.Scene;
  private particles: ActiveParticle[] = [];
  private pool: Map<string, THREE.Mesh[]> = new Map();
  
  // Cartoon color palette
  private colors = {
    yellow: 0xFFE135,
    red: 0xFF6B6B,
    teal: 0x4ECDC4,
    purple: 0xA855F7,
    orange: 0xFF9F43,
    pink: 0xFF6B9D,
    green: 0x2ECC71,
    blue: 0x3498DB,
    white: 0xFFFFFF
  };

  // Reusable geometries
  private geometries: Map<string, THREE.BufferGeometry> = new Map();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.initGeometries();
    this.initPools();
  }

  private initGeometries(): void {
    // Star shape for impacts
    const starShape = new THREE.Shape();
    const points = 5;
    const outerRadius = 0.15;
    const innerRadius = 0.06;
    
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) {
        starShape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      } else {
        starShape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
    }
    starShape.closePath();
    
    this.geometries.set('star', new THREE.ShapeGeometry(starShape));
    this.geometries.set('circle', new THREE.CircleGeometry(0.1, 8));
    this.geometries.set('spark', new THREE.PlaneGeometry(0.3, 0.05));
    this.geometries.set('ring', new THREE.RingGeometry(0.05, 0.15, 16));
    this.geometries.set('cube', new THREE.BoxGeometry(0.12, 0.12, 0.12));
    this.geometries.set('sphere', new THREE.SphereGeometry(0.08, 6, 6));
  }

  private initPools(): void {
    // Pre-create pools for each particle type
    const poolSize = 50;
    
    ['star', 'circle', 'spark', 'ring', 'cube', 'sphere'].forEach(type => {
      const pool: THREE.Mesh[] = [];
      for (let i = 0; i < poolSize; i++) {
        const geometry = this.geometries.get(type)!.clone();
        const material = new THREE.MeshBasicMaterial({
          color: 0xFFFFFF,
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.visible = false;
        this.scene.add(mesh);
        pool.push(mesh);
      }
      this.pool.set(type, pool);
    });
  }

  private getFromPool(type: string): THREE.Mesh | null {
    const pool = this.pool.get(type);
    if (!pool) return null;
    
    for (const mesh of pool) {
      if (!mesh.visible) {
        mesh.visible = true;
        return mesh;
      }
    }
    
    return null;
  }

  emit(type: ParticleType, position: THREE.Vector3, count: number = 10, direction?: THREE.Vector3): void {
    const config = this.getConfig(type);
    
    for (let i = 0; i < count; i++) {
      const mesh = this.getFromPool(config.geometryType);
      if (!mesh) continue;
      
      mesh.position.copy(position);
      mesh.scale.setScalar(config.scale * (0.5 + Math.random() * 0.5));
      
      // Set color
      const color = config.colors[Math.floor(Math.random() * config.colors.length)];
      (mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 1;
      
      // Random rotation
      mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );
      
      // Calculate velocity
      let velocity: THREE.Vector3;
      if (direction) {
        // Spread around direction
        velocity = direction.clone()
          .multiplyScalar(config.speed)
          .add(new THREE.Vector3(
            (Math.random() - 0.5) * config.speed * 0.5,
            (Math.random() - 0.5) * config.speed * 0.5,
            (Math.random() - 0.5) * config.speed * 0.5
          ));
      } else {
        // Random explosion
        velocity = new THREE.Vector3(
          (Math.random() - 0.5) * 2,
          Math.random() * 0.5 + 0.5,
          (Math.random() - 0.5) * 2
        ).normalize().multiplyScalar(config.speed * (0.5 + Math.random() * 0.5));
      }
      
      this.particles.push({
        mesh,
        velocity,
        lifetime: config.lifetime * (0.7 + Math.random() * 0.6),
        maxLifetime: config.lifetime,
        rotationSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * config.rotationSpeed,
          (Math.random() - 0.5) * config.rotationSpeed,
          (Math.random() - 0.5) * config.rotationSpeed
        ),
        scaleDecay: config.scaleDecay,
        gravity: config.gravity
      });
    }
  }

  private getConfig(type: ParticleType): {
    geometryType: string;
    colors: number[];
    speed: number;
    lifetime: number;
    scale: number;
    scaleDecay: number;
    rotationSpeed: number;
    gravity: number;
  } {
    switch (type) {
      case 'impact':
        return {
          geometryType: 'star',
          colors: [this.colors.yellow, this.colors.orange, this.colors.white],
          speed: 8,
          lifetime: 0.4,
          scale: 1.2,
          scaleDecay: 3,
          rotationSpeed: 15,
          gravity: 0
        };
      
      case 'muzzleFlash':
        return {
          geometryType: 'star',
          colors: [this.colors.yellow, this.colors.orange, this.colors.white],
          speed: 15,
          lifetime: 0.1,
          scale: 0.8,
          scaleDecay: 10,
          rotationSpeed: 20,
          gravity: 0
        };
      
      case 'death':
        return {
          geometryType: 'cube',
          colors: [this.colors.red, this.colors.pink, this.colors.purple],
          speed: 12,
          lifetime: 0.8,
          scale: 1.5,
          scaleDecay: 1.5,
          rotationSpeed: 10,
          gravity: 15
        };
      
      case 'sparks':
        return {
          geometryType: 'spark',
          colors: [this.colors.yellow, this.colors.orange, this.colors.white],
          speed: 20,
          lifetime: 0.3,
          scale: 1,
          scaleDecay: 5,
          rotationSpeed: 25,
          gravity: 5
        };
      
      case 'slash':
        return {
          geometryType: 'spark',
          colors: [this.colors.teal, this.colors.white, this.colors.blue],
          speed: 25,
          lifetime: 0.2,
          scale: 2,
          scaleDecay: 8,
          rotationSpeed: 0,
          gravity: 0
        };
      
      case 'dash':
        return {
          geometryType: 'ring',
          colors: [this.colors.teal, this.colors.blue, this.colors.white],
          speed: 0,
          lifetime: 0.3,
          scale: 2,
          scaleDecay: -5, // Expand instead of shrink
          rotationSpeed: 5,
          gravity: 0
        };
      
      case 'doubleJump':
        return {
          geometryType: 'ring',
          colors: [this.colors.purple, this.colors.pink, this.colors.white],
          speed: 5,
          lifetime: 0.4,
          scale: 1.5,
          scaleDecay: -3,
          rotationSpeed: 0,
          gravity: -2 // Float up
        };
      
      case 'land':
        return {
          geometryType: 'circle',
          colors: [this.colors.yellow, this.colors.orange],
          speed: 8,
          lifetime: 0.3,
          scale: 1,
          scaleDecay: 4,
          rotationSpeed: 0,
          gravity: 0
        };
      
      case 'heal':
        return {
          geometryType: 'star',
          colors: [this.colors.green, this.colors.teal, this.colors.white],
          speed: 3,
          lifetime: 0.8,
          scale: 0.8,
          scaleDecay: 0.5,
          rotationSpeed: 5,
          gravity: -5
        };
      
      case 'hit':
        return {
          geometryType: 'star',
          colors: [this.colors.red, this.colors.orange, this.colors.yellow],
          speed: 10,
          lifetime: 0.25,
          scale: 1,
          scaleDecay: 6,
          rotationSpeed: 20,
          gravity: 0
        };
      
      default:
        return {
          geometryType: 'circle',
          colors: [this.colors.white],
          speed: 5,
          lifetime: 0.5,
          scale: 1,
          scaleDecay: 2,
          rotationSpeed: 5,
          gravity: 10
        };
    }
  }

  // Emit special effects
  emitDashTrail(position: THREE.Vector3, direction: THREE.Vector3): void {
    // Multiple rings along dash path
    for (let i = 0; i < 5; i++) {
      const offset = direction.clone().multiplyScalar(-i * 0.5);
      this.emit('dash', position.clone().add(offset), 1);
    }
  }

  emitSlashArc(position: THREE.Vector3, direction: THREE.Vector3): void {
    // Arc of slash particles
    const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
    
    for (let i = -3; i <= 3; i++) {
      const angle = (i / 3) * Math.PI * 0.3;
      const sparkDir = direction.clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
        .add(new THREE.Vector3(0, 0.3, 0));
      
      this.emit('slash', position.clone().add(direction.clone().multiplyScalar(1.5)), 2, sparkDir);
    }
  }

  emitLandingDust(position: THREE.Vector3, intensity: number): void {
    const count = Math.min(20, Math.floor(intensity * 2));
    
    // Circular dust ring
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(angle), 0.3, Math.sin(angle));
      this.emit('land', position.clone().add(new THREE.Vector3(0, 0.1, 0)), 1, dir);
    }
  }

  update(deltaTime: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      
      // Update lifetime
      particle.lifetime -= deltaTime;
      
      if (particle.lifetime <= 0) {
        // Return to pool
        particle.mesh.visible = false;
        this.particles.splice(i, 1);
        continue;
      }
      
      // Update position
      particle.velocity.y -= particle.gravity * deltaTime;
      particle.mesh.position.add(particle.velocity.clone().multiplyScalar(deltaTime));
      
      // Update rotation
      particle.mesh.rotation.x += particle.rotationSpeed.x * deltaTime;
      particle.mesh.rotation.y += particle.rotationSpeed.y * deltaTime;
      particle.mesh.rotation.z += particle.rotationSpeed.z * deltaTime;
      
      // Update scale
      const lifetimeRatio = particle.lifetime / particle.maxLifetime;
      if (particle.scaleDecay > 0) {
        // Shrink
        const scale = particle.mesh.scale.x * (1 - particle.scaleDecay * deltaTime);
        particle.mesh.scale.setScalar(Math.max(0.01, scale));
      } else if (particle.scaleDecay < 0) {
        // Expand
        const scale = particle.mesh.scale.x * (1 - particle.scaleDecay * deltaTime);
        particle.mesh.scale.setScalar(Math.min(5, scale));
      }
      
      // Update opacity
      (particle.mesh.material as THREE.MeshBasicMaterial).opacity = lifetimeRatio;
      
      // Slow down velocity
      particle.velocity.multiplyScalar(0.98);
    }
  }

  destroy(): void {
    // Clean up all particles
    for (const particle of this.particles) {
      this.scene.remove(particle.mesh);
      particle.mesh.geometry.dispose();
      (particle.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    
    // Clean up pools
    for (const [, pool] of this.pool) {
      for (const mesh of pool) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    }
    this.pool.clear();
    
    // Clean up geometries
    for (const [, geometry] of this.geometries) {
      geometry.dispose();
    }
    this.geometries.clear();
  }
}
