import { describe, it, expect, beforeEach } from 'vitest';
import { DamageSystem } from '../../src/game/systems/DamageSystem';

describe('DamageSystem', () => {
  let damageSystem: DamageSystem;

  beforeEach(() => {
    damageSystem = new DamageSystem();
  });

  describe('calculateDamage', () => {
    it('should calculate base damage correctly', () => {
      expect(DamageSystem.calculateDamage(20)).toBe(20);
      expect(DamageSystem.calculateDamage(50)).toBe(50);
    });

    it('should apply multiplier correctly', () => {
      expect(DamageSystem.calculateDamage(20, 1.5)).toBe(30);
      expect(DamageSystem.calculateDamage(100, 0.5)).toBe(50);
    });

    it('should handle zero damage', () => {
      expect(DamageSystem.calculateDamage(0)).toBe(0);
      expect(DamageSystem.calculateDamage(0, 2)).toBe(0);
    });
  });

  describe('wouldDie', () => {
    it('should return true when damage exceeds health', () => {
      expect(DamageSystem.wouldDie(50, 60)).toBe(true);
    });

    it('should return true when damage equals health', () => {
      expect(DamageSystem.wouldDie(50, 50)).toBe(true);
    });

    it('should return false when health remains', () => {
      expect(DamageSystem.wouldDie(100, 50)).toBe(false);
    });

    it('should return true with 1 HP and 1 damage', () => {
      expect(DamageSystem.wouldDie(1, 1)).toBe(true);
    });
  });

  describe('calculateRemainingHealth', () => {
    it('should reduce health correctly', () => {
      expect(DamageSystem.calculateRemainingHealth(100, 30)).toBe(70);
    });

    it('should clamp to zero', () => {
      expect(DamageSystem.calculateRemainingHealth(30, 50)).toBe(0);
    });

    it('should not go below zero', () => {
      expect(DamageSystem.calculateRemainingHealth(10, 100)).toBe(0);
    });

    it('should handle exact kill', () => {
      expect(DamageSystem.calculateRemainingHealth(50, 50)).toBe(0);
    });
  });

  describe('event tracking', () => {
    it('should start with no events', () => {
      expect(damageSystem.getDamageEvents()).toHaveLength(0);
      expect(damageSystem.getDeathEvents()).toHaveLength(0);
    });

    it('should clear events', () => {
      damageSystem.clearEvents();
      expect(damageSystem.getDamageEvents()).toHaveLength(0);
      expect(damageSystem.getDeathEvents()).toHaveLength(0);
    });
  });
});

