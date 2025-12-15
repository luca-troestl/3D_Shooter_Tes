import { GameSettings } from '../../types';
import { loadSettings, saveSettings } from '../../utils';

/**
 * Story Mode UI - Minimal, atmospheric
 * Focus on immersion, not information overload
 */

export class StoryUI {
  private container: HTMLElement;
  private fadeOverlay: HTMLElement;
  private messageElement: HTMLElement;
  private pickupPrompt: HTMLElement;
  
  // HUD elements
  private healthBar: HTMLElement;
  private healthText: HTMLElement;
  private ammoDisplay: HTMLElement;
  private crosshair: HTMLElement;
  private hitmarker: HTMLElement;
  private damageIndicator: HTMLElement;
  
  // Screens
  private menuScreen: HTMLElement;
  private pauseScreen: HTMLElement;
  private gameOverScreen: HTMLElement;
  private clickToStart: HTMLElement;
  
  private settings: GameSettings;
  
  // Callbacks
  private onPlay: (() => void) | null = null;
  private onResume: (() => void) | null = null;
  private onRestart: (() => void) | null = null;
  private onQuitToMenu: (() => void) | null = null;
  private onSettingsChange: ((settings: GameSettings) => void) | null = null;

  constructor() {
    this.settings = loadSettings();
    
    // Create or get container
    this.container = document.getElementById('ui-container') || this.createContainer();
    
    // Create UI elements
    this.fadeOverlay = this.createFadeOverlay();
    this.messageElement = this.createMessageElement();
    this.pickupPrompt = this.createPickupPrompt();
    
    // Create HUD
    this.healthBar = this.createHealthBar();
    this.healthText = this.createHealthText();
    this.ammoDisplay = this.createAmmoDisplay();
    this.crosshair = this.createCrosshair();
    this.hitmarker = this.createHitmarker();
    this.damageIndicator = this.createDamageIndicator();
    
    // Create screens
    this.menuScreen = this.createMenuScreen();
    this.pauseScreen = this.createPauseScreen();
    this.gameOverScreen = this.createGameOverScreen();
    this.clickToStart = this.createClickToStart();
    
    // Hide all screens by default - game starts directly
    this.menuScreen.style.opacity = '0';
    this.menuScreen.style.pointerEvents = 'none';
  }

  private createContainer(): HTMLElement {
    const container = document.createElement('div');
    container.id = 'story-ui-container';
    container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 100;
      font-family: 'Courier New', monospace;
    `;
    document.body.appendChild(container);
    return container;
  }

  private createFadeOverlay(): HTMLElement {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: black;
      opacity: 0;
      transition: opacity 0.5s ease;
      pointer-events: none;
      z-index: 200;
    `;
    this.container.appendChild(overlay);
    return overlay;
  }

  private createMessageElement(): HTMLElement {
    const message = document.createElement('div');
    message.style.cssText = `
      position: fixed;
      bottom: 25%;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(255, 255, 255, 0.8);
      font-size: 18px;
      text-align: center;
      text-shadow: 0 0 10px rgba(0, 0, 0, 0.8);
      opacity: 0;
      transition: opacity 0.5s ease;
      pointer-events: none;
      max-width: 600px;
      line-height: 1.6;
    `;
    this.container.appendChild(message);
    return message;
  }

  private createPickupPrompt(): HTMLElement {
    const prompt = document.createElement('div');
    prompt.style.cssText = `
      position: fixed;
      bottom: 35%;
      left: 50%;
      transform: translateX(-50%);
      color: #ffcc00;
      font-size: 16px;
      text-align: center;
      background: rgba(0, 0, 0, 0.6);
      padding: 10px 20px;
      border-radius: 5px;
      border: 1px solid rgba(255, 204, 0, 0.3);
      opacity: 0;
      transition: opacity 0.3s ease;
      pointer-events: none;
    `;
    this.container.appendChild(prompt);
    return prompt;
  }

  private createHealthBar(): HTMLElement {
    const container = document.createElement('div');
    container.style.cssText = `
      position: fixed;
      bottom: 30px;
      left: 30px;
      width: 200px;
      height: 8px;
      background: rgba(0, 0, 0, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.2);
      opacity: 0;
      transition: opacity 0.3s ease;
    `;
    
    const fill = document.createElement('div');
    fill.id = 'story-health-fill';
    fill.style.cssText = `
      width: 100%;
      height: 100%;
      background: linear-gradient(90deg, #ff3333, #ff6666);
      transition: width 0.3s ease;
    `;
    container.appendChild(fill);
    
    this.container.appendChild(container);
    return container;
  }

  private createHealthText(): HTMLElement {
    const text = document.createElement('div');
    text.style.cssText = `
      position: fixed;
      bottom: 45px;
      left: 30px;
      color: rgba(255, 255, 255, 0.7);
      font-size: 12px;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;
    text.textContent = 'HEALTH';
    this.container.appendChild(text);
    return text;
  }

  private createAmmoDisplay(): HTMLElement {
    const display = document.createElement('div');
    display.style.cssText = `
      position: fixed;
      bottom: 30px;
      right: 30px;
      color: rgba(255, 255, 255, 0.8);
      font-size: 24px;
      text-align: right;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;
    display.innerHTML = '<span id="story-ammo-current">12</span> / <span id="story-ammo-reserve">36</span>';
    this.container.appendChild(display);
    return display;
  }

  private createCrosshair(): HTMLElement {
    const crosshair = document.createElement('div');
    crosshair.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 4px;
      height: 4px;
      background: rgba(255, 255, 255, 0.6);
      border-radius: 50%;
      pointer-events: none;
    `;
    this.container.appendChild(crosshair);
    return crosshair;
  }

  private createHitmarker(): HTMLElement {
    const hitmarker = document.createElement('div');
    hitmarker.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 20px;
      height: 20px;
      opacity: 0;
      pointer-events: none;
    `;
    hitmarker.innerHTML = `
      <svg viewBox="0 0 20 20">
        <line x1="4" y1="4" x2="8" y2="8" stroke="#ff0000" stroke-width="2"/>
        <line x1="16" y1="4" x2="12" y2="8" stroke="#ff0000" stroke-width="2"/>
        <line x1="4" y1="16" x2="8" y2="12" stroke="#ff0000" stroke-width="2"/>
        <line x1="16" y1="16" x2="12" y2="12" stroke="#ff0000" stroke-width="2"/>
      </svg>
    `;
    this.container.appendChild(hitmarker);
    return hitmarker;
  }

  private createDamageIndicator(): HTMLElement {
    const indicator = document.createElement('div');
    indicator.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      background: radial-gradient(circle, transparent 50%, rgba(255, 0, 0, 0.3) 100%);
      opacity: 0;
      transition: opacity 0.1s ease;
    `;
    this.container.appendChild(indicator);
    return indicator;
  }

  private createMenuScreen(): HTMLElement {
    const screen = document.createElement('div');
    screen.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(180deg, #0a0a0a 0%, #1a1a2e 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      opacity: 0;
      transition: opacity 0.3s ease;
      z-index: 150;
    `;
    
    screen.innerHTML = `
      <h1 style="
        color: #ff4444;
        font-size: 72px;
        margin-bottom: 10px;
        text-shadow: 0 0 30px rgba(255, 68, 68, 0.5);
        letter-spacing: 8px;
      ">CAVE</h1>
      <p style="
        color: rgba(255, 255, 255, 0.5);
        font-size: 16px;
        margin-bottom: 60px;
        letter-spacing: 4px;
      ">A STORY OF SURVIVAL</p>
      <button id="story-play-btn" style="
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.3);
        color: white;
        padding: 15px 60px;
        font-size: 18px;
        cursor: pointer;
        letter-spacing: 4px;
        transition: all 0.3s ease;
        font-family: inherit;
      ">BEGIN</button>
    `;
    
    const playBtn = screen.querySelector('#story-play-btn') as HTMLButtonElement;
    playBtn.addEventListener('mouseenter', () => {
      playBtn.style.background = 'rgba(255, 68, 68, 0.2)';
      playBtn.style.borderColor = '#ff4444';
    });
    playBtn.addEventListener('mouseleave', () => {
      playBtn.style.background = 'transparent';
      playBtn.style.borderColor = 'rgba(255, 255, 255, 0.3)';
    });
    playBtn.addEventListener('click', () => this.onPlay?.());
    
    this.container.appendChild(screen);
    return screen;
  }

  private createPauseScreen(): HTMLElement {
    const screen = document.createElement('div');
    screen.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      opacity: 0;
      transition: opacity 0.3s ease;
      z-index: 150;
    `;
    
    screen.innerHTML = `
      <h2 style="color: white; font-size: 36px; margin-bottom: 40px; letter-spacing: 4px;">PAUSED</h2>
      <button id="story-resume-btn" class="story-menu-btn">RESUME</button>
      <button id="story-restart-btn" class="story-menu-btn">RESTART</button>
      <button id="story-quit-btn" class="story-menu-btn">QUIT</button>
    `;
    
    // Add button styles
    const style = document.createElement('style');
    style.textContent = `
      .story-menu-btn {
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.3);
        color: white;
        padding: 12px 40px;
        font-size: 14px;
        cursor: pointer;
        letter-spacing: 2px;
        transition: all 0.3s ease;
        font-family: 'Courier New', monospace;
        margin: 5px 0;
        min-width: 200px;
      }
      .story-menu-btn:hover {
        background: rgba(255, 68, 68, 0.2);
        border-color: #ff4444;
      }
    `;
    document.head.appendChild(style);
    
    screen.querySelector('#story-resume-btn')?.addEventListener('click', () => this.onResume?.());
    screen.querySelector('#story-restart-btn')?.addEventListener('click', () => this.onRestart?.());
    screen.querySelector('#story-quit-btn')?.addEventListener('click', () => this.onQuitToMenu?.());
    
    this.container.appendChild(screen);
    return screen;
  }

  private createGameOverScreen(): HTMLElement {
    const screen = document.createElement('div');
    screen.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.9);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      opacity: 0;
      transition: opacity 0.3s ease;
      z-index: 150;
    `;
    
    screen.innerHTML = `
      <h2 style="color: #ff3333; font-size: 48px; margin-bottom: 20px; letter-spacing: 6px;">YOU DIED</h2>
      <p id="story-kills-text" style="color: rgba(255, 255, 255, 0.6); font-size: 16px; margin-bottom: 40px;">Enemies killed: 0</p>
      <button id="story-retry-btn" class="story-menu-btn">TRY AGAIN</button>
      <button id="story-menu-btn" class="story-menu-btn">MAIN MENU</button>
    `;
    
    screen.querySelector('#story-retry-btn')?.addEventListener('click', () => this.onRestart?.());
    screen.querySelector('#story-menu-btn')?.addEventListener('click', () => this.onQuitToMenu?.());
    
    this.container.appendChild(screen);
    return screen;
  }

  private createClickToStart(): HTMLElement {
    const element = document.createElement('div');
    element.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      color: rgba(255, 255, 255, 0.6);
      font-size: 18px;
      text-align: center;
      pointer-events: auto;
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.3s ease;
      z-index: 160;
    `;
    element.textContent = 'Click to begin...';
    this.container.appendChild(element);
    return element;
  }

  // Public methods
  showScreen(screen: 'menu' | 'playing' | 'paused' | 'gameOver'): void {
    this.menuScreen.style.opacity = screen === 'menu' ? '1' : '0';
    this.menuScreen.style.pointerEvents = screen === 'menu' ? 'auto' : 'none';
    
    this.pauseScreen.style.opacity = screen === 'paused' ? '1' : '0';
    this.pauseScreen.style.pointerEvents = screen === 'paused' ? 'auto' : 'none';
    
    this.gameOverScreen.style.opacity = screen === 'gameOver' ? '1' : '0';
    this.gameOverScreen.style.pointerEvents = screen === 'gameOver' ? 'auto' : 'none';
    
    // Hide fade overlay on menu screen
    if (screen === 'menu') {
      this.fadeOverlay.style.opacity = '0';
    }
  }

  showClickToStart(): void {
    this.clickToStart.style.opacity = '1';
  }

  hideClickToStart(): void {
    this.clickToStart.style.opacity = '0';
  }

  isClickToStartVisible(): boolean {
    return this.clickToStart.style.opacity === '1';
  }

  startIntro(): void {
    this.fadeOverlay.style.opacity = '1';
  }

  setFadeOpacity(opacity: number): void {
    this.fadeOverlay.style.opacity = String(Math.max(0, Math.min(1, opacity)));
  }

  showMessage(text: string, duration: number): void {
    this.messageElement.textContent = text;
    this.messageElement.style.opacity = '1';
    
    setTimeout(() => {
      this.messageElement.style.opacity = '0';
    }, duration * 1000);
  }

  hideMessage(): void {
    this.messageElement.style.opacity = '0';
  }

  showPickupPrompt(text: string): void {
    this.pickupPrompt.textContent = text;
    this.pickupPrompt.style.opacity = '1';
  }

  hidePickupPrompt(): void {
    this.pickupPrompt.style.opacity = '0';
  }

  hideHUD(): void {
    this.healthBar.style.opacity = '0';
    this.healthText.style.opacity = '0';
    this.ammoDisplay.style.opacity = '0';
  }

  showMinimalHUD(): void {
    this.healthBar.style.opacity = '1';
    this.healthText.style.opacity = '1';
  }

  showFullHUD(): void {
    this.healthBar.style.opacity = '1';
    this.healthText.style.opacity = '1';
    this.ammoDisplay.style.opacity = '1';
  }

  showAmmo(visible: boolean): void {
    this.ammoDisplay.style.opacity = visible ? '1' : '0';
  }

  updateHealth(current: number, max: number): void {
    const percent = (current / max) * 100;
    const fill = document.getElementById('story-health-fill');
    if (fill) {
      fill.style.width = `${percent}%`;
    }
  }

  updateAmmo(current: number, reserve: number): void {
    const currentEl = document.getElementById('story-ammo-current');
    const reserveEl = document.getElementById('story-ammo-reserve');
    if (currentEl) currentEl.textContent = String(current);
    if (reserveEl) reserveEl.textContent = String(reserve);
  }

  showHitmarker(): void {
    this.hitmarker.style.opacity = '1';
    setTimeout(() => {
      this.hitmarker.style.opacity = '0';
    }, 100);
  }

  showDamageIndicator(): void {
    this.damageIndicator.style.opacity = '1';
    setTimeout(() => {
      this.damageIndicator.style.opacity = '0';
    }, 200);
  }

  showGameOver(enemiesKilled: number): void {
    const killsText = document.getElementById('story-kills-text');
    if (killsText) {
      killsText.textContent = `Enemies killed: ${enemiesKilled}`;
    }
    this.showScreen('gameOver');
  }

  getSettings(): GameSettings {
    return this.settings;
  }

  // Callbacks
  setOnPlay(callback: () => void): void {
    this.onPlay = callback;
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
}

