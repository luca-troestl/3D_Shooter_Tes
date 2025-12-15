import * as THREE from 'three';

export interface SwordAttackResult {
  hit: boolean;
  damage: number;
  position: THREE.Vector3;
  direction: THREE.Vector3;
  isCritical: boolean;
}

export interface SwordAnimationState {
  phase: 'idle' | 'draw' | 'slash' | 'recovery';
  progress: number;
  rotation: THREE.Euler;
  position: THREE.Vector3;
  scale: THREE.Vector3;
  slashTrailPoints: THREE.Vector3[];
}

export interface MeleeCombatCallbacks {
  onSlashStart?: () => void;
  onSlashHit?: (result: SwordAttackResult) => void;
  onSlashEnd?: () => void;
  onComboIncrease?: (combo: number) => void;
}

export class MeleeCombat {
  // Sword mesh
  private swordGroup: THREE.Group;
  private swordMesh: THREE.Mesh;
  private swordTrail: THREE.Mesh;
  private trailGeometry: THREE.BufferGeometry;
  
  // Animation state
  private animState: SwordAnimationState = {
    phase: 'idle',
    progress: 0,
    rotation: new THREE.Euler(),
    position: new THREE.Vector3(),
    scale: new THREE.Vector3(1, 1, 1),
    slashTrailPoints: []
  };
  
  // Combat stats
  private baseDamage: number = 50;
  private critMultiplier: number = 2.0;
  private critChance: number = 0.2;
  private attackRange: number = 3.5;
  private attackCone: number = Math.PI / 2; // 90 degree cone
  
  // Timing
  private drawDuration: number = 0.08;     // Quick draw
  private slashDuration: number = 0.12;    // Fast slash
  private recoveryDuration: number = 0.15; // Brief recovery
  private impactFreezeDuration: number = 0.04;
  
  // Cooldown
  private cooldown: number = 0.4;
  private lastAttackTime: number = 0;
  
  // Combo system
  private comboCount: number = 0;
  private comboTimeout: number = 1.5;
  private lastHitTime: number = 0;
  
  // Impact freeze
  private freezeTimer: number = 0;
  
  // Trail effect
  private trailPoints: THREE.Vector3[] = [];
  private maxTrailPoints: number = 20;
  
  // Callbacks
  private callbacks: MeleeCombatCallbacks = {};
  
  // Colors
  private colors = {
    blade: 0x4ECDC4,        // Teal
    bladeEmissive: 0x00FFFF, // Cyan glow
    trail: 0xFFE135,         // Yellow
    trailEnd: 0xFF6B6B,      // Red
    handle: 0x2C3E50         // Dark
  };

  constructor(parentObject: THREE.Object3D) {
    this.swordGroup = new THREE.Group();
    this.swordGroup.visible = false;
    
    // Create sword mesh - stylized cartoon katana
    this.createSwordMesh();
    
    // Create trail mesh
    this.createTrailMesh();
    
    parentObject.add(this.swordGroup);
    
    // Position sword off-screen when idle (right side, for left-hand draw)
    this.swordGroup.position.set(0.8, -0.5, -0.3);
    this.swordGroup.rotation.set(0, Math.PI / 4, Math.PI / 2);
  }

  private createSwordMesh(): void {
    // Blade - elongated with cartoon proportions
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.lineTo(0.08, 0);
    bladeShape.lineTo(0.06, 1.2);
    bladeShape.lineTo(0, 1.3);
    bladeShape.lineTo(-0.02, 1.2);
    bladeShape.lineTo(0, 0);
    
    const extrudeSettings = {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2
    };
    
    const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, extrudeSettings);
    const bladeMaterial = new THREE.MeshToonMaterial({
      color: this.colors.blade,
      emissive: this.colors.bladeEmissive,
      emissiveIntensity: 0.3
    });
    
    this.swordMesh = new THREE.Mesh(bladeGeometry, bladeMaterial);
    
    // Handle
    const handleGeometry = new THREE.CylinderGeometry(0.03, 0.035, 0.25, 8);
    const handleMaterial = new THREE.MeshToonMaterial({ color: this.colors.handle });
    const handle = new THREE.Mesh(handleGeometry, handleMaterial);
    handle.position.set(0.03, -0.15, 0.01);
    handle.rotation.x = Math.PI / 2;
    
    // Guard
    const guardGeometry = new THREE.BoxGeometry(0.2, 0.03, 0.04);
    const guardMaterial = new THREE.MeshToonMaterial({ color: this.colors.trail });
    const guard = new THREE.Mesh(guardGeometry, guardMaterial);
    guard.position.set(0.03, -0.02, 0.01);
    
    // Outline for cartoon effect
    const outlineMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      side: THREE.BackSide
    });
    
    const bladeOutline = new THREE.Mesh(bladeGeometry.clone(), outlineMaterial);
    bladeOutline.scale.multiplyScalar(1.1);
    
    this.swordGroup.add(this.swordMesh);
    this.swordGroup.add(handle);
    this.swordGroup.add(guard);
    this.swordGroup.add(bladeOutline);
  }

  private createTrailMesh(): void {
    // Dynamic trail geometry
    this.trailGeometry = new THREE.BufferGeometry();
    
    const positions = new Float32Array(this.maxTrailPoints * 3 * 2); // 2 vertices per point
    const colors = new Float32Array(this.maxTrailPoints * 3 * 2);
    
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const trailMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    
    this.swordTrail = new THREE.Mesh(this.trailGeometry, trailMaterial);
    this.swordTrail.frustumCulled = false;
    this.swordGroup.parent?.add(this.swordTrail);
  }

  setCallbacks(callbacks: MeleeCombatCallbacks): void {
    this.callbacks = callbacks;
  }

  canAttack(currentTime: number): boolean {
    return currentTime - this.lastAttackTime >= this.cooldown && 
           this.animState.phase === 'idle';
  }

  startAttack(currentTime: number): void {
    if (!this.canAttack(currentTime)) return;
    
    this.lastAttackTime = currentTime;
    this.animState.phase = 'draw';
    this.animState.progress = 0;
    this.swordGroup.visible = true;
    this.trailPoints = [];
    
    this.callbacks.onSlashStart?.();
  }

  update(deltaTime: number, currentTime: number, cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3): SwordAttackResult | null {
    // Update combo timeout
    if (currentTime - this.lastHitTime > this.comboTimeout && this.comboCount > 0) {
      this.comboCount = 0;
    }
    
    // Impact freeze
    if (this.freezeTimer > 0) {
      this.freezeTimer -= deltaTime;
      return null;
    }
    
    if (this.animState.phase === 'idle') {
      this.swordGroup.visible = false;
      return null;
    }
    
    // Update animation
    let result: SwordAttackResult | null = null;
    
    switch (this.animState.phase) {
      case 'draw':
        result = this.updateDrawPhase(deltaTime);
        break;
      case 'slash':
        result = this.updateSlashPhase(deltaTime, cameraPosition, cameraDirection);
        break;
      case 'recovery':
        result = this.updateRecoveryPhase(deltaTime);
        break;
    }
    
    // Update trail
    this.updateTrail(deltaTime);
    
    return result;
  }

  private updateDrawPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.drawDuration;
    
    // Animation: sword drawn from right side with left hand
    // Start: off-screen right, blade pointing up
    // End: ready position (center-right, angled for diagonal slash)
    
    const t = this.easeOutQuad(Math.min(1, this.animState.progress));
    
    // Position interpolation
    this.swordGroup.position.set(
      THREE.MathUtils.lerp(0.8, 0.25, t),   // Move from right to center-right
      THREE.MathUtils.lerp(-0.5, -0.15, t), // Move up
      THREE.MathUtils.lerp(-0.3, -0.5, t)   // Move forward
    );
    
    // Rotation interpolation - prepare for bottom-left to top-left slash
    this.swordGroup.rotation.set(
      THREE.MathUtils.lerp(0, -0.3, t),
      THREE.MathUtils.lerp(Math.PI / 4, -Math.PI / 6, t),
      THREE.MathUtils.lerp(Math.PI / 2, Math.PI / 4, t)
    );
    
    // Scale - slight squash anticipation
    const squash = 1 - Math.sin(t * Math.PI) * 0.1;
    this.swordGroup.scale.set(squash, 1.1 - squash * 0.1, squash);
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'slash';
      this.animState.progress = 0;
    }
    
    return null;
  }

  private updateSlashPhase(deltaTime: number, cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3): SwordAttackResult | null {
    this.animState.progress += deltaTime / this.slashDuration;
    
    // Animation: diagonal slash from bottom-left to top-left
    // This creates a dramatic upward slash motion
    
    const t = this.easeInOutQuad(Math.min(1, this.animState.progress));
    
    // Position: sweep from bottom-right to top-left
    this.swordGroup.position.set(
      THREE.MathUtils.lerp(0.25, -0.35, t),  // Sweep left
      THREE.MathUtils.lerp(-0.15, 0.3, t),   // Sweep up
      THREE.MathUtils.lerp(-0.5, -0.4, t)    // Slight forward then back
    );
    
    // Rotation: blade follows the slash arc
    this.swordGroup.rotation.set(
      THREE.MathUtils.lerp(-0.3, 0.5, t),
      THREE.MathUtils.lerp(-Math.PI / 6, -Math.PI / 3, t),
      THREE.MathUtils.lerp(Math.PI / 4, -Math.PI / 4, t)
    );
    
    // Scale - stretch during fast part of swing (smear effect)
    const stretchFactor = Math.sin(t * Math.PI);
    this.swordGroup.scale.set(
      1 - stretchFactor * 0.15,
      1 + stretchFactor * 0.3,  // Stretch along blade
      1 - stretchFactor * 0.15
    );
    
    // Add trail point
    const tipPosition = new THREE.Vector3(0, 1.2, 0);
    tipPosition.applyQuaternion(this.swordGroup.quaternion);
    tipPosition.add(this.swordGroup.position);
    tipPosition.add(cameraPosition);
    this.trailPoints.push(tipPosition.clone());
    
    // Check for hit at peak of slash (middle of animation)
    let result: SwordAttackResult | null = null;
    if (t >= 0.3 && t <= 0.7 && this.animState.progress < 1) {
      // Return attack info - actual hit detection done in Game.ts
      const isCritical = Math.random() < this.critChance;
      const damage = this.baseDamage * (isCritical ? this.critMultiplier : 1) * (1 + this.comboCount * 0.2);
      
      result = {
        hit: true,
        damage: Math.floor(damage),
        position: cameraPosition.clone(),
        direction: cameraDirection.clone(),
        isCritical
      };
    }
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'recovery';
      this.animState.progress = 0;
      this.callbacks.onSlashEnd?.();
    }
    
    return result;
  }

  private updateRecoveryPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.recoveryDuration;
    
    const t = this.easeOutQuad(Math.min(1, this.animState.progress));
    
    // Return to off-screen
    this.swordGroup.position.set(
      THREE.MathUtils.lerp(-0.35, 0.6, t),
      THREE.MathUtils.lerp(0.3, -0.4, t),
      THREE.MathUtils.lerp(-0.4, -0.2, t)
    );
    
    this.swordGroup.rotation.set(
      THREE.MathUtils.lerp(0.5, 0, t),
      THREE.MathUtils.lerp(-Math.PI / 3, Math.PI / 4, t),
      THREE.MathUtils.lerp(-Math.PI / 4, Math.PI / 2, t)
    );
    
    // Scale back to normal
    this.swordGroup.scale.lerp(new THREE.Vector3(1, 1, 1), t);
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'idle';
      this.animState.progress = 0;
      this.swordGroup.visible = false;
    }
    
    return null;
  }

  private updateTrail(deltaTime: number): void {
    // Fade out old trail points
    while (this.trailPoints.length > this.maxTrailPoints) {
      this.trailPoints.shift();
    }
    
    // Update trail geometry
    if (this.trailPoints.length < 2) return;
    
    const positions = this.trailGeometry.attributes.position.array as Float32Array;
    const colors = this.trailGeometry.attributes.color.array as Float32Array;
    
    // Create ribbon from points
    for (let i = 0; i < this.trailPoints.length && i < this.maxTrailPoints; i++) {
      const point = this.trailPoints[i];
      const alpha = i / this.trailPoints.length;
      
      // Width varies along trail
      const width = 0.15 * alpha;
      
      positions[i * 6] = point.x - width;
      positions[i * 6 + 1] = point.y;
      positions[i * 6 + 2] = point.z;
      
      positions[i * 6 + 3] = point.x + width;
      positions[i * 6 + 4] = point.y;
      positions[i * 6 + 5] = point.z;
      
      // Color gradient: yellow to red
      const r = THREE.MathUtils.lerp(1, 1, alpha);
      const g = THREE.MathUtils.lerp(0.88, 0.42, alpha);
      const b = THREE.MathUtils.lerp(0.21, 0.42, alpha);
      
      colors[i * 6] = r;
      colors[i * 6 + 1] = g;
      colors[i * 6 + 2] = b;
      colors[i * 6 + 3] = r;
      colors[i * 6 + 4] = g;
      colors[i * 6 + 5] = b;
    }
    
    this.trailGeometry.attributes.position.needsUpdate = true;
    this.trailGeometry.attributes.color.needsUpdate = true;
  }

  registerHit(currentTime: number): void {
    // Increment combo
    this.comboCount++;
    this.lastHitTime = currentTime;
    
    // Impact freeze for juicy feel
    this.freezeTimer = this.impactFreezeDuration;
    
    this.callbacks.onComboIncrease?.(this.comboCount);
  }

  getComboCount(): number {
    return this.comboCount;
  }

  getAnimationPhase(): string {
    return this.animState.phase;
  }

  getAttackRange(): number {
    return this.attackRange;
  }

  getAttackCone(): number {
    return this.attackCone;
  }

  isAttacking(): boolean {
    return this.animState.phase !== 'idle';
  }

  // Easing functions
  private easeOutQuad(t: number): number {
    return 1 - (1 - t) * (1 - t);
  }

  private easeInOutQuad(t: number): number {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  destroy(): void {
    if (this.swordGroup.parent) {
      this.swordGroup.parent.remove(this.swordGroup);
    }
    if (this.swordTrail.parent) {
      this.swordTrail.parent.remove(this.swordTrail);
    }
    this.swordMesh.geometry.dispose();
    (this.swordMesh.material as THREE.Material).dispose();
    this.trailGeometry.dispose();
    (this.swordTrail.material as THREE.Material).dispose();
  }
}
