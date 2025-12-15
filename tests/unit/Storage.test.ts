import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  saveSettings, 
  loadSettings, 
  saveProgress, 
  loadProgress, 
  updateHighscore, 
  getHighscore,
  defaultSettings,
  defaultProgress
} from '../../src/utils/Storage';

describe('Storage', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
  });

  describe('Settings', () => {
    it('should return default settings when nothing stored', () => {
      const settings = loadSettings();
      expect(settings).toEqual(defaultSettings);
    });

    it('should save and load settings correctly', () => {
      const customSettings = {
        ...defaultSettings,
        sensitivity: 2.5,
        volume: 0.5,
        fov: 90,
        graphics: 'high' as const,
        muted: true
      };

      saveSettings(customSettings);
      const loaded = loadSettings();

      expect(loaded.sensitivity).toBe(2.5);
      expect(loaded.volume).toBe(0.5);
      expect(loaded.fov).toBe(90);
      expect(loaded.graphics).toBe('high');
      expect(loaded.muted).toBe(true);
    });

    it('should merge partial settings with defaults', () => {
      // Save partial settings
      localStorage.setItem('arena_shooter_settings', JSON.stringify({ sensitivity: 1.5 }));
      
      const loaded = loadSettings();
      
      expect(loaded.sensitivity).toBe(1.5);
      expect(loaded.volume).toBe(defaultSettings.volume);
      expect(loaded.fov).toBe(defaultSettings.fov);
    });

    it('should handle corrupted settings gracefully', () => {
      localStorage.setItem('arena_shooter_settings', 'not-valid-json');
      
      const loaded = loadSettings();
      
      expect(loaded).toEqual(defaultSettings);
    });
  });

  describe('Progress', () => {
    it('should return default progress when nothing stored', () => {
      const progress = loadProgress();
      expect(progress).toEqual(defaultProgress);
    });

    it('should save and load progress correctly', () => {
      const customProgress = {
        highscore: 5000
      };

      saveProgress(customProgress);
      const loaded = loadProgress();

      expect(loaded.highscore).toBe(5000);
    });

    it('should handle corrupted progress gracefully', () => {
      localStorage.setItem('arena_shooter_progress', 'not-valid-json');
      
      const loaded = loadProgress();
      
      expect(loaded).toEqual(defaultProgress);
    });
  });

  describe('Highscore', () => {
    it('should return 0 for initial highscore', () => {
      expect(getHighscore()).toBe(0);
    });

    it('should update highscore when new score is higher', () => {
      const result = updateHighscore(1000);
      
      expect(result).toBe(true);
      expect(getHighscore()).toBe(1000);
    });

    it('should not update highscore when new score is lower', () => {
      updateHighscore(1000);
      const result = updateHighscore(500);
      
      expect(result).toBe(false);
      expect(getHighscore()).toBe(1000);
    });

    it('should not update highscore when new score is equal', () => {
      updateHighscore(1000);
      const result = updateHighscore(1000);
      
      expect(result).toBe(false);
      expect(getHighscore()).toBe(1000);
    });

    it('should update highscore multiple times', () => {
      updateHighscore(100);
      expect(getHighscore()).toBe(100);
      
      updateHighscore(500);
      expect(getHighscore()).toBe(500);
      
      updateHighscore(300);
      expect(getHighscore()).toBe(500);
      
      updateHighscore(1000);
      expect(getHighscore()).toBe(1000);
    });
  });

  describe('Storage errors', () => {
    it('should handle localStorage errors gracefully on save', () => {
      // Mock localStorage to throw
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        throw new Error('Storage full');
      });
      
      // Should not throw
      expect(() => saveSettings(defaultSettings)).not.toThrow();
      expect(() => saveProgress(defaultProgress)).not.toThrow();
      
      localStorage.setItem = originalSetItem;
    });

    it('should handle localStorage errors gracefully on load', () => {
      // Mock localStorage to throw
      const originalGetItem = localStorage.getItem;
      localStorage.getItem = vi.fn(() => {
        throw new Error('Storage error');
      });
      
      // Should return defaults
      expect(loadSettings()).toEqual(defaultSettings);
      expect(loadProgress()).toEqual(defaultProgress);
      
      localStorage.getItem = originalGetItem;
    });
  });
});

