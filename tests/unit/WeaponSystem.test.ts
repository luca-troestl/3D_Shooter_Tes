import { describe, it, expect, beforeEach } from 'vitest';
import { Weapon, WEAPON_STATS } from '../../src/game/weapons/Weapon';

describe('WeaponSystem', () => {
  describe('Rifle', () => {
    let rifle: Weapon;

    beforeEach(() => {
      rifle = new Weapon('rifle');
    });

    it('should initialize with full magazine', () => {
      expect(rifle.getCurrentAmmo()).toBe(WEAPON_STATS.rifle.magazineSize);
    });

    it('should initialize with reserve ammo', () => {
      expect(rifle.getReserveAmmo()).toBe(WEAPON_STATS.rifle.magazineSize * 3);
    });

    it('should decrement ammo on fire', () => {
      const initialAmmo = rifle.getCurrentAmmo();
      rifle.fire(0);
      expect(rifle.getCurrentAmmo()).toBe(initialAmmo - 1);
    });

    it('should respect fire rate cooldown', () => {
      rifle.fire(0);
      // Immediately after firing, should not be able to fire
      expect(rifle.canFire(0)).toBe(false);
      
      // After cooldown, should be able to fire
      const cooldown = 1 / WEAPON_STATS.rifle.fireRate;
      expect(rifle.canFire(cooldown + 0.01)).toBe(true);
    });

    it('should not fire when empty', () => {
      // Empty the magazine
      for (let i = 0; i < WEAPON_STATS.rifle.magazineSize; i++) {
        rifle.fire(i * 0.2); // Fire with enough time between shots
      }
      expect(rifle.getCurrentAmmo()).toBe(0);
      expect(rifle.canFire(100)).toBe(false);
    });

    it('should allow reload when not full', () => {
      rifle.fire(0);
      expect(rifle.canReload()).toBe(true);
    });

    it('should not allow reload when full', () => {
      expect(rifle.canReload()).toBe(false);
    });

    it('should complete reload after reload time', () => {
      rifle.fire(0); // Use one bullet
      rifle.startReload(0);
      expect(rifle.isReloading()).toBe(true);
      
      // Before reload completes
      rifle.updateReload(WEAPON_STATS.rifle.reloadTime - 0.1);
      expect(rifle.isReloading()).toBe(true);
      
      // After reload completes
      rifle.updateReload(WEAPON_STATS.rifle.reloadTime + 0.1);
      expect(rifle.isReloading()).toBe(false);
      expect(rifle.getCurrentAmmo()).toBe(WEAPON_STATS.rifle.magazineSize);
    });

    it('should track reload progress', () => {
      rifle.fire(0);
      rifle.startReload(0);
      
      const halfwayTime = WEAPON_STATS.rifle.reloadTime / 2;
      const progress = rifle.getReloadProgress(halfwayTime);
      expect(progress).toBeCloseTo(0.5, 1);
    });
  });

  describe('Shotgun', () => {
    let shotgun: Weapon;

    beforeEach(() => {
      shotgun = new Weapon('shotgun');
    });

    it('should have correct stats', () => {
      const stats = shotgun.getStats();
      expect(stats.projectilesPerShot).toBe(8);
      expect(stats.spread).toBeGreaterThan(WEAPON_STATS.rifle.spread);
    });

    it('should initialize with full magazine', () => {
      expect(shotgun.getCurrentAmmo()).toBe(WEAPON_STATS.shotgun.magazineSize);
    });

    it('should have slower fire rate than rifle', () => {
      expect(WEAPON_STATS.shotgun.fireRate).toBeLessThan(WEAPON_STATS.rifle.fireRate);
    });

    it('should have higher recoil than rifle', () => {
      expect(WEAPON_STATS.shotgun.recoil).toBeGreaterThan(WEAPON_STATS.rifle.recoil);
    });
  });

  describe('Weapon Reset', () => {
    it('should reset weapon to initial state', () => {
      const weapon = new Weapon('rifle');
      
      // Use some ammo
      weapon.fire(0);
      weapon.fire(0.2);
      
      // Reset
      weapon.reset();
      
      expect(weapon.getCurrentAmmo()).toBe(WEAPON_STATS.rifle.magazineSize);
      expect(weapon.getReserveAmmo()).toBe(WEAPON_STATS.rifle.magazineSize * 3);
      expect(weapon.isReloading()).toBe(false);
    });
  });

  describe('Add Ammo', () => {
    it('should add reserve ammo', () => {
      const weapon = new Weapon('rifle');
      const initialReserve = weapon.getReserveAmmo();
      
      weapon.addAmmo(30);
      
      expect(weapon.getReserveAmmo()).toBe(initialReserve + 30);
    });
  });
});

