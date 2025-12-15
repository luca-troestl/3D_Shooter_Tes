import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/**
 * Story Mode Movement - Simple, grounded FPS movement
 * NO wallrunning, NO dash, NO slide, NO double jump
 * Focus on atmosphere and exploration
 */

export type StoryMovementState = 
  | 'idle' 
  | 'walking' 
  | 'running' 
  | 'jumping' 
  | 'falling';

export interface StoryMovementCallbacks {
  onJump?: () => void;
  onLand?: (velocity: number) => void;
  onStateChange?: (oldState: StoryMovementState, newState: StoryMovementState) => void;
}

export class StoryMovement {
  // Config - slower, more grounded movement for story mode
  private walkSpeed: number = 6;
  private runSpeed: number = 10;
  private acceleration: number = 50;
  private deceleration: number = 40;
  private jumpForce: number = 10;
  private airControl: number = 0.3;
  
  private callbacks: StoryMovementCallbacks = {};
  
  // State
  private state: StoryMovementState = 'idle';
  private velocity: THREE.Vector3 = new THREE.Vector3();
  private targetVelocity: THREE.Vector3 = new THREE.Vector3();
  
  // Jump state
  private isGrounded: boolean = false;
  private wasGrounded: boolean = false;
  private canJump: boolean = true;
  
  // References
  private body: CANNON.Body | null = null;
  
  // Animation helpers
  private headBob: number = 0;
  private footstepTimer: number = 0;

  constructor() {}

  setBody(body: CANNON.Body): void {
    this.body = body;
  }

  setCallbacks(callbacks: StoryMovementCallbacks): void {
    this.callbacks = callbacks;
  }

  private setState(newState: StoryMovementState): void {
    if (this.state !== newState) {
      const oldState = this.state;
      this.state = newState;
      this.callbacks.onStateChange?.(oldState, newState);
    }
  }

  getState(): StoryMovementState {
    return this.state;
  }

  getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }

  getHeadBob(): number {
    return this.headBob;
  }

  isOnGround(): boolean {
    return this.isGrounded;
  }

  update(
    deltaTime: number,
    input: {
      forward: boolean;
      backward: boolean;
      left: boolean;
      right: boolean;
      jump: boolean;
      sprint: boolean;
    },
    lookDirection: THREE.Vector3,
    groundCheck: () => boolean
  ): void {
    if (!this.body) return;

    // Ground detection
    this.wasGrounded = this.isGrounded;
    this.isGrounded = groundCheck();
    
    // Landing detection
    if (!this.wasGrounded && this.isGrounded) {
      const landVelocity = Math.abs(this.body.velocity.y);
      this.callbacks.onLand?.(landVelocity);
      this.canJump = true;
    }

    // Get move direction
    const forward = new THREE.Vector3(lookDirection.x, 0, lookDirection.z).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize().negate();
    
    let moveDir = new THREE.Vector3();
    if (input.forward) moveDir.add(forward);
    if (input.backward) moveDir.sub(forward);
    if (input.left) moveDir.sub(right);
    if (input.right) moveDir.add(right);
    if (moveDir.length() > 0) moveDir.normalize();

    // Calculate speed
    const speed = input.sprint ? this.runSpeed : this.walkSpeed;
    const accel = this.isGrounded ? this.acceleration : this.acceleration * this.airControl;
    const decel = this.isGrounded ? this.deceleration : this.deceleration * 0.1;

    // Apply movement
    this.targetVelocity.copy(moveDir).multiplyScalar(speed);

    if (moveDir.length() > 0) {
      const lerpFactor = 1 - Math.exp(-accel * deltaTime);
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this.targetVelocity.x, lerpFactor);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this.targetVelocity.z, lerpFactor);
    } else {
      const friction = Math.exp(-decel * deltaTime);
      this.velocity.x *= friction;
      this.velocity.z *= friction;
      
      if (Math.abs(this.velocity.x) < 0.1) this.velocity.x = 0;
      if (Math.abs(this.velocity.z) < 0.1) this.velocity.z = 0;
    }

    // Handle jump - single jump only
    if (input.jump && this.isGrounded && this.canJump) {
      this.body.velocity.y = this.jumpForce;
      this.canJump = false;
      this.callbacks.onJump?.();
      this.setState('jumping');
    }

    // Update state
    if (this.isGrounded) {
      if (moveDir.length() > 0) {
        this.setState(input.sprint ? 'running' : 'walking');
      } else {
        this.setState('idle');
      }
    } else {
      if (this.body.velocity.y > 0.5) {
        this.setState('jumping');
      } else {
        this.setState('falling');
      }
    }

    // Update head bob
    const horizontalSpeed = Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
    if (this.isGrounded && horizontalSpeed > 1) {
      const bobSpeed = this.state === 'running' ? 1.0 : 0.7;
      this.headBob += deltaTime * horizontalSpeed * bobSpeed;
      this.footstepTimer += deltaTime * horizontalSpeed * bobSpeed;
    }

    // Sync physics body
    this.body.velocity.x = this.velocity.x;
    this.body.velocity.z = this.velocity.z;
  }

  getFootstepTimer(): number {
    return this.footstepTimer;
  }

  reset(): void {
    this.state = 'idle';
    this.velocity.set(0, 0, 0);
    this.isGrounded = false;
    this.canJump = true;
    this.headBob = 0;
    this.footstepTimer = 0;
  }
}

