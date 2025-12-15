import * as THREE from 'three';

/**
 * Pistol weapon for Story Mode
 * First firearm the player discovers
 * Limited ammo, powerful but requires precision
 */

export interface PistolStats {
  damage: number;
  fireRate: number;
  maxAmmo: number;
  reserveAmmo: number;
  reloadTime: number;
  range: number;
  spread: number;
  recoil: number;
}

export class Pistol {
  private stats: PistolStats;
  private currentAmmo: number;
  private reserveAmmo: number;
  
  private lastFireTime: number = 0;
  private reloadStartTime: number = 0;
  private isReloadingState: boolean = false;
  
  // Visual components
  private group: THREE.Group;
  private bodyMesh!: THREE.Mesh;
  private barrelMesh!: THREE.Mesh;
  private gripMesh!: THREE.Mesh;
  private slideMesh!: THREE.Mesh;
  private handMesh!: THREE.Group;
  
  // Animation state
  private recoilOffset: number = 0;
  private slideOffset: number = 0;

  constructor() {
    this.stats = {
      damage: 25,
      fireRate: 0.3, // Slower, deliberate shots
      maxAmmo: 12,
      reserveAmmo: 36, // Limited ammo
      reloadTime: 1.5,
      range: 50,
      spread: 0.02,
      recoil: 0.15
    };
    
    this.currentAmmo = this.stats.maxAmmo;
    this.reserveAmmo = this.stats.reserveAmmo;
    
    this.group = new THREE.Group();
    this.createModel();
  }

  private createModel(): void {
    const metalColor = 0x2a2a2a;
    const metalMaterial = new THREE.MeshStandardMaterial({
      color: metalColor,
      metalness: 0.8,
      roughness: 0.3
    });
    
    const gripColor = 0x4a3728;
    const gripMaterial = new THREE.MeshStandardMaterial({
      color: gripColor,
      roughness: 0.8
    });
    
    // Main body/frame
    const bodyGeometry = new THREE.BoxGeometry(0.04, 0.08, 0.15);
    this.bodyMesh = new THREE.Mesh(bodyGeometry, metalMaterial);
    this.bodyMesh.position.set(0, 0, 0);
    this.group.add(this.bodyMesh);
    
    // Slide (top part that moves on recoil)
    const slideGeometry = new THREE.BoxGeometry(0.035, 0.04, 0.16);
    this.slideMesh = new THREE.Mesh(slideGeometry, metalMaterial);
    this.slideMesh.position.set(0, 0.05, -0.01);
    this.group.add(this.slideMesh);
    
    // Barrel
    const barrelGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8);
    this.barrelMesh = new THREE.Mesh(barrelGeometry, metalMaterial);
    this.barrelMesh.rotation.x = Math.PI / 2;
    this.barrelMesh.position.set(0, 0.05, -0.11);
    this.group.add(this.barrelMesh);
    
    // Barrel hole (dark)
    const holeGeometry = new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8);
    const holeMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const hole = new THREE.Mesh(holeGeometry, holeMaterial);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(0, 0.05, -0.16);
    this.group.add(hole);
    
    // Grip
    const gripGeometry = new THREE.BoxGeometry(0.035, 0.08, 0.04);
    this.gripMesh = new THREE.Mesh(gripGeometry, gripMaterial);
    this.gripMesh.position.set(0, -0.04, 0.04);
    this.gripMesh.rotation.x = 0.15;
    this.group.add(this.gripMesh);
    
    // Trigger guard
    const guardGeometry = new THREE.TorusGeometry(0.02, 0.004, 8, 12, Math.PI);
    const guard = new THREE.Mesh(guardGeometry, metalMaterial);
    guard.position.set(0, -0.02, 0);
    guard.rotation.x = Math.PI;
    guard.rotation.z = Math.PI / 2;
    this.group.add(guard);
    
    // Trigger
    const triggerGeometry = new THREE.BoxGeometry(0.005, 0.02, 0.015);
    const trigger = new THREE.Mesh(triggerGeometry, metalMaterial);
    trigger.position.set(0, -0.015, 0.01);
    this.group.add(trigger);
    
    // Sights - front
    const frontSightGeometry = new THREE.BoxGeometry(0.01, 0.015, 0.008);
    const frontSight = new THREE.Mesh(frontSightGeometry, metalMaterial);
    frontSight.position.set(0, 0.08, -0.06);
    this.group.add(frontSight);
    
    // Sights - rear
    const rearSightGeometry = new THREE.BoxGeometry(0.025, 0.012, 0.008);
    const rearSight = new THREE.Mesh(rearSightGeometry, metalMaterial);
    rearSight.position.set(0, 0.077, 0.05);
    this.group.add(rearSight);
    
    // Hand holding the pistol
    this.handMesh = this.createHand();
    this.handMesh.position.set(0, -0.05, 0.04);
    this.group.add(this.handMesh);
    
    // Magazine (visible in grip)
    const magGeometry = new THREE.BoxGeometry(0.025, 0.06, 0.03);
    const mag = new THREE.Mesh(magGeometry, metalMaterial);
    mag.position.set(0, -0.06, 0.04);
    this.group.add(mag);
    
    // Outline for visibility
    const outlineGeometry = new THREE.BoxGeometry(0.045, 0.085, 0.16);
    const outlineMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      side: THREE.BackSide
    });
    const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
    outline.scale.multiplyScalar(1.05);
    this.group.add(outline);
  }

  private createHand(): THREE.Group {
    const handGroup = new THREE.Group();
    const skinColor = 0xd4a574;
    const skinMaterial = new THREE.MeshToonMaterial({ color: skinColor });
    
    // Palm
    const palmGeometry = new THREE.BoxGeometry(0.06, 0.03, 0.07);
    const palm = new THREE.Mesh(palmGeometry, skinMaterial);
    handGroup.add(palm);
    
    // Fingers wrapped around grip
    const fingerGeometry = new THREE.CylinderGeometry(0.008, 0.007, 0.05, 6);
    
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Mesh(fingerGeometry, skinMaterial);
      finger.position.set(0.025 - i * 0.015, 0, -0.02);
      finger.rotation.x = Math.PI / 2;
      finger.rotation.z = 0.2;
      handGroup.add(finger);
    }
    
    // Thumb
    const thumbGeometry = new THREE.CylinderGeometry(0.009, 0.008, 0.04, 6);
    const thumb = new THREE.Mesh(thumbGeometry, skinMaterial);
    thumb.position.set(0.035, 0.01, 0.02);
    thumb.rotation.z = Math.PI / 3;
    handGroup.add(thumb);
    
    return handGroup;
  }

  canFire(currentTime: number): boolean {
    if (this.isReloadingState) return false;
    if (this.currentAmmo <= 0) return false;
    if (currentTime - this.lastFireTime < this.stats.fireRate) return false;
    return true;
  }

  fire(currentTime: number): { direction: THREE.Vector3 } | null {
    if (!this.canFire(currentTime)) return null;
    
    this.lastFireTime = currentTime;
    this.currentAmmo--;
    
    // Trigger recoil animation
    this.recoilOffset = 0.05;
    this.slideOffset = 0.03;
    
    // Add spread to direction
    const spread = this.stats.spread;
    const direction = new THREE.Vector3(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * spread,
      -1
    ).normalize();
    
    return { direction };
  }

  startReload(currentTime: number): boolean {
    if (this.isReloadingState) return false;
    if (this.currentAmmo === this.stats.maxAmmo) return false;
    if (this.reserveAmmo <= 0) return false;
    
    this.isReloadingState = true;
    this.reloadStartTime = currentTime;
    return true;
  }

  updateReload(currentTime: number): void {
    if (!this.isReloadingState) return;
    
    if (currentTime - this.reloadStartTime >= this.stats.reloadTime) {
      this.finishReload();
    }
  }

  private finishReload(): void {
    const needed = this.stats.maxAmmo - this.currentAmmo;
    const available = Math.min(needed, this.reserveAmmo);
    
    this.currentAmmo += available;
    this.reserveAmmo -= available;
    this.isReloadingState = false;
  }

  cancelReload(): void {
    this.isReloadingState = false;
  }

  update(deltaTime: number): void {
    // Animate recoil recovery
    this.recoilOffset *= Math.max(0, 1 - deltaTime * 15);
    this.slideOffset *= Math.max(0, 1 - deltaTime * 20);
    
    // Apply slide animation
    if (this.slideMesh) {
      this.slideMesh.position.z = -0.01 + this.slideOffset;
    }
    
    // Apply recoil to group
    this.group.rotation.x = -this.recoilOffset;
  }

  getGroup(): THREE.Group {
    return this.group;
  }

  getCurrentAmmo(): number {
    return this.currentAmmo;
  }

  getReserveAmmo(): number {
    return this.reserveAmmo;
  }

  getStats(): PistolStats & { name: string; projectilesPerShot: number } {
    return {
      ...this.stats,
      name: 'Pistol',
      projectilesPerShot: 1
    };
  }

  isReloading(): boolean {
    return this.isReloadingState;
  }

  getReloadProgress(currentTime: number): number {
    if (!this.isReloadingState) return 0;
    return Math.min(1, (currentTime - this.reloadStartTime) / this.stats.reloadTime);
  }

  addAmmo(amount: number): void {
    this.reserveAmmo = Math.min(this.reserveAmmo + amount, 60);
  }

  reset(): void {
    this.currentAmmo = this.stats.maxAmmo;
    this.reserveAmmo = this.stats.reserveAmmo;
    this.isReloadingState = false;
    this.recoilOffset = 0;
    this.slideOffset = 0;
  }
}

