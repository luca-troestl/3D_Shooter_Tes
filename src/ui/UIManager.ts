import * as THREE from 'three';
import { GameSettings, GameScreen } from '../types';
import { loadSettings, saveSettings, getHighscore, loadProgress } from '../utils';

export class UIManager {
  // Menu elements
  private mainMenu: HTMLElement;
  private settingsMenu: HTMLElement;
  private controlsMenu: HTMLElement;
  private creditsMenu: HTMLElement;
  private pauseMenu: HTMLElement;
  private pauseSettingsMenu: HTMLElement;
  private gameoverScreen: HTMLElement;
  private hud: HTMLElement;
  private waveAnnouncement: HTMLElement;
  private clickToStart: HTMLElement;
  private mobileWarning: HTMLElement;

  // HUD elements
  private healthFill: HTMLElement;
  private healthText: HTMLElement;
  private ammoCurrentEl: HTMLElement;
  private ammoReserveEl: HTMLElement;
  private weaponNameEl: HTMLElement;
  private scoreValueEl: HTMLElement;
  private waveValueEl: HTMLElement;
  private hitmarkerEl: HTMLElement;
  private damageIndicator: HTMLElement;
  private waveNumberEl: HTMLElement;
  private crosshair: HTMLElement;
  
  // New HUD elements
  private comboDisplay: HTMLElement;
  private comboMultiplierEl: HTMLElement;
  private comboFillEl: HTMLElement;
  private killFeed: HTMLElement;
  private hitNumbersContainer: HTMLElement;
  private slashEffect: HTMLElement;
  private dashEffect: HTMLElement;
  private speedLines: HTMLElement;
  private wallrunLeft: HTMLElement;
  private wallrunRight: HTMLElement;
  private dashIndicator: HTMLElement;
  private jumpIndicator: HTMLElement;
  private swordIndicator: HTMLElement;
  private swordReadyEl: HTMLElement;

  // Settings elements
  private sensitivitySlider: HTMLInputElement;
  private sensitivityValue: HTMLElement;
  private volumeSlider: HTMLInputElement;
  private volumeValue: HTMLElement;
  private fovSlider: HTMLInputElement;
  private fovValue: HTMLElement;
  private graphicsSelect: HTMLSelectElement;

  // Pause settings elements
  private pauseSensitivitySlider: HTMLInputElement;
  private pauseSensitivityValue: HTMLElement;
  private pauseVolumeSlider: HTMLInputElement;
  private pauseVolumeValue: HTMLElement;
  private pauseFovSlider: HTMLInputElement;
  private pauseFovValue: HTMLElement;

  // Game over elements
  private finalScoreEl: HTMLElement;
  private finalWaveEl: HTMLElement;
  private finalHighscoreEl: HTMLElement;
  private newHighscoreEl: HTMLElement;
  private menuHighscoreEl: HTMLElement;

  // State
  private currentScreen: GameScreen = 'menu';
  private settings: GameSettings;
  private killFeedEntries: HTMLElement[] = [];
  private maxKillFeedEntries: number = 5;

  // Callbacks
  private onPlay: (() => void) | null = null;
  private onPlayStory: (() => void) | null = null;
  private onPlayWave: (() => void) | null = null;
  private onResume: (() => void) | null = null;
  private onRestart: (() => void) | null = null;
  private onQuitToMenu: (() => void) | null = null;
  private onSettingsChange: ((settings: GameSettings) => void) | null = null;

  constructor() {
    // Get menu elements
    this.mainMenu = document.getElementById('main-menu')!;
    this.settingsMenu = document.getElementById('settings-menu')!;
    this.controlsMenu = document.getElementById('controls-menu')!;
    this.creditsMenu = document.getElementById('credits-menu')!;
    this.pauseMenu = document.getElementById('pause-menu')!;
    this.pauseSettingsMenu = document.getElementById('pause-settings-menu')!;
    this.gameoverScreen = document.getElementById('gameover-screen')!;
    this.hud = document.getElementById('hud')!;
    this.waveAnnouncement = document.getElementById('wave-announcement')!;
    this.clickToStart = document.getElementById('click-to-start')!;
    this.mobileWarning = document.getElementById('mobile-warning')!;

    // Get HUD elements
    this.healthFill = document.getElementById('health-fill')!;
    this.healthText = document.getElementById('health-text')!;
    this.ammoCurrentEl = document.getElementById('ammo-current')!;
    this.ammoReserveEl = document.getElementById('ammo-reserve')!;
    this.weaponNameEl = document.getElementById('weapon-name')!;
    this.scoreValueEl = document.getElementById('score-value')!;
    this.waveValueEl = document.getElementById('wave-value')!;
    this.hitmarkerEl = document.getElementById('hitmarker')!;
    this.damageIndicator = document.getElementById('damage-indicator')!;
    this.waveNumberEl = document.getElementById('wave-number')!;
    this.crosshair = document.querySelector('.crosshair')!;
    
    // Get new HUD elements
    this.comboDisplay = document.getElementById('combo-display')!;
    this.comboMultiplierEl = document.getElementById('combo-multiplier')!;
    this.comboFillEl = document.getElementById('combo-fill')!;
    this.killFeed = document.getElementById('kill-feed')!;
    this.hitNumbersContainer = document.getElementById('hit-numbers')!;
    this.slashEffect = document.getElementById('slash-effect')!;
    this.dashEffect = document.getElementById('dash-effect')!;
    this.speedLines = document.getElementById('speed-lines')!;
    this.wallrunLeft = document.getElementById('wallrun-left')!;
    this.wallrunRight = document.getElementById('wallrun-right')!;
    this.dashIndicator = document.getElementById('dash-indicator')!;
    this.jumpIndicator = document.getElementById('jump-indicator')!;
    this.swordIndicator = document.getElementById('sword-indicator')!;
    this.swordReadyEl = document.getElementById('sword-ready')!;

    // Get settings elements
    this.sensitivitySlider = document.getElementById('setting-sensitivity') as HTMLInputElement;
    this.sensitivityValue = document.getElementById('sensitivity-value')!;
    this.volumeSlider = document.getElementById('setting-volume') as HTMLInputElement;
    this.volumeValue = document.getElementById('volume-value')!;
    this.fovSlider = document.getElementById('setting-fov') as HTMLInputElement;
    this.fovValue = document.getElementById('fov-value')!;
    this.graphicsSelect = document.getElementById('setting-graphics') as HTMLSelectElement;

    // Get pause settings elements
    this.pauseSensitivitySlider = document.getElementById('pause-setting-sensitivity') as HTMLInputElement;
    this.pauseSensitivityValue = document.getElementById('pause-sensitivity-value')!;
    this.pauseVolumeSlider = document.getElementById('pause-setting-volume') as HTMLInputElement;
    this.pauseVolumeValue = document.getElementById('pause-volume-value')!;
    this.pauseFovSlider = document.getElementById('pause-setting-fov') as HTMLInputElement;
    this.pauseFovValue = document.getElementById('pause-fov-value')!;

    // Get game over elements
    this.finalScoreEl = document.getElementById('final-score')!;
    this.finalWaveEl = document.getElementById('final-wave')!;
    this.finalHighscoreEl = document.getElementById('final-highscore')!;
    this.newHighscoreEl = document.getElementById('new-highscore')!;
    this.menuHighscoreEl = document.getElementById('menu-highscore')!;

    // Load settings
    this.settings = loadSettings();

    // Initialize
    this.setupEventListeners();
    this.applySettingsToUI();
    this.checkMobile();
    this.updateMenuHighscore();
  }

  private setupEventListeners(): void {
    // Main menu buttons - Mode selection
    document.getElementById('btn-story-mode')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('playing');
      this.onPlayStory?.();
    });

    document.getElementById('btn-wave-mode')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('playing');
      this.onPlayWave?.();
    });

    // Legacy play button (fallback)
    document.getElementById('btn-play')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('playing');
      this.onPlay?.();
    });

    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('settings');
    });

    document.getElementById('btn-controls')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('controls');
    });

    document.getElementById('btn-credits')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('credits');
    });

    // Back buttons
    document.getElementById('btn-settings-back')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('menu');
    });

    document.getElementById('btn-controls-back')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('menu');
    });

    document.getElementById('btn-credits-back')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('menu');
    });

    // Pause menu buttons
    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('playing');
      this.onResume?.();
    });

    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('pause-settings');
    });

    document.getElementById('btn-quit')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('menu');
      this.onQuitToMenu?.();
    });

    document.getElementById('btn-pause-settings-back')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('paused');
    });

    // Game over buttons
    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('playing');
      this.onRestart?.();
    });

    document.getElementById('btn-gameover-menu')?.addEventListener('click', () => {
      this.playButtonSound();
      this.showScreen('menu');
      this.onQuitToMenu?.();
    });

    // Settings sliders
    this.sensitivitySlider?.addEventListener('input', () => this.onSensitivityChange());
    this.volumeSlider?.addEventListener('input', () => this.onVolumeChange());
    this.fovSlider?.addEventListener('input', () => this.onFovChange());
    this.graphicsSelect?.addEventListener('change', () => this.onGraphicsChange());

    // Pause settings sliders
    this.pauseSensitivitySlider?.addEventListener('input', () => this.onPauseSensitivityChange());
    this.pauseVolumeSlider?.addEventListener('input', () => this.onPauseVolumeChange());
    this.pauseFovSlider?.addEventListener('input', () => this.onPauseFovChange());

    // Click to start
    this.clickToStart?.addEventListener('click', () => {
      this.hideClickToStart();
    });
  }

  private playButtonSound(): void {
    window.dispatchEvent(new CustomEvent('uiButtonClick'));
  }

  private onSensitivityChange(): void {
    const value = parseFloat(this.sensitivitySlider.value);
    this.settings.sensitivity = value;
    this.sensitivityValue.textContent = value.toFixed(1);
    if (this.pauseSensitivitySlider) {
      this.pauseSensitivitySlider.value = String(value);
      this.pauseSensitivityValue.textContent = value.toFixed(1);
    }
    this.saveAndNotify();
  }

  private onVolumeChange(): void {
    const value = parseFloat(this.volumeSlider.value);
    this.settings.volume = value;
    this.volumeValue.textContent = `${Math.round(value * 100)}%`;
    if (this.pauseVolumeSlider) {
      this.pauseVolumeSlider.value = String(value);
      this.pauseVolumeValue.textContent = `${Math.round(value * 100)}%`;
    }
    this.saveAndNotify();
  }

  private onFovChange(): void {
    const value = parseInt(this.fovSlider.value);
    this.settings.fov = value;
    this.fovValue.textContent = `${value}°`;
    if (this.pauseFovSlider) {
      this.pauseFovSlider.value = String(value);
      this.pauseFovValue.textContent = `${value}°`;
    }
    this.saveAndNotify();
  }

  private onGraphicsChange(): void {
    this.settings.graphics = this.graphicsSelect.value as 'low' | 'medium' | 'high';
    this.saveAndNotify();
  }

  private onPauseSensitivityChange(): void {
    const value = parseFloat(this.pauseSensitivitySlider.value);
    this.settings.sensitivity = value;
    this.pauseSensitivityValue.textContent = value.toFixed(1);
    this.sensitivitySlider.value = String(value);
    this.sensitivityValue.textContent = value.toFixed(1);
    this.saveAndNotify();
  }

  private onPauseVolumeChange(): void {
    const value = parseFloat(this.pauseVolumeSlider.value);
    this.settings.volume = value;
    this.pauseVolumeValue.textContent = `${Math.round(value * 100)}%`;
    this.volumeSlider.value = String(value);
    this.volumeValue.textContent = `${Math.round(value * 100)}%`;
    this.saveAndNotify();
  }

  private onPauseFovChange(): void {
    const value = parseInt(this.pauseFovSlider.value);
    this.settings.fov = value;
    this.pauseFovValue.textContent = `${value}°`;
    this.fovSlider.value = String(value);
    this.fovValue.textContent = `${value}°`;
    this.saveAndNotify();
  }

  private saveAndNotify(): void {
    saveSettings(this.settings);
    this.onSettingsChange?.(this.settings);
  }

  private applySettingsToUI(): void {
    if (this.sensitivitySlider) {
      this.sensitivitySlider.value = String(this.settings.sensitivity);
      this.sensitivityValue.textContent = this.settings.sensitivity.toFixed(1);
    }
    if (this.volumeSlider) {
      this.volumeSlider.value = String(this.settings.volume);
      this.volumeValue.textContent = `${Math.round(this.settings.volume * 100)}%`;
    }
    if (this.fovSlider) {
      this.fovSlider.value = String(this.settings.fov);
      this.fovValue.textContent = `${this.settings.fov}°`;
    }
    if (this.graphicsSelect) {
      this.graphicsSelect.value = this.settings.graphics;
    }

    // Pause settings
    if (this.pauseSensitivitySlider) {
      this.pauseSensitivitySlider.value = String(this.settings.sensitivity);
      this.pauseSensitivityValue.textContent = this.settings.sensitivity.toFixed(1);
    }
    if (this.pauseVolumeSlider) {
      this.pauseVolumeSlider.value = String(this.settings.volume);
      this.pauseVolumeValue.textContent = `${Math.round(this.settings.volume * 100)}%`;
    }
    if (this.pauseFovSlider) {
      this.pauseFovSlider.value = String(this.settings.fov);
      this.pauseFovValue.textContent = `${this.settings.fov}°`;
    }
  }

  private checkMobile(): void {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile && this.mobileWarning) {
      this.mobileWarning.classList.remove('hidden');
    }
  }

  showScreen(screen: GameScreen): void {
    this.currentScreen = screen;

    // Hide all screens
    this.mainMenu?.classList.add('hidden');
    this.settingsMenu?.classList.add('hidden');
    this.controlsMenu?.classList.add('hidden');
    this.creditsMenu?.classList.add('hidden');
    this.pauseMenu?.classList.add('hidden');
    this.pauseSettingsMenu?.classList.add('hidden');
    this.gameoverScreen?.classList.add('hidden');
    this.hud?.classList.add('hidden');

    // Show appropriate screen
    switch (screen) {
      case 'menu':
        this.mainMenu?.classList.remove('hidden');
        this.updateMenuHighscore();
        break;
      case 'settings':
        this.settingsMenu?.classList.remove('hidden');
        break;
      case 'controls':
        this.controlsMenu?.classList.remove('hidden');
        break;
      case 'credits':
        this.creditsMenu?.classList.remove('hidden');
        break;
      case 'playing':
        this.hud?.classList.remove('hidden');
        break;
      case 'paused':
        this.hud?.classList.remove('hidden');
        this.pauseMenu?.classList.remove('hidden');
        break;
      case 'pause-settings':
        this.hud?.classList.remove('hidden');
        this.pauseSettingsMenu?.classList.remove('hidden');
        break;
      case 'gameover':
        this.gameoverScreen?.classList.remove('hidden');
        break;
    }
  }

  getCurrentScreen(): GameScreen {
    return this.currentScreen;
  }

  // ===== HUD Updates =====
  
  updateHealth(current: number, max: number): void {
    if (!this.healthFill || !this.healthText) return;
    
    const percentage = (current / max) * 100;
    this.healthFill.style.width = `${percentage}%`;
    this.healthText.textContent = String(Math.ceil(current));

    if (percentage <= 25) {
      this.healthFill.classList.add('low');
    } else {
      this.healthFill.classList.remove('low');
    }
  }

  updateAmmo(current: number, reserve: number): void {
    if (!this.ammoCurrentEl || !this.ammoReserveEl) return;
    
    this.ammoCurrentEl.textContent = String(current);
    this.ammoReserveEl.textContent = String(reserve);

    if (current === 0) {
      this.ammoCurrentEl.classList.add('reloading');
    } else {
      this.ammoCurrentEl.classList.remove('reloading');
    }
  }

  updateWeapon(name: string): void {
    if (this.weaponNameEl) {
      this.weaponNameEl.textContent = name.toUpperCase();
    }
  }

  updateScore(score: number): void {
    if (this.scoreValueEl) {
      this.scoreValueEl.textContent = String(score);
      // Pop animation
      this.scoreValueEl.style.transform = 'scale(1.2)';
      setTimeout(() => {
        this.scoreValueEl.style.transform = 'scale(1)';
      }, 100);
    }
  }

  updateWave(wave: number): void {
    if (this.waveValueEl) {
      this.waveValueEl.textContent = String(wave);
    }
  }

  // ===== Combo System =====
  
  updateCombo(multiplier: number): void {
    if (!this.comboDisplay || !this.comboMultiplierEl) return;
    
    if (multiplier > 1) {
      this.comboDisplay.classList.add('visible');
      this.comboMultiplierEl.textContent = `x${multiplier.toFixed(1)}`;
      
      // Pop animation
      this.comboMultiplierEl.style.animation = 'none';
      this.comboMultiplierEl.offsetHeight; // Trigger reflow
      this.comboMultiplierEl.style.animation = 'comboPop 0.2s ease-out';
    } else {
      this.comboDisplay.classList.remove('visible');
    }
  }

  updateComboBar(progress: number): void {
    if (this.comboFillEl) {
      this.comboFillEl.style.width = `${progress * 100}%`;
    }
  }

  // ===== Hit Numbers =====
  
  showHitNumber(worldPosition: THREE.Vector3, damage: number, isCritical: boolean): void {
    if (!this.hitNumbersContainer) return;
    
    const hitNumber = document.createElement('div');
    hitNumber.className = 'hit-number' + (isCritical ? ' crit' : '');
    hitNumber.textContent = String(Math.floor(damage)) + (isCritical ? '!' : '');
    
    // Random offset for visual variety
    const offsetX = (Math.random() - 0.5) * 100;
    const offsetY = (Math.random() - 0.5) * 50;
    
    // Position near center of screen (world to screen conversion would be better)
    hitNumber.style.left = `calc(50% + ${offsetX}px)`;
    hitNumber.style.top = `calc(40% + ${offsetY}px)`;
    
    this.hitNumbersContainer.appendChild(hitNumber);
    
    // Remove after animation
    setTimeout(() => {
      hitNumber.remove();
    }, 800);
  }

  // ===== Kill Feed =====
  
  addKillFeedEntry(text: string): void {
    if (!this.killFeed) return;
    
    const entry = document.createElement('div');
    entry.className = 'kill-entry';
    entry.textContent = text;
    
    this.killFeed.appendChild(entry);
    this.killFeedEntries.push(entry);
    
    // Remove old entries
    while (this.killFeedEntries.length > this.maxKillFeedEntries) {
      const oldEntry = this.killFeedEntries.shift();
      oldEntry?.remove();
    }
    
    // Auto-remove after time
    setTimeout(() => {
      entry.style.opacity = '0';
      setTimeout(() => {
        entry.remove();
        const index = this.killFeedEntries.indexOf(entry);
        if (index > -1) {
          this.killFeedEntries.splice(index, 1);
        }
      }, 300);
    }, 3000);
  }

  // ===== Visual Effects =====
  
  showHitmarker(): void {
    if (!this.hitmarkerEl) return;
    
    this.hitmarkerEl.classList.remove('hidden');
    this.crosshair?.classList.add('hit');
    
    setTimeout(() => {
      this.hitmarkerEl.classList.add('hidden');
      this.crosshair?.classList.remove('hit');
    }, 150);
  }

  expandCrosshair(): void {
    if (this.crosshair) {
      this.crosshair.classList.add('expanded');
      setTimeout(() => {
        this.crosshair?.classList.remove('expanded');
      }, 100);
    }
  }

  showDamageIndicator(): void {
    if (this.damageIndicator) {
      this.damageIndicator.classList.add('active');
      setTimeout(() => {
        this.damageIndicator?.classList.remove('active');
      }, 200);
    }
  }

  showSlashEffect(): void {
    if (this.slashEffect) {
      this.slashEffect.classList.add('active');
      setTimeout(() => {
        this.slashEffect?.classList.remove('active');
      }, 250);
    }
  }

  showDashEffect(): void {
    if (this.dashEffect) {
      this.dashEffect.classList.add('active');
      setTimeout(() => {
        this.dashEffect?.classList.remove('active');
      }, 200);
    }
  }

  showSpeedLines(): void {
    if (this.speedLines) {
      this.speedLines.classList.add('active');
    }
  }

  hideSpeedLines(): void {
    if (this.speedLines) {
      this.speedLines.classList.remove('active');
    }
  }

  showWallrunIndicator(side: 'left' | 'right'): void {
    if (side === 'left' && this.wallrunLeft) {
      this.wallrunLeft.classList.add('active');
    } else if (side === 'right' && this.wallrunRight) {
      this.wallrunRight.classList.add('active');
    }
  }

  hideWallrunIndicator(): void {
    this.wallrunLeft?.classList.remove('active');
    this.wallrunRight?.classList.remove('active');
  }

  // ===== Ability Indicators =====
  
  updateDashIndicator(ready: boolean): void {
    if (this.dashIndicator) {
      if (ready) {
        this.dashIndicator.classList.add('ready');
        this.dashIndicator.classList.remove('cooldown');
      } else {
        this.dashIndicator.classList.remove('ready');
        this.dashIndicator.classList.add('cooldown');
      }
    }
  }

  updateJumpIndicator(hasJumps: boolean): void {
    if (this.jumpIndicator) {
      if (hasJumps) {
        this.jumpIndicator.classList.add('ready');
        this.jumpIndicator.classList.remove('cooldown');
      } else {
        this.jumpIndicator.classList.remove('ready');
        this.jumpIndicator.classList.add('cooldown');
      }
    }
  }

  updateSwordIndicator(ready: boolean): void {
    if (this.swordIndicator) {
      if (ready) {
        this.swordIndicator.classList.add('ready');
        this.swordIndicator.classList.remove('cooldown');
      } else {
        this.swordIndicator.classList.remove('ready');
        this.swordIndicator.classList.add('cooldown');
      }
    }
    
    // Show/hide sword ready text
    if (this.swordReadyEl) {
      if (ready) {
        this.swordReadyEl.classList.add('visible');
      } else {
        this.swordReadyEl.classList.remove('visible');
      }
    }
  }

  // ===== Wave & Game State =====
  
  showWaveAnnouncement(wave: number): void {
    if (this.waveNumberEl) {
      this.waveNumberEl.textContent = String(wave);
    }
    if (this.waveAnnouncement) {
      this.waveAnnouncement.classList.remove('hidden');
      
      setTimeout(() => {
        this.waveAnnouncement?.classList.add('hidden');
      }, 2000);
    }
  }

  showClickToStart(): void {
    this.clickToStart?.classList.remove('hidden');
  }

  hideClickToStart(): void {
    this.clickToStart?.classList.add('hidden');
  }

  isClickToStartVisible(): boolean {
    return this.clickToStart ? !this.clickToStart.classList.contains('hidden') : false;
  }

  showGameOver(score: number, wave: number, isNewHighscore: boolean): void {
    if (this.finalScoreEl) this.finalScoreEl.textContent = String(score);
    if (this.finalWaveEl) this.finalWaveEl.textContent = String(wave);
    if (this.finalHighscoreEl) this.finalHighscoreEl.textContent = String(getHighscore());
    
    if (this.newHighscoreEl) {
      if (isNewHighscore) {
        this.newHighscoreEl.classList.remove('hidden');
      } else {
        this.newHighscoreEl.classList.add('hidden');
      }
    }
    
    this.showScreen('gameover');
  }

  updateMenuHighscore(): void {
    if (this.menuHighscoreEl) {
      this.menuHighscoreEl.textContent = String(getHighscore());
    }
  }

  // ===== Screen Shake =====
  
  addScreenShake(): void {
    const container = document.getElementById('game-container');
    if (container) {
      container.classList.add('screen-shake');
      setTimeout(() => {
        container.classList.remove('screen-shake');
      }, 100);
    }
  }

  // ===== Callbacks =====
  
  setOnPlay(callback: () => void): void {
    this.onPlay = callback;
  }

  setOnPlayStory(callback: () => void): void {
    this.onPlayStory = callback;
  }

  setOnPlayWave(callback: () => void): void {
    this.onPlayWave = callback;
  }

  setOnResume(callback: () => void): void {
    this.onResume = callback;
  }

  setOnRestart(callback: () => void): void {
    this.onRestart = callback;
  }

  setOnQuitToMenu(callback: () => void): void {
    this.onQuitToMenu = callback;
  }

  setOnSettingsChange(callback: (settings: GameSettings) => void): void {
    this.onSettingsChange = callback;
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }
}
