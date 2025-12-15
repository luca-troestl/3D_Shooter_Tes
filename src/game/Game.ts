import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { TimeManager, InputManager, AudioManager, RenderEngine } from '../engine';
import { Player } from './entities';
import { Enemy } from './entities/Enemy';
import { ProjectilePool } from './entities/Projectile';
import { ParticlePool } from './entities/Particle';
import { DamageSystem, CollisionSystem, SpawnSystem } from './systems';
import { EnhancedParticles } from './effects';
import { Arena } from './Arena';
import { UIManager } from '../ui';
import { GameSettings, WeaponType } from '../types';
import { updateHighscore, isTestMode } from '../utils';

export class Game {
  // Engine components
  private renderEngine: RenderEngine;
  private timeManager: TimeManager;
  private inputManager: InputManager;
  private audioManager: AudioManager;
  
  // Game components
  private world: CANNON.World;
  private arena: Arena | null = null;
  private player: Player | null = null;
  private projectilePool: ProjectilePool | null = null;
  private particlePool: ParticlePool | null = null;
  private enhancedParticles: EnhancedParticles | null = null;
  
  // Systems
  private damageSystem: DamageSystem;
  private collisionSystem: CollisionSystem;
  private spawnSystem: SpawnSystem | null = null;
  
  // UI
  private ui: UIManager;
  
  // Game state
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private score: number = 0;
  private currentWave: number = 0;
  private settings: GameSettings;
  private comboMultiplier: number = 1;
  private lastHitTime: number = 0;
  private comboTimeout: number = 2;
  private killCount: number = 0;
  
  // Test mode
  private testMode: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    // Initialize engine
    this.renderEngine = new RenderEngine(canvas);
    this.timeManager = new TimeManager();
    this.inputManager = new InputManager(canvas);
    this.audioManager = new AudioManager();
    
    // Initialize physics world
    this.world = new CANNON.World();
    this.world.gravity.set(0, -30, 0); // Strong gravity for snappy feel
    this.world.broadphase = new CANNON.NaiveBroadphase();
    (this.world.solver as CANNON.GSSolver).iterations = 10;
    
    // Initialize systems
    this.damageSystem = new DamageSystem();
    this.collisionSystem = new CollisionSystem(this.damageSystem);
    
    // Initialize UI
    this.ui = new UIManager();
    this.settings = this.ui.getSettings();
    
    // Apply initial settings
    this.applySettings(this.settings);
    
    // Setup callbacks
    this.setupCallbacks();
    
    // Check test mode
    this.testMode = isTestMode();
    
    // Start render loop
    this.gameLoop();
  }

  private setupCallbacks(): void {
    this.ui.setOnPlay(() => this.startGame());
    this.ui.setOnResume(() => this.resumeGame());
    this.ui.setOnRestart(() => this.restartGame());
    this.ui.setOnQuitToMenu(() => this.quitToMenu());
    this.ui.setOnSettingsChange((settings) => this.applySettings(settings));
    
    this.inputManager.setPointerLockCallback((locked) => {
      if (!locked && this.isRunning && !this.isPaused) {
        this.pauseGame();
      }
    });
    
    window.addEventListener('uiButtonClick', () => {
      this.audioManager.play('menu_click');
    });
    
    window.addEventListener('testKillPlayer', () => {
      if (this.testMode && this.player) {
        this.player.setHealth(0);
      }
    });
  }

  private applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.renderEngine.applyGraphicsSettings(settings);
    this.inputManager.setSensitivity(settings.sensitivity);
    this.audioManager.setVolume(settings.volume);
    this.audioManager.setMuted(settings.muted);
    
    // Update player FOV
    if (this.player) {
      this.player.setBaseFov(settings.fov);
    }
  }

  private async startGame(): Promise<void> {
    await this.audioManager.ensureContext();
    
    this.ui.showClickToStart();
    
    const startHandler = async () => {
      if (this.ui.isClickToStartVisible()) {
        this.ui.hideClickToStart();
        this.inputManager.requestPointerLock();
        await this.initializeGame();
      }
    };
    
    document.addEventListener('click', startHandler, { once: true });
  }

  private async initializeGame(): Promise<void> {
    this.score = 0;
    this.currentWave = 0;
    this.isRunning = true;
    this.isPaused = false;
    this.comboMultiplier = 1;
    this.lastHitTime = 0;
    this.killCount = 0;
    
    this.cleanup();
    
    // Create arena
    this.arena = new Arena(this.renderEngine.getScene(), this.world);
    
    // Create player
    this.player = new Player(
      this.renderEngine.getCamera(),
      this.renderEngine.getScene(),
      this.world
    );
    this.player.setSensitivity(this.settings.sensitivity);
    this.player.setBaseFov(this.settings.fov);
    this.player.reset(this.arena.getPlayerSpawnPosition());
    
    // Set melee combat callbacks for sounds
    this.player.setMeleeCallbacks({
      onSlashStart: () => {
        // Weapon visibility handled by weapon animations
      },
      onSlashEnd: () => {
        // Weapon visibility handled by weapon animations
      },
      onSwordDraw: () => {
        this.audioManager.play('sword_draw');
      },
      onSwordShing: () => {
        this.audioManager.play('sword_shing');
      }
    });
    
    // Create pools
    this.projectilePool = new ProjectilePool(
      this.renderEngine.getScene(),
      this.world
    );
    this.particlePool = new ParticlePool(this.renderEngine.getScene());
    
    // Create enhanced particles
    this.enhancedParticles = new EnhancedParticles(this.renderEngine.getScene());
    
    // Create spawn system
    this.spawnSystem = new SpawnSystem(
      this.renderEngine.getScene(),
      this.world,
      this.arena.getSpawnPositions()
    );
    
    // Update UI
    this.ui.updateScore(0);
    this.ui.updateWave(1);
    this.ui.updateHealth(100, 100);
    this.ui.updateCombo(1);
    
    // Start first wave
    this.startNextWave();
    
    this.timeManager.resume();
  }

  private startNextWave(): void {
    this.currentWave++;
    this.ui.updateWave(this.currentWave);
    this.ui.showWaveAnnouncement(this.currentWave);
    
    const skipDelay = this.testMode;
    this.spawnSystem?.startWave(this.currentWave, skipDelay);
    
    this.audioManager.play('wave_start');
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

  private restartGame(): void {
    this.initializeGame();
  }

  private quitToMenu(): void {
    this.isRunning = false;
    this.isPaused = false;
    this.cleanup();
    this.ui.showScreen('menu');
  }

  private gameOver(): void {
    this.isRunning = false;
    this.timeManager.pause();
    this.inputManager.exitPointerLock();
    
    const isNewHighscore = updateHighscore(this.score);
    this.ui.showGameOver(this.score, this.currentWave, isNewHighscore);
    
    this.audioManager.play('game_over');
  }

  private cleanup(): void {
    this.arena?.destroy();
    this.arena = null;
    
    if (this.player) {
      this.player.destroy(this.renderEngine.getScene(), this.world);
      this.player = null;
    }
    
    this.projectilePool?.destroy();
    this.projectilePool = null;
    this.particlePool?.destroy();
    this.particlePool = null;
    this.enhancedParticles?.destroy();
    this.enhancedParticles = null;
    
    this.spawnSystem?.reset();
    this.spawnSystem = null;
    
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
    
    // Update arena animations even when paused (for visual appeal)
    if (this.arena) {
      this.arena.update(totalTime);
    }
    
    // Always render
    this.renderEngine.render();
  };

  private update(deltaTime: number, currentTime: number): void {
    if (!this.player || !this.arena || !this.projectilePool || !this.particlePool || !this.spawnSystem || !this.enhancedParticles) {
      return;
    }
    
    const input = this.inputManager.getState();
    
    // Handle pause
    if (input.pause) {
      this.pauseGame();
      return;
    }
    
    // Handle mute toggle
    if (input.mute && this.inputManager.wasJustPressed('mute')) {
      this.audioManager.toggleMute();
    }
    
    // Update physics
    this.world.step(1 / 60, deltaTime, 3);
    
    // Update player
    const playerResult = this.player.update(deltaTime, input, currentTime);
    
    // Handle movement visual effects
    this.handleMovementEffects(playerResult);
    
    // Handle player shooting
    if (input.fire) {
      this.handlePlayerFire(currentTime);
    }
    
    // Handle melee attack (already triggered in player.update via input.melee)
    if (playerResult.meleeHit) {
      this.handleMeleeHit(playerResult.meleeHit, currentTime);
    }
    
    // Update enemies
    const enemies = this.spawnSystem.getAliveEnemies();
    for (const enemy of enemies) {
      const attackResult = enemy.update(deltaTime, this.player.getPosition(), currentTime);
      
      if (attackResult?.shouldAttack) {
        this.handleEnemyAttack(enemy, attackResult.attackType);
      }
    }
    
    // Update spawn system
    this.spawnSystem.update(deltaTime, this.player.getPosition());
    
    // Update projectiles
    this.projectilePool.update(deltaTime);
    
    // Update particles
    this.particlePool.update(deltaTime);
    this.enhancedParticles.update(deltaTime);
    
    // Check collisions
    const collisionResult = this.collisionSystem.checkProjectileCollisions(
      this.projectilePool,
      this.player,
      enemies,
      this.renderEngine.getScene()
    );
    
    this.handleCollisionResults(collisionResult, currentTime);
    
    // Update combo multiplier
    this.updateComboMultiplier(currentTime);
    
    // Update HUD
    this.updateHUD();
    
    // Check wave completion
    if (this.spawnSystem.isWaveComplete()) {
      this.spawnSystem.endWave();
      setTimeout(() => {
        if (this.isRunning && !this.isPaused) {
          this.startNextWave();
        }
      }, this.testMode ? 100 : 2000);
    }
    
    // Check game over
    if (this.player.getIsDead()) {
      this.gameOver();
    }
    
    // Update screen shake
    this.renderEngine.updateScreenShake(deltaTime);
    
    // Update previous input state
    this.inputManager.updatePreviousState();
  }

  private handleMovementEffects(playerResult: ReturnType<Player['update']>): void {
    // Update UI indicators
    const movement = this.player?.getMovement();
    if (movement) {
      this.ui.updateDashIndicator(movement.canUseDash());
      this.ui.updateJumpIndicator(movement.getJumpsRemaining() > 0);
    }
    
    // Dash effect
    if (playerResult.isDashing) {
      this.ui.showDashEffect();
      this.enhancedParticles?.emit('dash', this.player!.getPosition(), 3);
    }
    
    // Wallrun indicator
    if (playerResult.isWallrunning) {
      this.ui.showWallrunIndicator(playerResult.wallrunSide!);
    } else {
      this.ui.hideWallrunIndicator();
    }
    
    // Speed lines during fast movement
    const speed = this.player?.getMovement().getVelocity().length() || 0;
    if (speed > 15 || playerResult.isDashing) {
      this.ui.showSpeedLines();
    } else {
      this.ui.hideSpeedLines();
    }
  }

  private handlePlayerFire(currentTime: number): void {
    if (!this.player || !this.projectilePool || !this.particlePool || !this.spawnSystem || !this.enhancedParticles) return;
    
    const weapon = this.player.getCurrentWeapon();
    const weaponStats = weapon.getStats();
    
    if (!weapon.canFire(currentTime)) {
      if (weapon.getCurrentAmmo() === 0 && !weapon.isReloading()) {
        this.audioManager.play('empty_clip');
        const weaponType = this.player.getCurrentWeaponType();
        if (weapon.startReload(currentTime)) {
          this.player.getWeaponAnimations().startReload(weaponType, currentTime);
          // Play reload sounds based on weapon type
          if (weaponType === 'rifle') {
            setTimeout(() => this.audioManager.play('mag_drop'), 200);
            setTimeout(() => this.audioManager.play('mag_insert'), 500);
            setTimeout(() => this.audioManager.play('bolt_snap'), 1600);
          } else {
            // Shotgun shell insert sounds will be played per shell
          }
        }
      }
      return;
    }
    
    const fireResult = this.player.fire(currentTime);
    if (!fireResult) return;
    
    // Sound
    const soundType = this.player.getCurrentWeaponType() === 'rifle' ? 'shoot_rifle' : 'shoot_shotgun';
    this.audioManager.play(soundType);
    
    // Muzzle flash particles
    const muzzlePos = this.player.getEyePosition().add(
      this.player.getLookDirection().multiplyScalar(0.8)
    );
    this.enhancedParticles.emit('muzzleFlash', muzzlePos, 8, this.player.getLookDirection());
    
    // Screen shake
    this.renderEngine.addScreenShake(weaponStats.recoil * 0.3);
    this.ui.addScreenShake();
    
    // Expand crosshair
    this.ui.expandCrosshair();
    
    // Raycast for hitscan weapons
    const projectilesPerShot = weaponStats.projectilesPerShot;
    const enemies = this.spawnSystem.getAliveEnemies();
    
    for (let i = 0; i < projectilesPerShot; i++) {
      const spreadX = (Math.random() - 0.5) * weaponStats.spread;
      const spreadY = (Math.random() - 0.5) * weaponStats.spread;
      
      const direction = fireResult.direction.clone();
      direction.x += spreadX;
      direction.y += spreadY;
      direction.normalize();
      
      const origin = this.player.getEyePosition();
      const result = this.collisionSystem.raycastShot(
        origin,
        direction,
        enemies,
        this.renderEngine.getScene(),
        weaponStats.range
      );
      
      if (result.hit && result.enemy && result.point) {
        const comboDamage = Math.floor(weaponStats.damage * this.comboMultiplier);
        const died = this.damageSystem.applyDamageToEnemy(result.enemy, comboDamage);
        
        // Hit feedback
        this.ui.showHitmarker();
        this.ui.showHitNumber(result.point, comboDamage, false);
        this.audioManager.play('hit');
        
        // Impact particles
        this.enhancedParticles.emit('impact', result.point, 12);
        
        // Update combo
        this.lastHitTime = this.timeManager.getTotalTime();
        this.comboMultiplier = Math.min(4, this.comboMultiplier + 0.15);
        this.ui.updateCombo(this.comboMultiplier);
        
        if (died) {
          this.handleEnemyKill(result.enemy, result.point);
        }
      }
    }
  }

  private handleMeleeHit(hit: { hit: boolean; damage: number; position: THREE.Vector3; direction: THREE.Vector3; isCritical: boolean }, currentTime: number): void {
    if (!this.spawnSystem || !this.enhancedParticles || !this.player) return;
    
    const enemies = this.spawnSystem.getAliveEnemies();
    const playerPos = hit.position;
    const playerDir = hit.direction;
    const meleeRange = this.player.getMeleeCombat().getAttackRange();
    const meleeCone = this.player.getMeleeCombat().getAttackCone();
    
    // Show slash effect
    this.ui.showSlashEffect();
    
    // Emit slash arc particles
    this.enhancedParticles.emitSlashArc(playerPos, playerDir);
    
    // Play sword sound
    this.audioManager.play('sword_swing');
    
    let hitCount = 0;
    
    for (const enemy of enemies) {
      const enemyPos = enemy.getPosition();
      const toEnemy = enemyPos.clone().sub(playerPos);
      const distance = toEnemy.length();
      
      if (distance <= meleeRange) {
        // Check if enemy is in front of player (within cone)
        toEnemy.normalize();
        const dot = toEnemy.dot(playerDir);
        const angleToEnemy = Math.acos(Math.min(1, Math.max(-1, dot)));
        
        if (angleToEnemy <= meleeCone / 2) {
          const comboDamage = Math.floor(hit.damage * this.comboMultiplier);
          const died = this.damageSystem.applyDamageToEnemy(enemy, comboDamage);
          
          hitCount++;
          
          // Hit feedback
          this.ui.showHitmarker();
          this.ui.showHitNumber(enemyPos, comboDamage, hit.isCritical);
          this.audioManager.play('sword_hit');
          
          // Spark particles at enemy
          this.enhancedParticles.emit('sparks', enemyPos, 15);
          
          // Register hit for combo in melee combat
          this.player.getMeleeCombat().registerHit(currentTime);
          
          // Update combo
          this.lastHitTime = currentTime;
          this.comboMultiplier = Math.min(4, this.comboMultiplier + 0.25);
          this.ui.updateCombo(this.comboMultiplier);
          
          if (died) {
            this.handleEnemyKill(enemy, enemyPos);
          }
          
          // Screen shake for impact
          this.renderEngine.addScreenShake(0.4);
        }
      }
    }
    
    // Extra feedback for multi-hit
    if (hitCount > 1) {
      this.ui.addKillFeedEntry(`MULTI-HIT x${hitCount}!`);
    }
  }

  private handleEnemyKill(enemy: Enemy, position: THREE.Vector3): void {
    if (!this.enhancedParticles || !this.spawnSystem) return;
    
    this.killCount++;
    
    // Score with combo bonus
    const baseScore = enemy.getScoreValue();
    const scoreGain = Math.floor(baseScore * this.comboMultiplier);
    this.score += scoreGain;
    this.ui.updateScore(this.score);
    
    // Sound
    this.audioManager.play('enemy_death');
    
    // Death particles
    this.enhancedParticles.emit('death', position, 25);
    
    // Kill feed
    const enemyName = enemy.type === 'grunt' ? 'GRUNT' : 'SHOOTER';
    this.ui.addKillFeedEntry(`${enemyName} +${scoreGain}`);
    
    // Remove enemy
    this.spawnSystem.removeEnemy(enemy.id);
  }

  private handleEnemyAttack(enemy: Enemy, attackType: 'melee' | 'ranged'): void {
    if (!this.player || !this.projectilePool || !this.enhancedParticles) return;
    
    if (attackType === 'melee') {
      const distance = enemy.getPosition().distanceTo(this.player.getPosition());
      if (distance <= enemy.getAttackRange()) {
        this.damageSystem.applyDamageToPlayer(this.player, enemy.getDamage());
        this.audioManager.play('enemy_attack');
        this.ui.showDamageIndicator();
        this.renderEngine.addScreenShake(0.4);
        
        // Reset combo on taking damage
        this.comboMultiplier = 1;
        this.ui.updateCombo(1);
      }
    } else {
      const enemyPos = enemy.getPosition();
      const playerPos = this.player.getPosition();
      const direction = new THREE.Vector3()
        .subVectors(playerPos, enemyPos)
        .normalize();
      
      this.projectilePool.spawn(
        enemyPos.clone().add(new THREE.Vector3(0, 1, 0)),
        direction,
        20,
        enemy.getDamage(),
        'enemy'
      );
      
      this.audioManager.play('enemy_attack');
    }
  }

  private handleCollisionResults(result: import('./systems/CollisionSystem').CollisionResult, currentTime: number): void {
    for (const hit of result.playerHits) {
      this.ui.showHitmarker();
      this.audioManager.play('hit');
    }
    
    for (const death of result.enemyDeaths) {
      this.score += Math.floor(death.scoreValue * this.comboMultiplier);
      this.ui.updateScore(this.score);
      this.audioManager.play('enemy_death');
      this.enhancedParticles?.emit('death', death.position, 25);
      this.spawnSystem?.removeEnemy(death.enemyId);
    }
    
    for (const hit of result.enemyHits) {
      this.ui.showDamageIndicator();
      this.audioManager.play('player_hurt');
      this.renderEngine.addScreenShake(0.3);
      // Reset combo on damage
      this.comboMultiplier = 1;
      this.ui.updateCombo(1);
    }
    
    if (result.playerDied) {
      this.gameOver();
    }
  }

  private updateComboMultiplier(currentTime: number): void {
    const timeSinceHit = currentTime - this.lastHitTime;
    
    if (timeSinceHit > this.comboTimeout) {
      // Decay combo
      this.comboMultiplier = Math.max(1, this.comboMultiplier - 0.5 * (timeSinceHit - this.comboTimeout));
      this.ui.updateCombo(this.comboMultiplier);
    }
    
    // Update combo bar
    const comboProgress = Math.max(0, 1 - timeSinceHit / this.comboTimeout);
    this.ui.updateComboBar(comboProgress);
  }

  private updateHUD(): void {
    if (!this.player) return;
    
    this.ui.updateHealth(this.player.getHealth(), this.player.getMaxHealth());
    
    const weapon = this.player.getCurrentWeapon();
    this.ui.updateAmmo(weapon.getCurrentAmmo(), weapon.getReserveAmmo());
    this.ui.updateWeapon(weapon.getStats().name);
    
    // Update sword indicator
    const meleeCombat = this.player.getMeleeCombat();
    this.ui.updateSwordIndicator(!meleeCombat.isAttacking());
  }

  destroy(): void {
    this.cleanup();
    this.renderEngine.destroy();
    this.audioManager.destroy();
  }
}
