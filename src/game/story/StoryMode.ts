import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { TimeManager, InputManager, AudioManager, RenderEngine } from '../../engine';
import { CaveEnvironment } from './CaveEnvironment';
import { CaveCreature } from './CaveCreature';
import { StoryPlayer } from './StoryPlayer';
import { StoryUI } from './StoryUI';
import { GameSettings } from '../../types';

/**
 * STORY MODE - Atmospheric, story-driven gameplay
 * 
 * Player wakes up in a dark cave with only a sword.
 * Must fight through cave creatures to discover a pistol.
 * Focus on atmosphere, discovery, and combat.
 * 
 * NO WALLRUNNING - Completely removed
 */

type StoryPhase = 
  | 'intro'           // Fade in, waking up
  | 'tutorial'        // Learning to move and look
  | 'first_combat'    // First enemy encounter
  | 'exploration'     // Finding the camp
  | 'pistol_found'    // Discovering the pistol
  | 'combat_mixed';   // Fighting with sword and pistol

interface StoryState {
  phase: StoryPhase;
  tutorialStep: number;
  enemiesKilled: number;
  hasPistol: boolean;
  introProgress: number;
  messageTimer: number;
  currentMessage: string;
}

export class StoryMode {
  // Engine
  private renderEngine: RenderEngine;
  private timeManager: TimeManager;
  private inputManager: InputManager;
  private audioManager: AudioManager;
  
  // Physics
  private world: CANNON.World;
  
  // Game objects
  private cave: CaveEnvironment | null = null;
  private player: StoryPlayer | null = null;
  private creatures: CaveCreature[] = [];
  
  // UI
  private ui: StoryUI;
  private settings: GameSettings;
  
  // State
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private storyState: StoryState;
  
  // Audio
  private lastFootstepTime: number = 0;
  private ambientPlaying: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    // Hide main game UI elements
    this.hideMainUI();
    
    // Initialize engine
    this.renderEngine = new RenderEngine(canvas);
    this.timeManager = new TimeManager();
    this.inputManager = new InputManager(canvas);
    this.audioManager = new AudioManager();
    
    // Initialize physics
    this.world = new CANNON.World();
    this.world.gravity.set(0, -20, 0);
    this.world.broadphase = new CANNON.NaiveBroadphase();
    (this.world.solver as CANNON.GSSolver).iterations = 10;
    
    // Initialize UI
    this.ui = new StoryUI();
    this.settings = this.ui.getSettings();
    
    // Initialize story state
    this.storyState = {
      phase: 'intro',
      tutorialStep: 0,
      enemiesKilled: 0,
      hasPistol: false,
      introProgress: 0,
      messageTimer: 0,
      currentMessage: ''
    };
    
    // Apply settings
    this.applySettings(this.settings);
    
    // Setup callbacks
    this.setupCallbacks();
    
    // Add story mode specific sounds
    this.setupStorySounds();
    
    // Start story automatically
    this.startStory();
    
    // Start loop
    this.gameLoop();
  }

  private hideMainUI(): void {
    // Hide the main game HUD
    const hud = document.getElementById('hud');
    if (hud) hud.classList.add('hidden');
    
    // Hide main menu
    const mainMenu = document.getElementById('main-menu');
    if (mainMenu) mainMenu.classList.add('hidden');
    
    // Hide wave announcement
    const waveAnnouncement = document.getElementById('wave-announcement');
    if (waveAnnouncement) waveAnnouncement.classList.add('hidden');
  }

  private showMainUI(): void {
    // Show main menu when returning
    const mainMenu = document.getElementById('main-menu');
    if (mainMenu) mainMenu.classList.remove('hidden');
  }

  private setupCallbacks(): void {
    this.ui.setOnPlay(() => this.startStory());
    this.ui.setOnResume(() => this.resumeGame());
    this.ui.setOnRestart(() => this.restartStory());
    this.ui.setOnQuitToMenu(() => this.quitToMenu());
    this.ui.setOnSettingsChange((settings) => this.applySettings(settings));
    
    this.inputManager.setPointerLockCallback((locked) => {
      if (!locked && this.isRunning && !this.isPaused) {
        this.pauseGame();
      }
    });
  }

  private setupStorySounds(): void {
    // Cave ambience sounds will be played through AudioManager
    // Additional atmospheric sounds
  }

  private applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.renderEngine.applyGraphicsSettings(settings);
    this.inputManager.setSensitivity(settings.sensitivity);
    this.audioManager.setVolume(settings.volume);
    this.audioManager.setMuted(settings.muted);
    
    if (this.player) {
      this.player.setSensitivity(settings.sensitivity);
    }
  }

  private async startStory(): Promise<void> {
    await this.audioManager.ensureContext();
    
    this.ui.showClickToStart();
    
    const startHandler = async () => {
      if (this.ui.isClickToStartVisible()) {
        this.ui.hideClickToStart();
        this.inputManager.requestPointerLock();
        await this.initializeStory();
      }
    };
    
    document.addEventListener('click', startHandler, { once: true });
  }

  private async initializeStory(): Promise<void> {
    this.cleanup();
    
    // Reset story state
    this.storyState = {
      phase: 'intro',
      tutorialStep: 0,
      enemiesKilled: 0,
      hasPistol: false,
      introProgress: 0,
      messageTimer: 0,
      currentMessage: ''
    };
    
    // Create cave environment
    this.cave = new CaveEnvironment(
      this.renderEngine.getScene(),
      this.world
    );
    
    // Create player (starts with only sword, no guns)
    this.player = new StoryPlayer(
      this.renderEngine.getCamera(),
      this.renderEngine.getScene(),
      this.world
    );
    this.player.setSensitivity(this.settings.sensitivity);
    this.player.reset(this.cave.getSpawnPosition());
    
    // Set melee callbacks
    this.player.setMeleeCallbacks({
      onSlashStart: () => {},
      onSlashEnd: () => {},
      onSwordDraw: () => this.audioManager.play('sword_draw'),
      onSwordShing: () => this.audioManager.play('sword_shing')
    });
    
    // Start intro sequence
    this.ui.startIntro();
    this.ui.hideHUD();
    
    this.isRunning = true;
    this.isPaused = false;
    this.timeManager.resume();
  }

  private pauseGame(): void {
    if (!this.isRunning) return;
    
    this.isPaused = true;
    this.timeManager.pause();
    this.inputManager.exitPointerLock();
    this.ui.showScreen('paused');
  }

  private resumeGame(): void {
    this.isPaused = false;
    this.timeManager.resume();
    this.inputManager.requestPointerLock();
    this.ui.showScreen('playing');
  }

  private restartStory(): void {
    this.initializeStory();
  }

  private quitToMenu(): void {
    this.isRunning = false;
    this.isPaused = false;
    this.cleanup();
    this.showMainUI();
    // Reload page to reset to main menu properly
    window.location.reload();
  }

  private cleanup(): void {
    this.cave?.destroy();
    this.cave = null;
    
    if (this.player) {
      this.player.destroy(this.renderEngine.getScene(), this.world);
      this.player = null;
    }
    
    for (const creature of this.creatures) {
      creature.destroy();
    }
    this.creatures = [];
    
    // Clear physics bodies
    while (this.world.bodies.length > 0) {
      this.world.removeBody(this.world.bodies[0]);
    }
  }

  private gameLoop = (): void => {
    requestAnimationFrame(this.gameLoop);
    
    const deltaTime = this.timeManager.update();
    const totalTime = this.timeManager.getTotalTime();
    
    if (this.isRunning && !this.isPaused) {
      this.update(deltaTime, totalTime);
    }
    
    // Update cave visuals even when paused
    if (this.cave) {
      this.cave.update(deltaTime, totalTime);
    }
    
    // Always render
    this.renderEngine.render();
  };

  private update(deltaTime: number, currentTime: number): void {
    if (!this.player || !this.cave) return;
    
    const input = this.inputManager.getState();
    
    // Handle pause
    if (input.pause) {
      this.pauseGame();
      return;
    }
    
    // Update based on story phase
    switch (this.storyState.phase) {
      case 'intro':
        this.updateIntro(deltaTime, currentTime);
        break;
      case 'tutorial':
        this.updateTutorial(deltaTime, input, currentTime);
        break;
      case 'first_combat':
      case 'exploration':
      case 'pistol_found':
      case 'combat_mixed':
        this.updateGameplay(deltaTime, input, currentTime);
        break;
    }
    
    // Update physics
    this.world.step(1 / 60, deltaTime, 3);
    
    // Update cave environment
    this.cave.update(deltaTime, currentTime);
    
    // Update screen shake
    this.renderEngine.updateScreenShake(deltaTime);
    
    // Update input state
    this.inputManager.updatePreviousState();
  }

  private updateIntro(deltaTime: number, currentTime: number): void {
    this.storyState.introProgress += deltaTime;
    
    // Intro sequence timing
    if (this.storyState.introProgress < 2) {
      // Fade in from black
      this.ui.setFadeOpacity(1 - this.storyState.introProgress / 2);
    } else if (this.storyState.introProgress < 4) {
      // Camera sway (simulating regaining consciousness)
      const sway = Math.sin(this.storyState.introProgress * 3) * 0.05;
      this.player?.applyCameraSway(sway);
      this.ui.setFadeOpacity(0);
    } else if (this.storyState.introProgress < 6) {
      // Show first message
      if (!this.storyState.currentMessage) {
        this.showMessage("Press W, A, S, D to move", 4);
        this.showMessage("Move the mouse to look around", 4);
      }
    } else {
      // Transition to tutorial
      this.storyState.phase = 'tutorial';
      this.ui.showMinimalHUD();
    }
  }

  private updateTutorial(deltaTime: number, input: any, currentTime: number): void {
    // Update player movement
    const playerResult = this.player!.update(deltaTime, input, currentTime);
    
    // Check if player has moved
    const playerPos = this.player!.getPosition();
    const startPos = this.cave!.getSpawnPosition();
    const distanceFromStart = playerPos.distanceTo(startPos);
    
    // Tutorial progression
    if (this.storyState.tutorialStep === 0 && distanceFromStart > 3) {
      this.storyState.tutorialStep = 1;
      this.ui.hideMessage();
    }
    
    // Spawn first enemy when player moves into tunnel
    if (distanceFromStart > 10 && this.creatures.length === 0) {
      this.spawnFirstEnemy();
      this.storyState.phase = 'first_combat';
      this.showMessage("Press V to attack with sword", 3);
    }
    
    // Handle footsteps
    this.updateFootsteps(currentTime);
    
    // Handle melee
    if (playerResult.meleeHit) {
      this.handleMeleeHit(playerResult.meleeHit, currentTime);
    }
  }

  private updateGameplay(deltaTime: number, input: any, currentTime: number): void {
    // Update player
    const playerResult = this.player!.update(deltaTime, input, currentTime);
    
    // Handle shooting (only if has pistol)
    if (input.fire && this.storyState.hasPistol) {
      this.handlePlayerFire(currentTime);
    }
    
    // Handle melee
    if (playerResult.meleeHit) {
      this.handleMeleeHit(playerResult.meleeHit, currentTime);
    }
    
    // Update creatures
    for (const creature of this.creatures) {
      const result = creature.update(deltaTime, this.player!.getPosition(), currentTime);
      
      if (result?.shouldAttack) {
        this.handleCreatureAttack(creature);
      }
    }
    
    // Remove dead creatures
    this.creatures = this.creatures.filter(c => {
      if (c.isDead()) {
        c.destroy();
        return false;
      }
      return true;
    });
    
    // Check for pistol pickup
    this.checkPistolPickup();
    
    // Spawn more enemies based on progress
    this.updateEnemySpawns(currentTime);
    
    // Handle footsteps
    this.updateFootsteps(currentTime);
    
    // Update HUD
    this.updateHUD();
    
    // Check player death
    if (this.player!.getIsDead()) {
      this.handlePlayerDeath();
    }
  }

  private spawnFirstEnemy(): void {
    const spawnPos = new THREE.Vector3(0, 1, -25);
    const creature = new CaveCreature(
      this.renderEngine.getScene(),
      this.world,
      spawnPos,
      { health: 25, damage: 8, speed: 5 } // Weaker first enemy
    );
    this.creatures.push(creature);
  }

  private updateEnemySpawns(currentTime: number): void {
    const playerPos = this.player!.getPosition();
    const spawnPositions = this.cave!.getEnemySpawnPositions();
    
    // Spawn based on player progress
    if (this.storyState.phase === 'first_combat' && this.creatures.length === 0) {
      // First enemy killed, spawn a couple more
      if (this.storyState.enemiesKilled >= 1) {
        for (let i = 0; i < 2; i++) {
          const pos = spawnPositions[i % spawnPositions.length].clone();
          pos.y = 1;
          const creature = new CaveCreature(
            this.renderEngine.getScene(),
            this.world,
            pos
          );
          this.creatures.push(creature);
        }
        this.storyState.phase = 'exploration';
      }
    }
    
    // More enemies after getting pistol
    if (this.storyState.phase === 'pistol_found' && this.creatures.length < 3) {
      // Spawn tougher enemies
      for (let i = 0; i < 2; i++) {
        const pos = spawnPositions[(this.storyState.enemiesKilled + i) % spawnPositions.length].clone();
        pos.y = 1;
        const creature = new CaveCreature(
          this.renderEngine.getScene(),
          this.world,
          pos,
          { health: 40, damage: 12, speed: 7 } // Tougher
        );
        this.creatures.push(creature);
      }
      this.storyState.phase = 'combat_mixed';
    }
  }

  private checkPistolPickup(): void {
    if (this.storyState.hasPistol) return;
    
    const playerPos = this.player!.getPosition();
    
    if (this.cave!.checkPistolPickup(playerPos)) {
      // Show pickup prompt
      this.ui.showPickupPrompt("Press E to pick up Pistol");
      
      // Check for interact input
      const input = this.inputManager.getState();
      if (input.reload) { // Using R as interact key
        this.collectPistol();
      }
    } else {
      this.ui.hidePickupPrompt();
    }
  }

  private collectPistol(): void {
    this.storyState.hasPistol = true;
    this.cave!.collectPistol();
    this.player!.unlockPistol();
    
    this.ui.hidePickupPrompt();
    this.showMessage("Pistol acquired! Press 2 to equip", 4);
    this.ui.showFullHUD();
    
    // Play pickup sound
    this.audioManager.play('reload');
    
    this.storyState.phase = 'pistol_found';
  }

  private handlePlayerFire(currentTime: number): void {
    if (!this.player) return;
    
    const result = this.player.firePistol(currentTime);
    if (!result) return;
    
    this.audioManager.play('shoot_rifle'); // Using rifle sound for pistol
    this.renderEngine.addScreenShake(0.15);
    
    // Raycast for hit detection
    const origin = this.player.getEyePosition();
    const direction = this.player.getLookDirection();
    
    // Simple distance-based hit check
    for (const creature of this.creatures) {
      const toCreature = creature.getPosition().sub(origin);
      const distance = toCreature.length();
      
      if (distance < 50) {
        // Check if creature is in front
        const dot = toCreature.normalize().dot(direction);
        if (dot > 0.95) { // Roughly in crosshair
          const died = creature.takeDamage(25);
          this.audioManager.play('hit');
          this.ui.showHitmarker();
          
          if (died) {
            this.storyState.enemiesKilled++;
            this.audioManager.play('enemy_death');
          }
          break;
        }
      }
    }
  }

  private handleMeleeHit(hit: any, currentTime: number): void {
    if (!this.player) return;
    
    const playerPos = hit.position;
    const playerDir = hit.direction;
    const meleeRange = 3;
    
    this.audioManager.play('sword_swing');
    
    for (const creature of this.creatures) {
      const creaturePos = creature.getPosition();
      const toCreature = creaturePos.clone().sub(playerPos);
      const distance = toCreature.length();
      
      if (distance <= meleeRange) {
        toCreature.normalize();
        const dot = toCreature.dot(playerDir);
        
        if (dot > 0.3) { // Wide arc for sword
          const died = creature.takeDamage(hit.damage);
          this.audioManager.play('sword_hit');
          this.ui.showHitmarker();
          this.renderEngine.addScreenShake(0.3);
          
          if (died) {
            this.storyState.enemiesKilled++;
            this.audioManager.play('enemy_death');
            
            // Progress tutorial message
            if (this.storyState.enemiesKilled === 1) {
              this.showMessage("Keep moving forward...", 3);
            }
          }
        }
      }
    }
  }

  private handleCreatureAttack(creature: CaveCreature): void {
    if (!this.player) return;
    
    const distance = creature.getPosition().distanceTo(this.player.getPosition());
    if (distance <= creature.getAttackRange()) {
      this.player.takeDamage(creature.getDamage());
      this.audioManager.play('player_hurt');
      this.ui.showDamageIndicator();
      this.renderEngine.addScreenShake(0.4);
    }
  }

  private updateFootsteps(currentTime: number): void {
    if (!this.player) return;
    
    const movement = this.player.getMovement();
    const speed = movement.getVelocity().length();
    const footstepInterval = movement.getState() === 'running' ? 0.35 : 0.5;
    
    if (movement.isOnGround() && speed > 2) {
      if (currentTime - this.lastFootstepTime > footstepInterval) {
        this.audioManager.play('jump'); // Using jump as footstep
        this.lastFootstepTime = currentTime;
      }
    }
  }

  private updateHUD(): void {
    if (!this.player) return;
    
    this.ui.updateHealth(this.player.getHealth(), this.player.getMaxHealth());
    
    if (this.storyState.hasPistol) {
      const pistol = this.player.getPistol();
      if (pistol) {
        this.ui.updateAmmo(pistol.getCurrentAmmo(), pistol.getReserveAmmo());
        this.ui.showAmmo(this.player.getCurrentWeaponType() === 'pistol');
      }
    }
  }

  private handlePlayerDeath(): void {
    this.isRunning = false;
    this.timeManager.pause();
    this.inputManager.exitPointerLock();
    
    this.ui.showGameOver(this.storyState.enemiesKilled);
    this.audioManager.play('game_over');
  }

  private showMessage(text: string, duration: number): void {
    this.storyState.currentMessage = text;
    this.storyState.messageTimer = duration;
    this.ui.showMessage(text, duration);
  }

  destroy(): void {
    this.cleanup();
    this.showMainUI();
    
    // Remove Story UI elements
    const storyContainer = document.getElementById('story-ui-container');
    if (storyContainer) {
      storyContainer.remove();
    }
    
    this.renderEngine.destroy();
    this.audioManager.destroy();
  }
}

