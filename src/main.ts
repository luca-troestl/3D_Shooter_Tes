import { Game } from './game';

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  
  if (!canvas) {
    console.error('Canvas element not found!');
    return;
  }
  
  // Create game instance
  const game = new Game(canvas);
  
  // Expose game for debugging in development
  if (import.meta.env.DEV) {
    (window as unknown as { game: Game }).game = game;
  }
  
  // Handle page visibility
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // Page is hidden, could pause game
    }
  });
  
  // Prevent default browser behaviors
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  
  // Handle beforeunload for cleanup
  window.addEventListener('beforeunload', () => {
    game.destroy();
  });
  
  console.log('Arena Shooter 3D initialized');
});

