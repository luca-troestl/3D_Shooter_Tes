import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';

export interface DamageEvent {
  target: 'player' | 'enemy';
  amount: number;
  targetId?: string;
}

export interface DeathEvent {
  type: 'player' | 'enemy';
  enemyId?: string;
  scoreValue?: number;
}

export class DamageSystem {
  private damageEvents: DamageEvent[] = [];
  private deathEvents: DeathEvent[] = [];

  applyDamageToPlayer(player: Player, amount: number): boolean {
    player.takeDamage(amount);
    
    this.damageEvents.push({
      target: 'player',
      amount
    });
    
    if (player.getIsDead()) {
      this.deathEvents.push({ type: 'player' });
      return true; // Player died
    }
    
    return false;
  }

  applyDamageToEnemy(enemy: Enemy, amount: number): boolean {
    const died = enemy.takeDamage(amount);
    
    this.damageEvents.push({
      target: 'enemy',
      amount,
      targetId: enemy.id
    });
    
    if (died) {
      this.deathEvents.push({
        type: 'enemy',
        enemyId: enemy.id,
        scoreValue: enemy.getScoreValue()
      });
      return true; // Enemy died
    }
    
    return false;
  }

  getDamageEvents(): DamageEvent[] {
    return [...this.damageEvents];
  }

  getDeathEvents(): DeathEvent[] {
    return [...this.deathEvents];
  }

  clearEvents(): void {
    this.damageEvents = [];
    this.deathEvents = [];
  }

  // For testing: directly calculate damage
  static calculateDamage(baseDamage: number, multiplier: number = 1): number {
    return Math.floor(baseDamage * multiplier);
  }

  // For testing: check if health would result in death
  static wouldDie(currentHealth: number, damage: number): boolean {
    return currentHealth - damage <= 0;
  }

  // For testing: calculate remaining health
  static calculateRemainingHealth(currentHealth: number, damage: number, maxHealth: number = 100): number {
    const newHealth = currentHealth - damage;
    return Math.max(0, Math.min(maxHealth, newHealth));
  }
}

