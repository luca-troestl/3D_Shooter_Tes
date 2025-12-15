import * as THREE from 'three';

export interface SwordAttackResult {
  hit: boolean;
  damage: number;
  position: THREE.Vector3;
  direction: THREE.Vector3;
  isCritical: boolean;
}

export interface SwordAnimationState {
  phase: 'idle' | 'anticipation' | 'draw' | 'ready' | 'slash' | 'recovery';
  progress: number;
  rotation: THREE.Euler;
  position: THREE.Vector3;
  scale: THREE.Vector3;
  slashTrailPoints: THREE.Vector3[];
  // Hand positions
  rightHandPos: THREE.Vector3;
  leftHandPos: THREE.Vector3;
  rightHandRot: THREE.Euler;
  leftHandRot: THREE.Euler;
}

export interface MeleeCombatCallbacks {
  onSlashStart?: () => void;
  onSlashHit?: (result: SwordAttackResult) => void;
  onSlashEnd?: () => void;
  onComboIncrease?: (combo: number) => void;
  onSwordDraw?: () => void;
  onSwordShing?: () => void;
}

export class MeleeCombat {
  // Sword mesh
  private swordGroup: THREE.Group;
  private swordMesh!: THREE.Mesh;
  private swordTrail!: THREE.Mesh;
  private trailGeometry!: THREE.BufferGeometry;
  
  // Hands
  private rightHandGroup!: THREE.Group;
  private leftHandGroup!: THREE.Group;
  private rightHandMesh!: THREE.Mesh;
  private leftHandMesh!: THREE.Mesh;
  
  // Afterimage effect
  private afterimageGroup!: THREE.Group;
  private afterimageMeshes: THREE.Mesh[] = [];
  private maxAfterimages: number = 3;
  
  // Glint effect
  private glintMesh!: THREE.Mesh;
  private glintTimer: number = 0;
  
  // Animation state
  private animState: SwordAnimationState = {
    phase: 'idle',
    progress: 0,
    rotation: new THREE.Euler(),
    position: new THREE.Vector3(),
    scale: new THREE.Vector3(1, 1, 1),
    slashTrailPoints: [],
    rightHandPos: new THREE.Vector3(),
    leftHandPos: new THREE.Vector3(),
    rightHandRot: new THREE.Euler(),
    leftHandRot: new THREE.Euler()
  };
  
  // Combat stats
  private baseDamage: number = 50;
  private critMultiplier: number = 2.0;
  private critChance: number = 0.2;
  private attackRange: number = 3.5;
  private attackCone: number = Math.PI / 2; // 90 degree cone
  
  // Timing - improved durations
  private anticipationDuration: number = 0.1;  // Body shift, hand grab
  private drawDuration: number = 0.4;          // Blade extraction
  private readyDuration: number = 0.15;        // Brief pause for readability
  private slashDuration: number = 0.35;        // Slash motion
  private recoveryDuration: number = 0.2;     // Return to idle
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
  
  // Colors - matching reference image
  private colors = {
    blade: 0xC0C0C0,        // Silver-gray metallic blade
    bladeEmissive: 0xFFFFFF, // White highlights on edges
    bladeWear: 0x8B7355,    // Purple/brown wear tones
    trail: 0xFFE135,         // Yellow
    trailEnd: 0xFF6B6B,      // Red
    guard: 0xFFD700,        // Golden guard and pommel
    handle: 0x8B4513,       // Reddish-brown wood/leather handle
    hand: 0xFFDBAC,          // Skin tone
    handOutline: 0x8B6F47    // Dark outline
  };

  constructor(parentObject: THREE.Object3D) {
    this.swordGroup = new THREE.Group();
    this.swordGroup.visible = false;
    
    // Create sword mesh - stylized cartoon katana
    this.createSwordMesh();
    
    // Create hands
    this.createHands();
    
    // Create trail mesh
    this.createTrailMesh();
    
    // Create afterimage effect
    this.createAfterimageEffect();
    
    // Create glint effect
    this.createGlintEffect();
    
    parentObject.add(this.swordGroup);
    
    // Position sword visible but ready (right side, for left-hand draw)
    // Sword is always visible when equipped (matching requirement)
    this.swordGroup.position.set(0.4, -0.3, -0.4);
    this.swordGroup.rotation.set(0, Math.PI / 6, Math.PI / 3);
    this.swordGroup.visible = true; // Always visible
  }

  private createSwordMesh(): void {
    // Blade - broad blade matching reference image
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.06, 0);
    bladeShape.lineTo(0.06, 0);
    bladeShape.lineTo(0.05, 1.0);
    bladeShape.lineTo(0, 1.1);  // Sharp point
    bladeShape.lineTo(-0.05, 1.0);
    bladeShape.lineTo(-0.06, 0);
    
    const extrudeSettings = {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3
    };
    
    const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, extrudeSettings);
    
    // Metallic blade with wear - matching reference
    const bladeMaterial = new THREE.MeshStandardMaterial({
      color: this.colors.blade,
      metalness: 0.8,
      roughness: 0.3,
      emissive: this.colors.bladeEmissive,
      emissiveIntensity: 0.1
    });
    
    this.swordMesh = new THREE.Mesh(bladeGeometry, bladeMaterial);
    
    // Add wear details (scratches/streaks)
    const wearGeometry = new THREE.BoxGeometry(0.001, 0.8, 0.02);
    const wearMaterial = new THREE.MeshBasicMaterial({ 
      color: this.colors.bladeWear,
      transparent: true,
      opacity: 0.3
    });
    for (let i = 0; i < 3; i++) {
      const wear = new THREE.Mesh(wearGeometry, wearMaterial);
      wear.position.set((Math.random() - 0.5) * 0.04, 0.3 + i * 0.2, 0.015);
      wear.rotation.z = (Math.random() - 0.5) * 0.1;
      this.swordGroup.add(wear);
    }
    
    // Handle - reddish-brown, ergonomic shape matching reference
    const handleShape = new THREE.Shape();
    handleShape.moveTo(-0.025, 0);
    handleShape.lineTo(0.025, 0);
    handleShape.lineTo(0.03, -0.15);
    handleShape.lineTo(0.02, -0.25);
    handleShape.lineTo(-0.02, -0.25);
    handleShape.lineTo(-0.03, -0.15);
    handleShape.lineTo(-0.025, 0);
    
    const handleExtrudeSettings = {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2
    };
    
    const handleGeometry = new THREE.ExtrudeGeometry(handleShape, handleExtrudeSettings);
    const handleMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.handle,
      roughness: 0.7,
      metalness: 0.1
    });
    const handle = new THREE.Mesh(handleGeometry, handleMaterial);
    handle.position.set(0, -0.12, 0);
    handle.rotation.x = Math.PI / 2;
    
    // Guard - bright golden/brass matching reference
    const guardGeometry = new THREE.BoxGeometry(0.25, 0.04, 0.05);
    const guardMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.guard,
      metalness: 0.9,
      roughness: 0.2
    });
    const guard = new THREE.Mesh(guardGeometry, guardMaterial);
    guard.position.set(0, -0.02, 0);
    
    // Pommel - spherical, matching guard color
    const pommelGeometry = new THREE.SphereGeometry(0.025, 12, 8);
    const pommelMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.guard,
      metalness: 0.9,
      roughness: 0.2
    });
    const pommel = new THREE.Mesh(pommelGeometry, pommelMaterial);
    pommel.position.set(0, -0.27, 0);
    
    // Edge highlights (sharp edges)
    const edgeGeometry = new THREE.BoxGeometry(0.001, 1.0, 0.03);
    const edgeMaterial = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending
    });
    [-0.06, 0.06].forEach(offsetX => {
      const edge = new THREE.Mesh(edgeGeometry, edgeMaterial);
      edge.position.set(offsetX, 0.55, 0.015);
      this.swordGroup.add(edge);
    });
    
    this.swordGroup.add(this.swordMesh);
    this.swordGroup.add(handle);
    this.swordGroup.add(guard);
    this.swordGroup.add(pommel);
    
    // Make sword always visible when equipped
    this.swordGroup.visible = true;
  }

  private createHands(): void {
    // Right hand (stabilizes grip)
    this.rightHandGroup = new THREE.Group();
    const rightHandGeometry = new THREE.BoxGeometry(0.12, 0.15, 0.08);
    const rightHandMaterial = new THREE.MeshToonMaterial({ color: this.colors.hand });
    this.rightHandMesh = new THREE.Mesh(rightHandGeometry, rightHandMaterial);
    
    // Right hand outline
    const rightHandOutline = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.17, 0.10),
      new THREE.MeshBasicMaterial({ color: this.colors.handOutline, side: THREE.BackSide })
    );
    
    this.rightHandGroup.add(this.rightHandMesh);
    this.rightHandGroup.add(rightHandOutline);
    this.swordGroup.add(this.rightHandGroup);
    
    // Left hand (draws sword)
    this.leftHandGroup = new THREE.Group();
    const leftHandGeometry = new THREE.BoxGeometry(0.12, 0.15, 0.08);
    const leftHandMaterial = new THREE.MeshToonMaterial({ color: this.colors.hand });
    this.leftHandMesh = new THREE.Mesh(leftHandGeometry, leftHandMaterial);
    
    // Left hand outline
    const leftHandOutline = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.17, 0.10),
      new THREE.MeshBasicMaterial({ color: this.colors.handOutline, side: THREE.BackSide })
    );
    
    this.leftHandGroup.add(this.leftHandMesh);
    this.leftHandGroup.add(leftHandOutline);
    this.swordGroup.add(this.leftHandGroup);
    
    // Initial hand positions (off-screen)
    this.rightHandGroup.position.set(0.1, -0.15, -0.05);
    this.leftHandGroup.position.set(0.15, -0.15, -0.05);
  }

  private createAfterimageEffect(): void {
    this.afterimageGroup = new THREE.Group();
    this.swordGroup.parent?.add(this.afterimageGroup);
    
    for (let i = 0; i < this.maxAfterimages; i++) {
      const afterimageGeometry = new THREE.ExtrudeGeometry(
        new THREE.Shape().moveTo(0, 0).lineTo(0.08, 0).lineTo(0.06, 1.2).lineTo(0, 1.3).lineTo(-0.02, 1.2).lineTo(0, 0),
        { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
      );
      const afterimageMaterial = new THREE.MeshBasicMaterial({
        color: this.colors.blade,
        transparent: true,
        opacity: 0.3 - (i * 0.1),
        blending: THREE.AdditiveBlending
      });
      const afterimage = new THREE.Mesh(afterimageGeometry, afterimageMaterial);
      afterimage.visible = false;
      this.afterimageMeshes.push(afterimage);
      this.afterimageGroup.add(afterimage);
    }
  }

  private createGlintEffect(): void {
    const glintGeometry = new THREE.PlaneGeometry(0.3, 0.05);
    const glintMaterial = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    });
    this.glintMesh = new THREE.Mesh(glintGeometry, glintMaterial);
    this.glintMesh.visible = false;
    this.swordGroup.add(this.glintMesh);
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
    this.animState.phase = 'anticipation';
    this.animState.progress = 0;
    this.swordGroup.visible = true;
    this.leftHandGroup.visible = true;
    this.rightHandGroup.visible = true;
    this.trailPoints = [];
    this.glintTimer = 0;
    
    // Hide all afterimages
    this.afterimageMeshes.forEach(mesh => mesh.visible = false);
    
    this.callbacks.onSlashStart?.();
  }

  update(deltaTime: number, currentTime: number, cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, cameraRotation?: THREE.Euler): SwordAttackResult | null {
    // Update combo timeout
    if (currentTime - this.lastHitTime > this.comboTimeout && this.comboCount > 0) {
      this.comboCount = 0;
    }
    
    // Impact freeze
    if (this.freezeTimer > 0) {
      this.freezeTimer -= deltaTime;
      return null;
    }
    
    // Sword is always visible when equipped (matching reference requirement)
    // Only hide hands when idle
    if (this.animState.phase === 'idle') {
      this.leftHandGroup.visible = false;
      this.rightHandGroup.visible = false;
      // Keep sword visible and positioned ready (right side)
      this.swordGroup.position.set(0.4, -0.3, -0.4);
      this.swordGroup.rotation.set(0, Math.PI / 6, Math.PI / 3);
      return null;
    }
    
    // Update animation
    let result: SwordAttackResult | null = null;
    
    switch (this.animState.phase) {
      case 'anticipation':
        result = this.updateAnticipationPhase(deltaTime);
        break;
      case 'draw':
        result = this.updateDrawPhase(deltaTime);
        break;
      case 'ready':
        result = this.updateReadyPhase(deltaTime);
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
    
    // Update afterimages
    this.updateAfterimages(deltaTime);
    
    // Update glint
    this.updateGlint(deltaTime);
    
    return result;
  }

  private updateAnticipationPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.anticipationDuration;
    const t = this.easeOutQuad(Math.min(1, this.animState.progress));
    
    // Body shifts slightly right, left hand reaches for grip
    this.swordGroup.position.set(
      THREE.MathUtils.lerp(0.8, 0.75, t),   // Slight right shift
      THREE.MathUtils.lerp(-0.5, -0.45, t), // Slight up
      THREE.MathUtils.lerp(-0.3, -0.25, t)  // Slight forward
    );
    
    // Left hand reaches for grip
    this.leftHandGroup.position.set(
      THREE.MathUtils.lerp(0.15, 0.12, t),  // Move to grip position
      THREE.MathUtils.lerp(-0.15, -0.12, t),
      THREE.MathUtils.lerp(-0.05, -0.08, t)
    );
    this.leftHandGroup.rotation.set(
      THREE.MathUtils.lerp(0, 0.2, t),      // Grip tightening
      0,
      THREE.MathUtils.lerp(0, -0.1, t)
    );
    
    // Right hand stabilizes
    this.rightHandGroup.position.set(
      THREE.MathUtils.lerp(0.1, 0.08, t),
      THREE.MathUtils.lerp(-0.15, -0.12, t),
      THREE.MathUtils.lerp(-0.05, -0.08, t)
    );
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'draw';
      this.animState.progress = 0;
    }
    
    return null;
  }

  private updateDrawPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.drawDuration;
    const t = this.easeOutQuad(Math.min(1, this.animState.progress));
    
    // Left hand actively pulls sword out
    // Blade slides out visibly with metallic glint
    const bladeExtraction = Math.min(1, t * 1.5); // Blade fully out at 66% of draw
    
    // Sword position - moves from right side to ready position
    this.swordGroup.position.set(
      THREE.MathUtils.lerp(0.75, 0.25, t),   // Move from right to center-right
      THREE.MathUtils.lerp(-0.45, -0.15, t), // Move up
      THREE.MathUtils.lerp(-0.25, -0.5, t)   // Move forward
    );
    
    // Rotation - blade rotates as it's drawn
    this.swordGroup.rotation.set(
      THREE.MathUtils.lerp(0, -0.3, t),
      THREE.MathUtils.lerp(Math.PI / 4, -Math.PI / 6, t),
      THREE.MathUtils.lerp(Math.PI / 2, Math.PI / 4, t)
    );
    
    // Left hand pulls back as blade extracts
    this.leftHandGroup.position.set(
      THREE.MathUtils.lerp(0.12, 0.18, t * 0.8),  // Pulls back
      THREE.MathUtils.lerp(-0.12, -0.10, t),
      THREE.MathUtils.lerp(-0.08, -0.12, t)
    );
    this.leftHandGroup.rotation.set(
      THREE.MathUtils.lerp(0.2, 0.4, t),  // More grip tightening
      0,
      THREE.MathUtils.lerp(-0.1, -0.2, t)
    );
    
    // Right hand stabilizes grip
    this.rightHandGroup.position.set(
      THREE.MathUtils.lerp(0.08, 0.06, t),
      THREE.MathUtils.lerp(-0.12, -0.10, t),
      THREE.MathUtils.lerp(-0.08, -0.10, t)
    );
    
    // Glint effect during extraction (at 50% of draw)
    if (t > 0.4 && t < 0.6) {
      this.glintMesh.visible = true;
      this.glintMesh.position.set(0, bladeExtraction * 0.6, 0);
      this.glintMesh.rotation.z = Math.PI / 4;
      this.glintTimer = 0.2;
    }
    
    // Play draw sound at 50% extraction
    if (t > 0.45 && t < 0.55) {
      this.callbacks.onSwordDraw?.();
    }
    
    // Play shing sound when blade fully out
    if (t > 0.9 && t < 0.95) {
      this.callbacks.onSwordShing?.();
    }
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'ready';
      this.animState.progress = 0;
      this.glintMesh.visible = false;
    }
    
    return null;
  }

  private updateReadyPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.readyDuration;
    const t = Math.min(1, this.animState.progress);
    
    // Brief pause - sword fully drawn, hands in position
    // Slight settling motion for readability
    const settle = Math.sin(t * Math.PI) * 0.02;
    this.swordGroup.position.y += settle;
    
    // Hands maintain grip with micro-animations
    const gripTighten = Math.sin(t * Math.PI * 2) * 0.01;
    this.leftHandGroup.scale.set(1 + gripTighten, 1 + gripTighten, 1 + gripTighten);
    this.rightHandGroup.scale.set(1 + gripTighten * 0.5, 1 + gripTighten * 0.5, 1 + gripTighten * 0.5);
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'slash';
      this.animState.progress = 0;
      this.leftHandGroup.scale.set(1, 1, 1);
      this.rightHandGroup.scale.set(1, 1, 1);
    }
    
    return null;
  }

  private updateSlashPhase(deltaTime: number, cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3): SwordAttackResult | null {
    this.animState.progress += deltaTime / this.slashDuration;
    
    // Animation: half-circular slash from bottom-left to top-left
    const t = this.easeInOutQuad(Math.min(1, this.animState.progress));
    
    // Arc motion - half circle
    const angle = t * Math.PI; // 0 to PI for half circle
    const radius = 0.3;
    const centerX = 0.25;
    const centerY = -0.15;
    
    // Position: arc sweep
    this.swordGroup.position.set(
      centerX + Math.cos(angle + Math.PI) * radius,  // Sweep left in arc
      centerY + Math.sin(angle + Math.PI) * radius + 0.15, // Sweep up
      THREE.MathUtils.lerp(-0.5, -0.4, t)
    );
    
    // Rotation: blade follows the slash arc
    this.swordGroup.rotation.set(
      THREE.MathUtils.lerp(-0.3, 0.5, t),
      THREE.MathUtils.lerp(-Math.PI / 6, -Math.PI / 3, t),
      THREE.MathUtils.lerp(Math.PI / 4, -Math.PI / 4, t)
    );
    
    // Motion blur - selective stretch on blade only
    const stretchFactor = Math.sin(t * Math.PI);
    const motionBlur = stretchFactor > 0.5 ? stretchFactor : 0;
    this.swordGroup.scale.set(
      1 - motionBlur * 0.15,
      1 + motionBlur * 0.3,  // Stretch along blade
      1 - motionBlur * 0.15
    );
    
    // Hands follow the slash motion
    this.leftHandGroup.position.set(
      this.swordGroup.position.x + 0.12,
      this.swordGroup.position.y - 0.05,
      this.swordGroup.position.z - 0.05
    );
    this.rightHandGroup.position.set(
      this.swordGroup.position.x + 0.06,
      this.swordGroup.position.y - 0.05,
      this.swordGroup.position.z - 0.05
    );
    
    // Add trail point
    const tipPosition = new THREE.Vector3(0, 1.2, 0);
    tipPosition.applyQuaternion(this.swordGroup.quaternion);
    tipPosition.add(this.swordGroup.position);
    tipPosition.add(cameraPosition);
    this.trailPoints.push(tipPosition.clone());
    
    // Afterimage effect during fast part
    if (t > 0.3 && t < 0.8 && this.trailPoints.length % 3 === 0) {
      this.addAfterimage();
    }
    
    // Glint animation along blade edge
    if (t > 0.2 && t < 0.8) {
      this.glintMesh.visible = true;
      this.glintMesh.position.set(0, 0.3 + (t - 0.2) * 0.6, 0);
      this.glintMesh.rotation.z = Math.PI / 4 + t * Math.PI;
      this.glintTimer = 0.1;
    }
    
    // Check for hit at 70% of animation (peak impact)
    let result: SwordAttackResult | null = null;
    if (t >= 0.65 && t <= 0.75 && this.animState.progress < 1) {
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
      this.glintMesh.visible = false;
      this.callbacks.onSlashEnd?.();
    }
    
    return result;
  }

  private updateRecoveryPhase(deltaTime: number): null {
    this.animState.progress += deltaTime / this.recoveryDuration;
    
    const t = this.easeOutQuad(Math.min(1, this.animState.progress));
    
    // Return to off-screen with follow-through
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
    
    // Hands return to off-screen position
    this.leftHandGroup.position.set(
      THREE.MathUtils.lerp(this.leftHandGroup.position.x, 0.15, t),
      THREE.MathUtils.lerp(this.leftHandGroup.position.y, -0.15, t),
      THREE.MathUtils.lerp(this.leftHandGroup.position.z, -0.05, t)
    );
    this.rightHandGroup.position.set(
      THREE.MathUtils.lerp(this.rightHandGroup.position.x, 0.1, t),
      THREE.MathUtils.lerp(this.rightHandGroup.position.y, -0.15, t),
      THREE.MathUtils.lerp(this.rightHandGroup.position.z, -0.05, t)
    );
    
    // Scale back to normal
    this.swordGroup.scale.lerp(new THREE.Vector3(1, 1, 1), t);
    
    if (this.animState.progress >= 1) {
      this.animState.phase = 'idle';
      this.animState.progress = 0;
      // Sword stays visible (matching requirement)
      this.swordGroup.visible = true;
      this.leftHandGroup.visible = false;
      this.rightHandGroup.visible = false;
      // Return to ready position
      this.swordGroup.position.set(0.4, -0.3, -0.4);
      this.swordGroup.rotation.set(0, Math.PI / 6, Math.PI / 3);
    }
    
    return null;
  }

  private addAfterimage(): void {
    // Find next available afterimage slot
    for (let i = 0; i < this.afterimageMeshes.length; i++) {
      if (!this.afterimageMeshes[i].visible) {
        const afterimage = this.afterimageMeshes[i];
        afterimage.visible = true;
        afterimage.position.copy(this.swordGroup.position);
        afterimage.rotation.copy(this.swordGroup.rotation);
        afterimage.scale.copy(this.swordGroup.scale);
        
        // Fade out over time
        const material = afterimage.material as THREE.MeshBasicMaterial;
        material.opacity = 0.3;
        break;
      }
    }
  }

  private updateAfterimages(deltaTime: number): void {
    this.afterimageMeshes.forEach((mesh, index) => {
      if (mesh.visible) {
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.opacity -= deltaTime * 2; // Fade out
        
        if (material.opacity <= 0) {
          mesh.visible = false;
          material.opacity = 0.3; // Reset for next use
        }
      }
    });
  }

  private updateGlint(deltaTime: number): void {
    if (this.glintTimer > 0) {
      this.glintTimer -= deltaTime;
      if (this.glintTimer <= 0) {
        this.glintMesh.visible = false;
      } else {
        const material = this.glintMesh.material as THREE.MeshBasicMaterial;
        material.opacity = this.glintTimer / 0.2 * 0.8;
      }
    }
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

  reset(): void {
    this.animState.phase = 'idle';
    this.animState.progress = 0;
    this.comboCount = 0;
    this.lastAttackTime = 0;
    this.lastHitTime = 0;
    this.swordGroup.visible = true;
    this.swordTrail.visible = false;
    this.glintMesh.visible = false;
    
    // Hide afterimages
    this.afterimageMeshes.forEach(mesh => {
      mesh.visible = false;
    });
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
    if (this.afterimageGroup.parent) {
      this.afterimageGroup.parent.remove(this.afterimageGroup);
    }
    
    this.swordMesh.geometry.dispose();
    (this.swordMesh.material as THREE.Material).dispose();
    this.trailGeometry.dispose();
    (this.swordTrail.material as THREE.Material).dispose();
    
    // Dispose hands
    this.rightHandMesh.geometry.dispose();
    (this.rightHandMesh.material as THREE.Material).dispose();
    this.leftHandMesh.geometry.dispose();
    (this.leftHandMesh.material as THREE.Material).dispose();
    
    // Dispose afterimages
    this.afterimageMeshes.forEach(mesh => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    
    // Dispose glint
    this.glintMesh.geometry.dispose();
    (this.glintMesh.material as THREE.Material).dispose();
  }
}
