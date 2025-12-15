import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { ProjectilePool } from '../entities/Projectile';
import { DamageSystem } from './DamageSystem';

export interface CollisionResult {
  playerHits: { enemyId: string; position: THREE.Vector3 }[];
  enemyHits: { damage: number; position: THREE.Vector3 }[];
  enemyDeaths: { enemyId: string; position: THREE.Vector3; scoreValue: number }[];
  playerDied: boolean;
}

export class CollisionSystem {
  private raycaster: THREE.Raycaster;
  private damageSystem: DamageSystem;

  constructor(damageSystem: DamageSystem) {
    this.raycaster = new THREE.Raycaster();
    this.damageSystem = damageSystem;
  }

  checkProjectileCollisions(
    projectiles: ProjectilePool,
    player: Player,
    enemies: Enemy[],
    scene: THREE.Scene
  ): CollisionResult {
    const result: CollisionResult = {
      playerHits: [],
      enemyHits: [],
      enemyDeaths: [],
      playerDied: false
    };

    const activeProjectiles = projectiles.getActive();

    for (const projectile of activeProjectiles) {
      const projectilePos = projectile.mesh.position;

      if (projectile.owner === 'player') {
        // Check collision with enemies
        for (const enemy of enemies) {
          if (enemy.getIsDead()) continue;

          const enemyPos = enemy.getPosition();
          const distance = projectilePos.distanceTo(enemyPos);

          if (distance < 1.0) { // Hit radius
            const died = this.damageSystem.applyDamageToEnemy(enemy, projectile.damage);
            
            result.playerHits.push({
              enemyId: enemy.id,
              position: projectilePos.clone()
            });

            if (died) {
              result.enemyDeaths.push({
                enemyId: enemy.id,
                position: enemyPos.clone(),
                scoreValue: enemy.getScoreValue()
              });
            }

            projectiles.release(projectile);
            break;
          }
        }
      } else {
        // Check collision with player
        const playerPos = player.getPosition();
        const distance = projectilePos.distanceTo(playerPos);

        if (distance < 1.0) { // Hit radius
          const died = this.damageSystem.applyDamageToPlayer(player, projectile.damage);
          
          result.enemyHits.push({
            damage: projectile.damage,
            position: projectilePos.clone()
          });

          if (died) {
            result.playerDied = true;
          }

          projectiles.release(projectile);
        }
      }
    }

    return result;
  }

  // Raycast for hitscan weapons
  raycastShot(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    enemies: Enemy[],
    scene: THREE.Scene,
    maxDistance: number = 100
  ): { hit: boolean; enemy?: Enemy; point?: THREE.Vector3; distance?: number } {
    this.raycaster.set(origin, direction);
    this.raycaster.far = maxDistance;

    // Get enemy meshes
    const enemyMeshes = enemies
      .filter(e => !e.getIsDead())
      .map(e => e.mesh);

    const intersects = this.raycaster.intersectObjects(enemyMeshes, true);

    if (intersects.length > 0) {
      const hit = intersects[0];
      
      // Find which enemy was hit
      let hitEnemy: Enemy | undefined;
      for (const enemy of enemies) {
        if (enemy.mesh === hit.object || enemy.mesh.children.includes(hit.object as THREE.Object3D)) {
          hitEnemy = enemy;
          break;
        }
        // Check if hit object is child of enemy mesh
        let parent = hit.object.parent;
        while (parent) {
          if (parent === enemy.mesh) {
            hitEnemy = enemy;
            break;
          }
          parent = parent.parent;
        }
        if (hitEnemy) break;
      }

      return {
        hit: true,
        enemy: hitEnemy,
        point: hit.point,
        distance: hit.distance
      };
    }

    return { hit: false };
  }

  // Check melee attacks from enemies
  checkMeleeCollisions(
    enemies: Enemy[],
    player: Player
  ): { hit: boolean; damage: number; enemyId: string }[] {
    const results: { hit: boolean; damage: number; enemyId: string }[] = [];
    const playerPos = player.getPosition();

    for (const enemy of enemies) {
      if (enemy.getIsDead() || enemy.type !== 'grunt') continue;

      const enemyPos = enemy.getPosition();
      const distance = playerPos.distanceTo(enemyPos);

      if (distance <= enemy.getAttackRange()) {
        results.push({
          hit: true,
          damage: enemy.getDamage(),
          enemyId: enemy.id
        });
      }
    }

    return results;
  }

  // Check if position is valid (not inside geometry)
  isPositionValid(position: THREE.Vector3, world: CANNON.World): boolean {
    // Simple bounds check
    const bounds = 25;
    return (
      Math.abs(position.x) < bounds &&
      Math.abs(position.z) < bounds &&
      position.y > 0 &&
      position.y < 10
    );
  }
}

