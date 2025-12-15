import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Enemy } from '../entities/Enemy';
import { EnemyType, WaveConfig } from '../../types';
import { randomInt } from '../../utils';

export class SpawnSystem {
  private scene: THREE.Scene;
  private world: CANNON.World;
  private spawnPositions: THREE.Vector3[];
  private enemies: Enemy[] = [];
  
  // Wave state
  private currentWave: number = 0;
  private enemiesSpawnedThisWave: number = 0;
  private totalEnemiesToSpawn: number = 0;
  private spawnTimer: number = 0;
  private spawnDelay: number = 1.0;
  private waveInProgress: boolean = false;
  private waveConfig: WaveConfig | null = null;

  constructor(scene: THREE.Scene, world: CANNON.World, spawnPositions: THREE.Vector3[]) {
    this.scene = scene;
    this.world = world;
    this.spawnPositions = spawnPositions;
  }

  startWave(wave: number, skipDelay: boolean = false): void {
    this.currentWave = wave;
    this.waveConfig = this.generateWaveConfig(wave);
    this.totalEnemiesToSpawn = this.waveConfig.gruntCount + this.waveConfig.shooterCount;
    this.enemiesSpawnedThisWave = 0;
    this.spawnTimer = skipDelay ? this.waveConfig.spawnDelay : 0; // First spawn immediate or delayed
    this.waveInProgress = true;
    this.spawnDelay = this.waveConfig.spawnDelay;
  }

  generateWaveConfig(wave: number): WaveConfig {
    // Base values
    const baseGrunts = 2;
    const baseShooters = 1;
    
    // Scaling per wave
    const gruntCount = baseGrunts + Math.floor(wave * 1.5);
    const shooterCount = Math.max(0, baseShooters + Math.floor((wave - 1) * 0.8));
    
    // Health multiplier increases each wave
    const healthMultiplier = 1 + (wave - 1) * 0.15;
    
    // Spawn delay decreases with waves (faster spawning)
    const spawnDelay = Math.max(0.5, 1.5 - wave * 0.1);

    return {
      gruntCount,
      shooterCount,
      gruntHealthMultiplier: healthMultiplier,
      shooterHealthMultiplier: healthMultiplier,
      spawnDelay
    };
  }

  update(deltaTime: number, playerPosition: THREE.Vector3): void {
    if (!this.waveInProgress || !this.waveConfig) return;

    // Update spawn timer
    this.spawnTimer += deltaTime;

    // Spawn enemies
    if (this.spawnTimer >= this.spawnDelay && this.enemiesSpawnedThisWave < this.totalEnemiesToSpawn) {
      this.spawnNextEnemy(playerPosition);
      this.spawnTimer = 0;
    }
  }

  private spawnNextEnemy(playerPosition: THREE.Vector3): void {
    if (!this.waveConfig) return;

    // Determine enemy type
    let type: EnemyType;
    let healthMultiplier: number;

    const gruntsRemaining = this.waveConfig.gruntCount - this.countSpawnedType('grunt');
    const shootersRemaining = this.waveConfig.shooterCount - this.countSpawnedType('shooter');

    if (gruntsRemaining > 0 && shootersRemaining > 0) {
      // Random choice
      type = Math.random() < 0.6 ? 'grunt' : 'shooter';
    } else if (gruntsRemaining > 0) {
      type = 'grunt';
    } else {
      type = 'shooter';
    }

    healthMultiplier = type === 'grunt' 
      ? this.waveConfig.gruntHealthMultiplier 
      : this.waveConfig.shooterHealthMultiplier;

    // Get spawn position (furthest from player)
    const spawnPos = this.getBestSpawnPosition(playerPosition);

    // Create enemy
    const enemy = new Enemy(type, spawnPos, this.scene, this.world, healthMultiplier);
    this.enemies.push(enemy);
    this.enemiesSpawnedThisWave++;
  }

  private countSpawnedType(type: EnemyType): number {
    return this.enemies.filter(e => e.type === type && !e.getIsDead()).length;
  }

  private getBestSpawnPosition(playerPosition: THREE.Vector3): THREE.Vector3 {
    // Find spawn position furthest from player
    let bestPos = this.spawnPositions[0].clone();
    let maxDistance = 0;

    for (const pos of this.spawnPositions) {
      const distance = pos.distanceTo(playerPosition);
      if (distance > maxDistance) {
        maxDistance = distance;
        bestPos = pos.clone();
      }
    }

    // Add some randomness
    bestPos.x += (Math.random() - 0.5) * 4;
    bestPos.z += (Math.random() - 0.5) * 4;

    return bestPos;
  }

  getEnemies(): Enemy[] {
    return this.enemies;
  }

  getAliveEnemies(): Enemy[] {
    return this.enemies.filter(e => !e.getIsDead());
  }

  removeEnemy(enemyId: string): void {
    const index = this.enemies.findIndex(e => e.id === enemyId);
    if (index !== -1) {
      const enemy = this.enemies[index];
      enemy.destroy(this.scene, this.world);
      this.enemies.splice(index, 1);
    }
  }

  isWaveComplete(): boolean {
    if (!this.waveInProgress) return false;
    
    // Wave is complete when all enemies spawned and all dead
    const allSpawned = this.enemiesSpawnedThisWave >= this.totalEnemiesToSpawn;
    const allDead = this.getAliveEnemies().length === 0;
    
    return allSpawned && allDead;
  }

  endWave(): void {
    this.waveInProgress = false;
    this.waveConfig = null;
  }

  getCurrentWave(): number {
    return this.currentWave;
  }

  getEnemiesRemaining(): number {
    const alive = this.getAliveEnemies().length;
    const toSpawn = this.totalEnemiesToSpawn - this.enemiesSpawnedThisWave;
    return alive + toSpawn;
  }

  isWaveInProgress(): boolean {
    return this.waveInProgress;
  }

  reset(): void {
    // Clean up all enemies
    for (const enemy of this.enemies) {
      enemy.destroy(this.scene, this.world);
    }
    this.enemies = [];
    this.currentWave = 0;
    this.waveInProgress = false;
    this.waveConfig = null;
    this.enemiesSpawnedThisWave = 0;
    this.totalEnemiesToSpawn = 0;
  }

  // For testing: get wave config for a specific wave
  static getWaveConfigForTesting(wave: number): WaveConfig {
    const system = new SpawnSystem(
      new THREE.Scene(),
      new CANNON.World(),
      []
    );
    return system.generateWaveConfig(wave);
  }
}

