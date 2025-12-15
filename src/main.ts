import { Game, StoryMode } from './game';
import { UIManager } from './ui';
import { AudioManager } from './engine';

type GameModeType = 'story' | 'wave' | null;

class GameManager {
  private canvas: HTMLCanvasElement;
  private ui: UIManager;
  private audioManager: AudioManager;
  
  private currentMode: GameModeType = null;
  private waveGame: Game | null = null;
  private storyGame: StoryMode | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ui = new UIManager();
    this.audioManager = new AudioManager();
    
    this.setupCallbacks();
    
    console.log('Game Manager initialized - Select a mode to play!');
  }

  private setupCallbacks(): void {
    // Story Mode selected
    this.ui.setOnPlayStory(() => this.startStoryMode());
    
    // Wave Mode selected
    this.ui.setOnPlayWave(() => this.startWaveMode());
    
    // Legacy play button (defaults to wave mode)
    this.ui.setOnPlay(() => this.startWaveMode());
  }

  private async startStoryMode(): Promise<void> {
    console.log('Starting Story Mode...');
    
    // Clean up any existing game
    this.cleanup();
    
    this.currentMode = 'story';
    
    // Hide the standard UI HUD since story mode has its own
    this.ui.showScreen('playing');
    
    // Create Story Mode game
    this.storyGame = new StoryMode(this.canvas);
    
    console.log('Story Mode started - CAVE');
  }

  private async startWaveMode(): Promise<void> {
    console.log('Starting Wave Mode...');
    
    // Clean up any existing game
    this.cleanup();
    
    this.currentMode = 'wave';
    
    // Create Wave Mode game (Arena Shooter)
    this.waveGame = new Game(this.canvas);
    
    console.log('Wave Mode started - Arena Shooter');
  }

  private cleanup(): void {
    if (this.waveGame) {
      this.waveGame.destroy();
      this.waveGame = null;
    }
    
    if (this.storyGame) {
      this.storyGame.destroy();
      this.storyGame = null;
    }
    
    this.currentMode = null;
  }

  destroy(): void {
    this.cleanup();
    this.audioManager.destroy();
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  
  if (!canvas) {
    console.error('Canvas element not found!');
    return;
  }
  
  // Create game manager
  const gameManager = new GameManager(canvas);
  
  // Expose for debugging
  if ((import.meta as any).env?.DEV) {
    (window as any).gameManager = gameManager;
  }
  
  // Prevent default browser behaviors
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  
  // Handle beforeunload for cleanup
  window.addEventListener('beforeunload', () => {
    gameManager.destroy();
  });
});
