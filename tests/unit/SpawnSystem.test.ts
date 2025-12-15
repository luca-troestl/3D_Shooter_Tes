import { describe, it, expect } from 'vitest';
import { SpawnSystem } from '../../src/game/systems/SpawnSystem';

describe('SpawnSystem', () => {
  describe('generateWaveConfig', () => {
    it('should generate correct config for wave 1', () => {
      const config = SpawnSystem.getWaveConfigForTesting(1);
      
      expect(config.gruntCount).toBeGreaterThanOrEqual(2);
      expect(config.shooterCount).toBeGreaterThanOrEqual(0);
      expect(config.gruntHealthMultiplier).toBe(1);
      expect(config.spawnDelay).toBeGreaterThan(0);
    });

    it('should increase enemy count with wave number', () => {
      const wave1 = SpawnSystem.getWaveConfigForTesting(1);
      const wave5 = SpawnSystem.getWaveConfigForTesting(5);
      
      const totalWave1 = wave1.gruntCount + wave1.shooterCount;
      const totalWave5 = wave5.gruntCount + wave5.shooterCount;
      
      expect(totalWave5).toBeGreaterThan(totalWave1);
    });

    it('should increase health multiplier with wave number', () => {
      const wave1 = SpawnSystem.getWaveConfigForTesting(1);
      const wave5 = SpawnSystem.getWaveConfigForTesting(5);
      
      expect(wave5.gruntHealthMultiplier).toBeGreaterThan(wave1.gruntHealthMultiplier);
    });

    it('should decrease spawn delay with wave number', () => {
      const wave1 = SpawnSystem.getWaveConfigForTesting(1);
      const wave10 = SpawnSystem.getWaveConfigForTesting(10);
      
      expect(wave10.spawnDelay).toBeLessThan(wave1.spawnDelay);
    });

    it('should have minimum spawn delay', () => {
      const wave20 = SpawnSystem.getWaveConfigForTesting(20);
      
      expect(wave20.spawnDelay).toBeGreaterThanOrEqual(0.5);
    });

    it('should have both enemy types after wave 2', () => {
      const wave3 = SpawnSystem.getWaveConfigForTesting(3);
      
      expect(wave3.gruntCount).toBeGreaterThan(0);
      expect(wave3.shooterCount).toBeGreaterThan(0);
    });
  });

  describe('wave scaling', () => {
    it('should scale grunt count correctly', () => {
      const wave1 = SpawnSystem.getWaveConfigForTesting(1);
      const wave2 = SpawnSystem.getWaveConfigForTesting(2);
      
      // Grunts should increase by about 1.5 per wave
      expect(wave2.gruntCount).toBeGreaterThanOrEqual(wave1.gruntCount);
    });

    it('should introduce shooters after wave 1', () => {
      const wave1 = SpawnSystem.getWaveConfigForTesting(1);
      const wave2 = SpawnSystem.getWaveConfigForTesting(2);
      
      // Wave 1 might have 0 or 1 shooters, wave 2 should have more
      expect(wave2.shooterCount).toBeGreaterThanOrEqual(wave1.shooterCount);
    });
  });
});

