import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// Game State Types
export type GameScreen = 'menu' | 'playing' | 'paused' | 'gameover' | 'settings' | 'controls' | 'credits' | 'pause-settings';

export interface GameSettings {
  sensitivity: number;
  volume: number;
  fov: number;
  graphics: 'low' | 'medium' | 'high';
  muted: boolean;
}

export interface GameProgress {
  highscore: number;
}

export interface GameState {
  screen: GameScreen;
  score: number;
  wave: number;
  isPointerLocked: boolean;
  isPaused: boolean;
  isGameOver: boolean;
  enemiesRemaining: number;
  waveInProgress: boolean;
}

// Entity Types
export interface Entity {
  id: string;
  mesh: THREE.Object3D;
  body: CANNON.Body;
  update(deltaTime: number): void;
  destroy(): void;
}

export interface DamageableEntity extends Entity {
  health: number;
  maxHealth: number;
  takeDamage(amount: number): void;
  isDead(): boolean;
}

// Weapon Types
export type WeaponType = 'rifle' | 'shotgun';

export interface WeaponStats {
  name: string;
  damage: number;
  fireRate: number; // shots per second
  magazineSize: number;
  reloadTime: number; // seconds
  spread: number;
  projectilesPerShot: number;
  range: number;
  recoil: number;
}

export interface WeaponState {
  type: WeaponType;
  currentAmmo: number;
  reserveAmmo: number;
  isReloading: boolean;
  lastFireTime: number;
  reloadStartTime: number;
}

// Enemy Types
export type EnemyType = 'grunt' | 'shooter';

export interface EnemyStats {
  health: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  scoreValue: number;
}

// Event Types
export interface GameEvents {
  onPlayerDamage: (amount: number) => void;
  onPlayerDeath: () => void;
  onEnemyDeath: (enemy: Entity, scoreValue: number) => void;
  onWeaponFire: () => void;
  onWeaponReload: () => void;
  onWaveStart: (wave: number) => void;
  onWaveComplete: () => void;
  onHit: (position: THREE.Vector3) => void;
}

// Input Types
export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  dash: boolean;
  fire: boolean;
  reload: boolean;
  melee: boolean;        // V key - sword attack
  weapon1: boolean;
  weapon2: boolean;
  pause: boolean;
  mute: boolean;
  mouseDeltaX: number;
  mouseDeltaY: number;
}

// Pool Types
export interface Poolable {
  active: boolean;
  reset(): void;
}

// Particle Types
export interface Particle extends Poolable {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifetime: number;
  age: number;
}

// Projectile Types
export interface ProjectileData extends Poolable {
  mesh: THREE.Mesh;
  body: CANNON.Body;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  owner: 'player' | 'enemy';
  lifetime: number;
  age: number;
}

// Wave Types
export interface WaveConfig {
  gruntCount: number;
  shooterCount: number;
  gruntHealthMultiplier: number;
  shooterHealthMultiplier: number;
  spawnDelay: number;
}

// Test Mode
export interface TestModeConfig {
  enabled: boolean;
  instantKill: boolean;
  invincible: boolean;
  skipWaveDelay: boolean;
}

