import * as THREE from 'three';
import { WeaponType } from '../../types';

export interface ReloadAnimationState {
  phase: 'idle' | 'mag_eject' | 'mag_insert' | 'bolt' | 'shell_insert';
  progress: number;
  shellCount: number; // For shotgun
}

export class WeaponAnimations {
  private rifleGroup: THREE.Group;
  private shotgunGroup: THREE.Group;
  private currentWeaponType: WeaponType = 'rifle';
  
  // Rifle components
  private rifleMagazine: THREE.Mesh | null = null;
  private rifleMagazineEjected: THREE.Mesh | null = null;
  private rifleHand: THREE.Mesh | null = null;
  
  // Shotgun components
  private shotgunShells: THREE.Mesh[] = [];
  private shotgunHand: THREE.Mesh | null = null;
  
  // Animation state
  private reloadState: ReloadAnimationState = {
    phase: 'idle',
    progress: 0,
    shellCount: 0
  };
  
  // Timing
  private magEjectDuration: number = 0.3;
  private magInsertDuration: number = 0.5;
  private boltDuration: number = 0.2;
  private shellInsertDuration: number = 0.45;
  
  // Colors - matching reference images
  private colors = {
    weapon: 0x333333,        // Dark grey for rifle/shotgun
    weaponAlt: 0x444444,    // Slightly lighter grey
    weaponAccent: 0x555555,  // Accent grey
    outline: 0x222222,      // Dark outline
    magazine: 0x2C2C2C,     // Dark grey magazine
    shell: 0xFF0000,        // Red shell body (matching reference)
    shellBase: 0xFFD700,    // Yellow shell base (matching reference)
    hand: 0xFFDBAC          // Skin tone
  };

  constructor(scene: THREE.Scene) {
    this.rifleGroup = this.createRifle();
    this.shotgunGroup = this.createShotgun();
    
    scene.add(this.rifleGroup);
    scene.add(this.shotgunGroup);
    
    this.updateWeaponVisibility();
  }

  private createRifle(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'rifle';
    
    // Main receiver - dark grey, angular SMG/carbine style matching reference
    const receiverGeometry = new THREE.BoxGeometry(0.14, 0.20, 0.50);
    const receiverMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.weapon,
      metalness: 0.3,
      roughness: 0.7
    });
    const receiver = new THREE.Mesh(receiverGeometry, receiverMaterial);
    receiver.position.set(0, 0, 0);
    group.add(receiver);
    
    // Picatinny rail on top
    const railGeometry = new THREE.BoxGeometry(0.16, 0.03, 0.50);
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    rail.position.set(0, 0.115, 0);
    group.add(rail);
    
    // Rail segments (small squares)
    const segmentGeometry = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    const segmentMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    for (let i = -0.2; i < 0.2; i += 0.05) {
      const segment = new THREE.Mesh(segmentGeometry, segmentMaterial);
      segment.position.set(0, 0.12, i);
      group.add(segment);
    }
    
    // Flip-up iron sights (folded down)
    const frontSightGeometry = new THREE.BoxGeometry(0.02, 0.01, 0.03);
    const sightMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const frontSight = new THREE.Mesh(frontSightGeometry, sightMaterial);
    frontSight.position.set(0, 0.12, -0.22);
    group.add(frontSight);
    
    const rearSightGeometry = new THREE.BoxGeometry(0.02, 0.01, 0.03);
    const rearSight = new THREE.Mesh(rearSightGeometry, sightMaterial);
    rearSight.position.set(0, 0.12, 0.15);
    group.add(rearSight);
    
    // Rectangular cutouts/vents on sides
    const ventGeometry = new THREE.BoxGeometry(0.02, 0.08, 0.15);
    const ventMaterial = new THREE.MeshBasicMaterial({ color: 0x111111 });
    [-0.08, 0.08].forEach(offsetX => {
      const vent = new THREE.Mesh(ventGeometry, ventMaterial);
      vent.position.set(offsetX, 0, -0.1);
      group.add(vent);
    });
    
    // Suppressor - large cylindrical matching reference
    const suppressorGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.30, 12);
    const suppressorMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.weapon,
      metalness: 0.4,
      roughness: 0.6
    });
    const suppressor = new THREE.Mesh(suppressorGeometry, suppressorMaterial);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0, -0.4);
    group.add(suppressor);
    
    // Vertical foregrip - matching reference
    const foregripGeometry = new THREE.BoxGeometry(0.06, 0.12, 0.06);
    const foregripMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const foregrip = new THREE.Mesh(foregripGeometry, foregripMaterial);
    foregrip.position.set(0, -0.15, -0.15);
    group.add(foregrip);
    
    // Pistol grip
    const gripGeometry = new THREE.BoxGeometry(0.08, 0.18, 0.08);
    const gripMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const grip = new THREE.Mesh(gripGeometry, gripMaterial);
    grip.position.set(0, -0.25, 0.1);
    grip.rotation.x = 0.3;
    group.add(grip);
    
    // Fixed stock
    const stockGeometry = new THREE.BoxGeometry(0.12, 0.20, 0.15);
    const stockMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const stock = new THREE.Mesh(stockGeometry, stockMaterial);
    stock.position.set(0, 0, 0.32);
    group.add(stock);
    
    // Magazine well (visible opening)
    const magWellGeometry = new THREE.BoxGeometry(0.10, 0.14, 0.08);
    const magWellMaterial = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const magWell = new THREE.Mesh(magWellGeometry, magWellMaterial);
    magWell.position.set(0, -0.12, 0.15);
    group.add(magWell);
    
    // Box magazine - dark grey, straight matching reference
    const magGeometry = new THREE.BoxGeometry(0.09, 0.13, 0.07);
    const magMaterial = new THREE.MeshStandardMaterial({ color: this.colors.magazine });
    this.rifleMagazine = new THREE.Mesh(magGeometry, magMaterial);
    this.rifleMagazine.position.set(0, -0.12, 0.15);
    group.add(this.rifleMagazine);
    
    // Ejected magazine (for animation)
    const ejectedMagGeometry = new THREE.BoxGeometry(0.09, 0.13, 0.07);
    const ejectedMagMaterial = new THREE.MeshStandardMaterial({ color: this.colors.magazine });
    this.rifleMagazineEjected = new THREE.Mesh(ejectedMagGeometry, ejectedMagMaterial);
    this.rifleMagazineEjected.visible = false;
    group.add(this.rifleMagazineEjected);
    
    // Hand for reload - always visible when needed
    const handGeometry = new THREE.BoxGeometry(0.12, 0.14, 0.10);
    const handMaterial = new THREE.MeshStandardMaterial({ color: this.colors.hand });
    this.rifleHand = new THREE.Mesh(handGeometry, handMaterial);
    this.rifleHand.visible = false;
    group.add(this.rifleHand);
    
    // Always visible
    group.visible = true;
    
    return group;
  }

  private createShotgun(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'shotgun';
    
    // Main receiver - dark grey matching reference
    const receiverGeometry = new THREE.BoxGeometry(0.16, 0.22, 0.45);
    const receiverMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.weapon,
      metalness: 0.3,
      roughness: 0.7
    });
    const receiver = new THREE.Mesh(receiverGeometry, receiverMaterial);
    receiver.position.set(0, 0, 0);
    group.add(receiver);
    
    // Barrel - smooth dark barrel matching reference
    const barrelGeometry = new THREE.CylinderGeometry(0.055, 0.06, 0.30, 12);
    const barrelMaterial = new THREE.MeshStandardMaterial({ 
      color: this.colors.weapon,
      metalness: 0.4,
      roughness: 0.6
    });
    const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, -0.3);
    group.add(barrel);
    
    // Pump action - vertical grooves/ridges matching reference
    const pumpGeometry = new THREE.BoxGeometry(0.12, 0.14, 0.20);
    const pumpMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const pump = new THREE.Mesh(pumpGeometry, pumpMaterial);
    pump.position.set(0, -0.08, -0.1);
    group.add(pump);
    
    // Vertical grooves on pump
    const grooveGeometry = new THREE.BoxGeometry(0.001, 0.12, 0.18);
    const grooveMaterial = new THREE.MeshBasicMaterial({ color: 0x222222 });
    for (let i = -0.05; i <= 0.05; i += 0.025) {
      const groove = new THREE.Mesh(grooveGeometry, grooveMaterial);
      groove.position.set(i, -0.08, -0.1);
      group.add(groove);
    }
    
    // Picatinny rail on top
    const railGeometry = new THREE.BoxGeometry(0.18, 0.03, 0.45);
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    rail.position.set(0, 0.125, 0);
    group.add(rail);
    
    // Rail segments (small white squares matching reference)
    const segmentGeometry = new THREE.BoxGeometry(0.012, 0.012, 0.012);
    const segmentMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    for (let i = -0.2; i < 0.2; i += 0.05) {
      const segment = new THREE.Mesh(segmentGeometry, segmentMaterial);
      segment.position.set(0, 0.13, i);
      group.add(segment);
    }
    
    // Red dot sight - compact, blocky matching reference
    const sightGeometry = new THREE.BoxGeometry(0.08, 0.06, 0.10);
    const sightMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const sight = new THREE.Mesh(sightGeometry, sightMaterial);
    sight.position.set(0, 0.13, 0.1);
    group.add(sight);
    
    // Red dot lens
    const lensGeometry = new THREE.CircleGeometry(0.015, 8);
    const lensMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xFF0000,
      transparent: true,
      opacity: 0.8
    });
    const lens = new THREE.Mesh(lensGeometry, lensMaterial);
    lens.position.set(0, 0.13, 0.15);
    lens.rotation.x = -Math.PI / 2;
    group.add(lens);
    
    // Front sight post - small red matching reference
    const frontSightGeometry = new THREE.BoxGeometry(0.01, 0.02, 0.02);
    const frontSightMaterial = new THREE.MeshBasicMaterial({ color: 0xFF0000 });
    const frontSight = new THREE.Mesh(frontSightGeometry, frontSightMaterial);
    frontSight.position.set(0, 0.12, -0.42);
    group.add(frontSight);
    
    // Trigger guard
    const triggerGuardGeometry = new THREE.TorusGeometry(0.04, 0.008, 8, 16);
    const triggerGuardMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const triggerGuard = new THREE.Mesh(triggerGuardGeometry, triggerGuardMaterial);
    triggerGuard.position.set(0, -0.15, 0.15);
    triggerGuard.rotation.x = Math.PI / 2;
    group.add(triggerGuard);
    
    // Trigger
    const triggerGeometry = new THREE.BoxGeometry(0.02, 0.06, 0.03);
    const triggerMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const trigger = new THREE.Mesh(triggerGeometry, triggerMaterial);
    trigger.position.set(0, -0.18, 0.15);
    group.add(trigger);
    
    // Stock - solid dark matching reference
    const stockGeometry = new THREE.BoxGeometry(0.14, 0.22, 0.25);
    const stockMaterial = new THREE.MeshStandardMaterial({ color: this.colors.weapon });
    const stock = new THREE.Mesh(stockGeometry, stockMaterial);
    stock.position.set(0, 0, 0.35);
    group.add(stock);
    
    // Side saddle shell holder - on right side with 4 shells matching reference
    const sideSaddleGeometry = new THREE.BoxGeometry(0.04, 0.20, 0.15);
    const sideSaddleMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
    const sideSaddle = new THREE.Mesh(sideSaddleGeometry, sideSaddleMaterial);
    sideSaddle.position.set(0.10, 0, 0.25);
    group.add(sideSaddle);
    
    // Shells in side saddle - red body with yellow base matching reference
    for (let i = 0; i < 4; i++) {
      const shellBodyGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8);
      const shellBodyMaterial = new THREE.MeshStandardMaterial({ color: this.colors.shell });
      const shellBody = new THREE.Mesh(shellBodyGeometry, shellBodyMaterial);
      shellBody.rotation.x = Math.PI / 2;
      shellBody.position.set(0.10, -0.06 + i * 0.05, 0.25);
      group.add(shellBody);
      
      const shellBaseGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.015, 8);
      const shellBaseMaterial = new THREE.MeshStandardMaterial({ color: this.colors.shellBase });
      const shellBase = new THREE.Mesh(shellBaseGeometry, shellBaseMaterial);
      shellBase.rotation.x = Math.PI / 2;
      shellBase.position.set(0.10, -0.06 + i * 0.05, 0.28);
      group.add(shellBase);
    }
    
    // Open loading port (clearly visible) - matching reference
    const portGeometry = new THREE.BoxGeometry(0.14, 0.10, 0.12);
    const portMaterial = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const port = new THREE.Mesh(portGeometry, portMaterial);
    port.position.set(0, 0.08, 0.12);
    group.add(port);
    
    // Shells in tube (visible) - red body with yellow base matching reference
    for (let i = 0; i < 8; i++) {
      const shellBodyGeometry = new THREE.CylinderGeometry(0.018, 0.018, 0.07, 8);
      const shellBodyMaterial = new THREE.MeshStandardMaterial({ 
        color: this.colors.shell,
        metalness: 0.2,
        roughness: 0.5
      });
      const shellBody = new THREE.Mesh(shellBodyGeometry, shellBodyMaterial);
      shellBody.rotation.x = Math.PI / 2;
      shellBody.position.set(0, 0.08, 0.15 - i * 0.08);
      shellBody.visible = i < 8;
      this.shotgunShells.push(shellBody);
      group.add(shellBody);
      
      const shellBaseGeometry = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8);
      const shellBaseMaterial = new THREE.MeshStandardMaterial({ 
        color: this.colors.shellBase,
        metalness: 0.3,
        roughness: 0.4
      });
      const shellBase = new THREE.Mesh(shellBaseGeometry, shellBaseMaterial);
      shellBase.rotation.x = Math.PI / 2;
      shellBase.position.set(0, 0.08, 0.18 - i * 0.08);
      shellBase.visible = i < 8;
      group.add(shellBase);
    }
    
    // Hand for reload - always visible when needed
    const handGeometry = new THREE.BoxGeometry(0.12, 0.14, 0.10);
    const handMaterial = new THREE.MeshStandardMaterial({ color: this.colors.hand });
    this.shotgunHand = new THREE.Mesh(handGeometry, handMaterial);
    this.shotgunHand.visible = false;
    group.add(this.shotgunHand);
    
    // Always visible
    group.visible = true;
    
    return group;
  }

  setWeaponType(type: WeaponType): void {
    this.currentWeaponType = type;
    this.updateWeaponVisibility();
  }

  private updateWeaponVisibility(): void {
    // Weapons are always visible when equipped (matching reference requirement)
    this.rifleGroup.visible = this.currentWeaponType === 'rifle';
    this.shotgunGroup.visible = this.currentWeaponType === 'shotgun';
  }

  startReload(type: WeaponType, currentTime: number): void {
    this.reloadState.phase = type === 'rifle' ? 'mag_eject' : 'shell_insert';
    this.reloadState.progress = 0;
    this.reloadState.shellCount = 0;
    
    if (type === 'rifle' && this.rifleHand) {
      this.rifleHand.visible = true;
    } else if (type === 'shotgun' && this.shotgunHand) {
      this.shotgunHand.visible = true;
    }
  }

  updateReload(deltaTime: number, type: WeaponType, reloadProgress: number): void {
    if (this.reloadState.phase === 'idle') return;
    
    this.reloadState.progress += deltaTime;
    
    if (type === 'rifle') {
      this.updateRifleReload(reloadProgress);
    } else {
      this.updateShotgunReload(reloadProgress);
    }
  }

  private updateRifleReload(progress: number): void {
    const t = Math.min(1, progress);
    
    if (t < 0.2) {
      // Mag eject phase
      this.reloadState.phase = 'mag_eject';
      if (this.rifleMagazine && this.rifleMagazineEjected) {
        const ejectT = t / 0.2;
        this.rifleMagazine.position.y = THREE.MathUtils.lerp(-0.12, -0.25, ejectT);
        this.rifleMagazine.position.z = THREE.MathUtils.lerp(0.15, 0.2, ejectT);
        this.rifleMagazine.rotation.x = THREE.MathUtils.lerp(0, Math.PI / 4, ejectT);
        
        if (ejectT > 0.5) {
          this.rifleMagazine.visible = false;
          this.rifleMagazineEjected.visible = true;
          this.rifleMagazineEjected.position.copy(this.rifleMagazine.position);
          this.rifleMagazineEjected.rotation.copy(this.rifleMagazine.rotation);
        }
      }
    } else if (t < 0.7) {
      // Mag insert phase
      this.reloadState.phase = 'mag_insert';
      if (this.rifleHand) {
        const insertT = (t - 0.2) / 0.5;
        this.rifleHand.position.set(
          0.05,
          THREE.MathUtils.lerp(-0.3, -0.12, insertT),
          THREE.MathUtils.lerp(0.25, 0.15, insertT)
        );
      }
    } else if (t < 0.9) {
      // Bolt phase
      this.reloadState.phase = 'bolt';
      if (this.rifleHand) {
        this.rifleHand.position.set(0, -0.1, -0.1);
      }
    } else {
      // Finish
      this.reloadState.phase = 'idle';
      if (this.rifleMagazine) {
        this.rifleMagazine.visible = true;
        this.rifleMagazine.position.set(0, -0.12, 0.15);
        this.rifleMagazine.rotation.set(0, 0, 0);
      }
      if (this.rifleMagazineEjected) {
        this.rifleMagazineEjected.visible = false;
      }
      if (this.rifleHand) {
        this.rifleHand.visible = false;
      }
    }
  }

  private updateShotgunReload(progress: number): void {
    const shellsNeeded = 8 - this.shotgunShells.filter(s => s.visible).length;
    const shellProgress = (progress * shellsNeeded) % 1;
    const currentShell = Math.floor(progress * shellsNeeded);
    
    if (shellProgress < 0.8) {
      this.reloadState.phase = 'shell_insert';
      if (this.shotgunHand && currentShell < shellsNeeded) {
        const insertT = shellProgress / 0.8;
        this.shotgunHand.position.set(
          0.08,
          THREE.MathUtils.lerp(0.2, 0.06, insertT),
          THREE.MathUtils.lerp(0.25, 0.15 - currentShell * 0.09, insertT)
        );
        this.shotgunHand.rotation.set(
          THREE.MathUtils.lerp(0.3, 0, insertT),
          0,
          0
        );
      }
    } else {
      // Shell clicks in
      if (currentShell < shellsNeeded && this.shotgunShells[currentShell]) {
        this.shotgunShells[currentShell].visible = true;
      }
    }
    
    // Hide hand when done
    if (progress >= 1 && this.shotgunHand) {
      this.shotgunHand.visible = false;
      this.reloadState.phase = 'idle';
    }
  }

  finishReload(): void {
    this.reloadState.phase = 'idle';
    this.reloadState.progress = 0;
    
    if (this.rifleHand) this.rifleHand.visible = false;
    if (this.shotgunHand) this.shotgunHand.visible = false;
  }

  updateWeaponPosition(basePos: THREE.Vector3, rotation: THREE.Euler, reloadOffset: THREE.Vector3, cameraPosition: THREE.Vector3): void {
    const activeGroup = this.currentWeaponType === 'rifle' ? this.rifleGroup : this.shotgunGroup;
    
    // Position relative to camera for first-person view
    const finalPos = basePos.clone().add(reloadOffset);
    finalPos.applyQuaternion(new THREE.Quaternion().setFromEuler(rotation));
    
    // Add camera position to make it visible in first-person
    activeGroup.position.copy(cameraPosition).add(finalPos);
    activeGroup.rotation.copy(rotation);
    
    // Ensure weapon is always visible when equipped
    activeGroup.visible = true;
  }

  getReloadPhase(): string {
    return this.reloadState.phase;
  }

  destroy(): void {
    // Cleanup handled by scene
  }
}

