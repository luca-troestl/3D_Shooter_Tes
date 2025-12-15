import { WeaponType, WeaponStats, WeaponState } from '../../types';

export const WEAPON_STATS: Record<WeaponType, WeaponStats> = {
  rifle: {
    name: 'RIFLE',
    damage: 20,
    fireRate: 8, // shots per second
    magazineSize: 30,
    reloadTime: 2.0,
    spread: 0.02,
    projectilesPerShot: 1,
    range: 100,
    recoil: 0.3
  },
  shotgun: {
    name: 'SHOTGUN',
    damage: 15, // per pellet
    fireRate: 1.2,
    magazineSize: 8,
    reloadTime: 2.5,
    spread: 0.15,
    projectilesPerShot: 8,
    range: 30,
    recoil: 0.8
  }
};

export class Weapon {
  private type: WeaponType;
  private stats: WeaponStats;
  private state: WeaponState;

  constructor(type: WeaponType) {
    this.type = type;
    this.stats = WEAPON_STATS[type];
    this.state = {
      type,
      currentAmmo: this.stats.magazineSize,
      reserveAmmo: this.stats.magazineSize * 3,
      isReloading: false,
      lastFireTime: -Infinity, // Allow first shot immediately
      reloadStartTime: 0
    };
  }

  canFire(currentTime: number): boolean {
    if (this.state.isReloading) return false;
    if (this.state.currentAmmo <= 0) return false;
    
    const timeSinceLastFire = currentTime - this.state.lastFireTime;
    const fireInterval = 1 / this.stats.fireRate;
    
    return timeSinceLastFire >= fireInterval;
  }

  fire(currentTime: number): boolean {
    if (!this.canFire(currentTime)) return false;
    
    this.state.currentAmmo--;
    this.state.lastFireTime = currentTime;
    return true;
  }

  canReload(): boolean {
    if (this.state.isReloading) return false;
    if (this.state.currentAmmo >= this.stats.magazineSize) return false;
    if (this.state.reserveAmmo <= 0) return false;
    return true;
  }

  startReload(currentTime: number): boolean {
    if (!this.canReload()) return false;
    
    this.state.isReloading = true;
    this.state.reloadStartTime = currentTime;
    return true;
  }

  updateReload(currentTime: number): boolean {
    if (!this.state.isReloading) return false;
    
    const reloadProgress = currentTime - this.state.reloadStartTime;
    if (reloadProgress >= this.stats.reloadTime) {
      this.finishReload();
      return true; // Reload finished
    }
    return false;
  }

  finishReload(): void {
    const ammoNeeded = this.stats.magazineSize - this.state.currentAmmo;
    const ammoToAdd = Math.min(ammoNeeded, this.state.reserveAmmo);
    
    this.state.currentAmmo += ammoToAdd;
    this.state.reserveAmmo -= ammoToAdd;
    this.state.isReloading = false;
  }

  cancelReload(): void {
    this.state.isReloading = false;
  }

  getReloadProgress(currentTime: number): number {
    if (!this.state.isReloading) return 0;
    const progress = (currentTime - this.state.reloadStartTime) / this.stats.reloadTime;
    return Math.min(1, progress);
  }

  getStats(): WeaponStats {
    return this.stats;
  }

  getState(): WeaponState {
    return { ...this.state };
  }

  getType(): WeaponType {
    return this.type;
  }

  getCurrentAmmo(): number {
    return this.state.currentAmmo;
  }

  getReserveAmmo(): number {
    return this.state.reserveAmmo;
  }

  isReloading(): boolean {
    return this.state.isReloading;
  }

  addAmmo(amount: number): void {
    this.state.reserveAmmo += amount;
  }

  reset(): void {
    this.state = {
      type: this.type,
      currentAmmo: this.stats.magazineSize,
      reserveAmmo: this.stats.magazineSize * 3,
      isReloading: false,
      lastFireTime: -Infinity, // Allow first shot immediately
      reloadStartTime: 0
    };
  }
}

