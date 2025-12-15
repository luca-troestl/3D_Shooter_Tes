import { GameSettings, GameProgress } from '../types';

const SETTINGS_KEY = 'arena_shooter_settings';
const PROGRESS_KEY = 'arena_shooter_progress';

export const defaultSettings: GameSettings = {
  sensitivity: 1.0,
  volume: 0.7,
  fov: 75,
  graphics: 'medium',
  muted: false
};

export const defaultProgress: GameProgress = {
  highscore: 0
};

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn('Failed to save settings:', e);
  }
}

export function loadSettings(): GameSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...defaultSettings, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load settings:', e);
  }
  return { ...defaultSettings };
}

export function saveProgress(progress: GameProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch (e) {
    console.warn('Failed to save progress:', e);
  }
}

export function loadProgress(): GameProgress {
  try {
    const stored = localStorage.getItem(PROGRESS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...defaultProgress, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load progress:', e);
  }
  return { ...defaultProgress };
}

export function updateHighscore(score: number): boolean {
  const progress = loadProgress();
  if (score > progress.highscore) {
    progress.highscore = score;
    saveProgress(progress);
    return true;
  }
  return false;
}

export function getHighscore(): number {
  return loadProgress().highscore;
}

