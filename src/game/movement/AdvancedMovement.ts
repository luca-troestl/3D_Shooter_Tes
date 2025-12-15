import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export type MovementState = 
  | 'idle' 
  | 'running' 
  | 'sprinting' 
  | 'jumping' 
  | 'double_jumping'
  | 'falling' 
  | 'sliding' 
  | 'dashing' 
  | 'wallrunning_left'
  | 'wallrunning_right'
  | 'landing';

export interface MovementConfig {
  // Base movement
  walkSpeed: number;
  sprintSpeed: number;
  acceleration: number;
  deceleration: number;
  airControl: number;
  
  // Jumping
  jumpForce: number;
  doubleJumpForce: number;
  maxJumps: number;
  coyoteTime: number;
  jumpBufferTime: number;
  
  // Dash
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  
  // Slide
  slideSpeed: number;
  slideDuration: number;
  slideCooldown: number;
  slideBoost: number;
  
  // Wallrun
  wallrunSpeed: number;
  wallrunDuration: number;
  wallrunGravity: number;
  wallJumpForce: THREE.Vector3;
  wallDetectionDistance: number;
}

export interface MovementCallbacks {
  onDash?: (direction: THREE.Vector3) => void;
  onSlide?: () => void;
  onDoubleJump?: () => void;
  onWallrunStart?: (side: 'left' | 'right') => void;
  onWallrunEnd?: () => void;
  onLand?: (velocity: number) => void;
  onStateChange?: (oldState: MovementState, newState: MovementState) => void;
}

export class AdvancedMovement {
  private config: MovementConfig;
  private callbacks: MovementCallbacks = {};
  
  // State
  private state: MovementState = 'idle';
  private velocity: THREE.Vector3 = new THREE.Vector3();
  private momentum: THREE.Vector3 = new THREE.Vector3();
  private targetVelocity: THREE.Vector3 = new THREE.Vector3();
  
  // Jump state
  private jumpsRemaining: number = 2;
  private isGrounded: boolean = false;
  private wasGrounded: boolean = false;
  private lastGroundedTime: number = 0;
  private jumpBufferedTime: number = 0;
  private landingTimer: number = 0;
  
  // Dash state
  private dashTimer: number = 0;
  private dashCooldownTimer: number = 0;
  private dashDirection: THREE.Vector3 = new THREE.Vector3();
  private canDash: boolean = true;
  
  // Slide state
  private slideTimer: number = 0;
  private slideCooldownTimer: number = 0;
  private slideDirection: THREE.Vector3 = new THREE.Vector3();
  private canSlide: boolean = true;
  
  // Wallrun state
  private wallrunTimer: number = 0;
  private wallrunSide: 'left' | 'right' | null = null;
  private wallNormal: THREE.Vector3 = new THREE.Vector3();
  private canWallrun: boolean = true;
  
  // References
  private body: CANNON.Body | null = null;
  private camera: THREE.Camera | null = null;
  
  // Animation helpers
  private headBob: number = 0;
  private tiltAngle: number = 0;
  private targetTilt: number = 0;
  private fovMultiplier: number = 1;
  private targetFovMultiplier: number = 1;

  constructor(config?: Partial<MovementConfig>) {
    this.config = {
      // Base movement - Normal FPS speed (matching requirement)
      walkSpeed: 12,          // Normal FPS walk speed
      sprintSpeed: 18,        // Normal FPS sprint speed
      acceleration: 120,      // Instant acceleration feel
      deceleration: 80,       // Quick stop but not jarring
      airControl: 0.85,       // Excellent air control for skill expression
      
      // Jumping - punchy and high
      jumpForce: 14,          // Higher jump
      doubleJumpForce: 13,    // Strong double jump
      maxJumps: 2,
      coyoteTime: 0.18,       // Generous coyote time
      jumpBufferTime: 0.15,   // Generous jump buffer
      
      // Dash - ZOOM
      dashSpeed: 50,          // Super fast dash
      dashDuration: 0.12,     // Short but impactful
      dashCooldown: 0.6,      // Quick cooldown
      
      // Slide - slick
      slideSpeed: 28,         // Fast slide
      slideDuration: 0.6,
      slideCooldown: 0.4,
      slideBoost: 1.5,        // Big speed boost
      
      // Wallrun - ninja parkour
      wallrunSpeed: 20,       // Fast wallrun
      wallrunDuration: 2.0,   // Longer wallrun
      wallrunGravity: 2,      // Less gravity on wall
      wallJumpForce: new THREE.Vector3(16, 12, 0),
      wallDetectionDistance: 1.2,
      
      ...config
    };
  }

  setBody(body: CANNON.Body): void {
    this.body = body;
  }

  setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  setCallbacks(callbacks: MovementCallbacks): void {
    this.callbacks = callbacks;
  }

  private setState(newState: MovementState): void {
    if (this.state !== newState) {
      const oldState = this.state;
      this.state = newState;
      this.callbacks.onStateChange?.(oldState, newState);
    }
  }

  getState(): MovementState {
    return this.state;
  }

  getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }

  getMomentum(): THREE.Vector3 {
    return this.momentum.clone();
  }

  getHeadBob(): number {
    return this.headBob;
  }

  getTiltAngle(): number {
    return this.tiltAngle;
  }

  getFovMultiplier(): number {
    return this.fovMultiplier;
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
      crouch: boolean;
      dash: boolean;
    },
    lookDirection: THREE.Vector3,
    groundCheck: () => boolean,
    wallCheck: (direction: THREE.Vector3) => { hit: boolean; normal: THREE.Vector3; distance: number }
  ): void {
    if (!this.body) return;

    const currentTime = performance.now() / 1000;
    
    // Ground detection
    this.wasGrounded = this.isGrounded;
    this.isGrounded = groundCheck();
    
    // Landing detection
    if (!this.wasGrounded && this.isGrounded) {
      const landVelocity = Math.abs(this.body.velocity.y);
      this.callbacks.onLand?.(landVelocity);
      this.landingTimer = 0.1; // Brief landing recovery
      this.canWallrun = true;
      this.jumpsRemaining = this.config.maxJumps;
    }
    
    if (this.isGrounded) {
      this.lastGroundedTime = currentTime;
      if (this.jumpsRemaining < this.config.maxJumps) {
        this.jumpsRemaining = this.config.maxJumps;
      }
    }

    // Update cooldowns
    this.updateCooldowns(deltaTime);
    
    // Landing recovery
    if (this.landingTimer > 0) {
      this.landingTimer -= deltaTime;
    }

    // Get move direction
    const forward = new THREE.Vector3(lookDirection.x, 0, lookDirection.z).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize().negate();
    
    let moveDir = new THREE.Vector3();
    if (input.forward) moveDir.add(forward);
    if (input.backward) moveDir.sub(forward);
    if (input.left) moveDir.sub(right);   // A = links (subtrahiert right = geht nach links)
    if (input.right) moveDir.add(right);  // D = rechts (addiert right = geht nach rechts)
    if (moveDir.length() > 0) moveDir.normalize();

    // State machine
    switch (this.state) {
      case 'dashing':
        this.updateDash(deltaTime);
        break;
      case 'sliding':
        this.updateSlide(deltaTime, moveDir);
        break;
      case 'wallrunning_left':
      case 'wallrunning_right':
        this.updateWallrun(deltaTime, input, lookDirection, wallCheck);
        break;
      default:
        this.updateNormalMovement(deltaTime, input, moveDir, forward, lookDirection, wallCheck);
        break;
    }

    // Handle jump input (with buffering)
    if (input.jump) {
      this.jumpBufferedTime = currentTime;
    }
    
    // Execute buffered jump
    const canJump = this.jumpsRemaining > 0 && 
      (this.isGrounded || currentTime - this.lastGroundedTime < this.config.coyoteTime);
    const hasBufferedJump = currentTime - this.jumpBufferedTime < this.config.jumpBufferTime;
    
    if (hasBufferedJump && this.state !== 'dashing' && this.state !== 'sliding') {
      if (canJump && this.jumpsRemaining === this.config.maxJumps) {
        this.executeJump();
      } else if (this.jumpsRemaining > 0 && this.jumpsRemaining < this.config.maxJumps) {
        this.executeDoubleJump();
      }
    }

    // Handle dash input
    if (input.dash && this.canDash && this.state !== 'sliding') {
      this.executeDash(moveDir.length() > 0 ? moveDir : forward);
    }

    // Handle slide input
    if (input.crouch && this.canSlide && this.isGrounded && moveDir.length() > 0 && 
        this.state !== 'dashing' && this.getHorizontalSpeed() > 5) {
      this.executeSlide(moveDir);
    }

    // Apply gravity (modified by state)
    this.applyGravity(deltaTime);

    // Update visual effects
    this.updateVisuals(deltaTime, moveDir);

    // Sync physics body
    this.syncPhysicsBody();
  }

  private updateCooldowns(deltaTime: number): void {
    if (this.dashCooldownTimer > 0) {
      this.dashCooldownTimer -= deltaTime;
      if (this.dashCooldownTimer <= 0) {
        this.canDash = true;
      }
    }
    
    if (this.slideCooldownTimer > 0) {
      this.slideCooldownTimer -= deltaTime;
      if (this.slideCooldownTimer <= 0) {
        this.canSlide = true;
      }
    }
  }

  private updateNormalMovement(
    deltaTime: number,
    input: { forward: boolean; backward: boolean; left: boolean; right: boolean; sprint: boolean },
    moveDir: THREE.Vector3,
    forward: THREE.Vector3,
    lookDirection: THREE.Vector3,
    wallCheck: (direction: THREE.Vector3) => { hit: boolean; normal: THREE.Vector3; distance: number }
  ): void {
    const speed = input.sprint ? this.config.sprintSpeed : this.config.walkSpeed;
    
    // Different acceleration curves for ground vs air
    // Ground: instant response, Air: slightly dampened but still good
    const groundAccel = this.config.acceleration;
    const airAccel = this.config.acceleration * this.config.airControl;
    const accel = this.isGrounded ? groundAccel : airAccel;
    
    // Deceleration: quick on ground, preserve momentum in air
    const groundDecel = this.config.deceleration;
    const airDecel = this.config.deceleration * 0.2; // Much less air friction
    const decel = this.isGrounded ? groundDecel : airDecel;

    // Calculate target velocity
    this.targetVelocity.copy(moveDir).multiplyScalar(speed);

    // Use exponential interpolation for buttery smooth movement
    if (moveDir.length() > 0) {
      // Smooth acceleration with exponential curve
      const lerpFactor = 1 - Math.exp(-accel * deltaTime);
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this.targetVelocity.x, lerpFactor);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this.targetVelocity.z, lerpFactor);
    } else {
      // Smooth deceleration - feels natural
      const friction = Math.exp(-decel * deltaTime);
      this.velocity.x *= friction;
      this.velocity.z *= friction;
      
      // Snap to zero when very slow to prevent drift
      if (Math.abs(this.velocity.x) < 0.1) this.velocity.x = 0;
      if (Math.abs(this.velocity.z) < 0.1) this.velocity.z = 0;
    }

    // Momentum tracking for visual effects
    const momentumLerpSpeed = this.isGrounded ? 8 : 4;
    this.momentum.lerp(this.velocity, deltaTime * momentumLerpSpeed);

    // Check for wallrun opportunity - more generous conditions
    if (!this.isGrounded && this.canWallrun && this.body && this.body.velocity.y < 5) {
      this.checkWallrun(forward, wallCheck);
    }

    // Update state
    if (this.isGrounded) {
      if (moveDir.length() > 0) {
        this.setState(input.sprint ? 'sprinting' : 'running');
      } else {
        this.setState('idle');
      }
    } else {
      if (this.body && this.body.velocity.y > 0.5) {
        this.setState(this.jumpsRemaining < this.config.maxJumps - 1 ? 'double_jumping' : 'jumping');
      } else {
        this.setState('falling');
      }
    }
  }

  private executeJump(): void {
    if (!this.body) return;
    
    // Instantly set vertical velocity - no gradual acceleration
    this.body.velocity.y = this.config.jumpForce;
    this.jumpsRemaining--;
    this.jumpBufferedTime = 0;
    
    // Preserve and slightly boost horizontal momentum on jump
    const horizontalSpeed = Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
    if (horizontalSpeed > 1) {
      const boostFactor = 1.1; // 10% speed boost on jump
      this.velocity.x *= boostFactor;
      this.velocity.z *= boostFactor;
    }
    
    this.setState('jumping');
  }

  private executeDoubleJump(): void {
    if (!this.body) return;
    
    // Cancel any downward velocity for responsive double jump
    if (this.body.velocity.y < 0) {
      this.body.velocity.y = 0;
    }
    
    // Apply double jump force on top of any remaining upward velocity
    this.body.velocity.y += this.config.doubleJumpForce;
    this.jumpsRemaining--;
    this.jumpBufferedTime = 0;
    
    // Add directional boost during double jump for air mobility
    const horizontalSpeed = Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
    if (horizontalSpeed > 0.5) {
      // Boost in current movement direction
      const boostFactor = 1.15;
      this.velocity.x *= boostFactor;
      this.velocity.z *= boostFactor;
    }
    
    this.setState('double_jumping');
    this.callbacks.onDoubleJump?.();
  }

  private executeDash(direction: THREE.Vector3): void {
    this.dashDirection.copy(direction).normalize();
    this.dashTimer = this.config.dashDuration;
    this.canDash = false;
    this.dashCooldownTimer = this.config.dashCooldown;
    this.setState('dashing');
    
    // INSTANT max velocity in dash direction - feels punchy
    this.velocity.copy(this.dashDirection).multiplyScalar(this.config.dashSpeed);
    
    // For air dashes, slightly lift the player to feel floaty
    if (this.body) {
      if (!this.isGrounded) {
        // Air dash - cancel gravity momentarily and add slight lift
        this.body.velocity.y = Math.max(this.body.velocity.y * 0.3, 2);
      } else {
        // Ground dash - keep grounded
        this.body.velocity.y = 0;
      }
    }
    
    this.callbacks.onDash?.(this.dashDirection);
  }

  private updateDash(deltaTime: number): void {
    this.dashTimer -= deltaTime;
    
    // Calculate dash progress (0 to 1)
    const progress = 1 - (this.dashTimer / this.config.dashDuration);
    
    // Ease-out curve for smoother end
    const speedMultiplier = 1 - (progress * progress * 0.3); // Slight slowdown at end
    
    // Maintain dash velocity with smooth decay
    this.velocity.copy(this.dashDirection).multiplyScalar(this.config.dashSpeed * speedMultiplier);
    
    // Reduce gravity during dash
    if (this.body && !this.isGrounded) {
      this.body.velocity.y = Math.max(this.body.velocity.y, -2); // Cap fall speed during dash
    }
    
    if (this.dashTimer <= 0) {
      // Preserve significant momentum after dash - feels powerful
      this.velocity.multiplyScalar(0.65);
      this.setState(this.isGrounded ? 'running' : 'falling');
      
      // Refresh double jump after dash for combo potential
      if (!this.isGrounded && this.jumpsRemaining === 0) {
        this.jumpsRemaining = 1;
      }
    }
  }

  private executeSlide(direction: THREE.Vector3): void {
    this.slideDirection.copy(direction).normalize();
    this.slideTimer = this.config.slideDuration;
    this.canSlide = false;
    this.slideCooldownTimer = this.config.slideCooldown;
    this.setState('sliding');
    
    // Big speed boost on slide start
    const currentSpeed = this.getHorizontalSpeed();
    const slideSpeed = Math.max(currentSpeed * this.config.slideBoost, this.config.slideSpeed);
    this.velocity.copy(this.slideDirection).multiplyScalar(slideSpeed);
    
    // Can jump out of slide for combos
    this.jumpsRemaining = Math.max(this.jumpsRemaining, 1);
    
    this.callbacks.onSlide?.();
  }

  private updateSlide(deltaTime: number, moveDir: THREE.Vector3): void {
    this.slideTimer -= deltaTime;
    
    // Smooth friction curve - starts strong, slows down gradually
    const progress = 1 - (this.slideTimer / this.config.slideDuration);
    const friction = 0.97 - (progress * 0.05); // More friction towards end
    this.velocity.x *= friction;
    this.velocity.z *= friction;
    
    // Good steering during slide for skill expression
    if (moveDir.length() > 0) {
      const steerForce = 5; // Strong steering
      this.velocity.x += moveDir.x * steerForce * deltaTime;
      this.velocity.z += moveDir.z * steerForce * deltaTime;
    }
    
    // End slide conditions
    const tooSlow = this.getHorizontalSpeed() < 4;
    const timedOut = this.slideTimer <= 0;
    const leftGround = !this.isGrounded;
    
    if (timedOut || tooSlow || leftGround) {
      if (leftGround) {
        // Transitioned to air - keep momentum
        this.setState('falling');
      } else {
        this.setState('running');
      }
    }
  }

  private checkWallrun(
    forward: THREE.Vector3,
    wallCheck: (direction: THREE.Vector3) => { hit: boolean; normal: THREE.Vector3; distance: number }
  ): void {
    // Check left wall
    const leftDir = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const leftWall = wallCheck(leftDir);
    
    if (leftWall.hit && leftWall.distance < this.config.wallDetectionDistance) {
      this.startWallrun('left', leftWall.normal);
      return;
    }
    
    // Check right wall
    const rightDir = leftDir.clone().negate();
    const rightWall = wallCheck(rightDir);
    
    if (rightWall.hit && rightWall.distance < this.config.wallDetectionDistance) {
      this.startWallrun('right', rightWall.normal);
    }
  }

  private startWallrun(side: 'left' | 'right', normal: THREE.Vector3): void {
    this.wallrunSide = side;
    this.wallNormal.copy(normal);
    this.wallrunTimer = this.config.wallrunDuration;
    this.canWallrun = false;
    this.jumpsRemaining = 1; // Allow wall jump
    this.setState(side === 'left' ? 'wallrunning_left' : 'wallrunning_right');
    this.callbacks.onWallrunStart?.(side);
  }

  private updateWallrun(
    deltaTime: number,
    input: { jump: boolean; forward: boolean },
    lookDirection: THREE.Vector3,
    wallCheck: (direction: THREE.Vector3) => { hit: boolean; normal: THREE.Vector3; distance: number }
  ): void {
    this.wallrunTimer -= deltaTime;
    
    // Continue along wall at high speed
    const wallDir = new THREE.Vector3()
      .crossVectors(this.wallNormal, new THREE.Vector3(0, 1, 0))
      .normalize();
    
    // Determine direction based on wall side
    const moveSign = this.wallrunSide === 'left' ? 1 : -1;
    
    // Smooth acceleration along wall
    const targetWallVelocity = wallDir.clone().multiplyScalar(this.config.wallrunSpeed * moveSign);
    this.velocity.lerp(targetWallVelocity, deltaTime * 8);
    
    // Reduced gravity - player floats along wall
    if (this.body) {
      // Slight upward boost at start of wallrun
      if (this.wallrunTimer > this.config.wallrunDuration - 0.1) {
        this.body.velocity.y = 3; // Initial lift
      } else {
        // Gentle gravity
        const fallSpeed = this.body.velocity.y - this.config.wallrunGravity * deltaTime;
        this.body.velocity.y = Math.max(fallSpeed, -3); // Cap fall speed
      }
    }
    
    // Check if still on wall
    const checkDir = this.wallrunSide === 'left' 
      ? new THREE.Vector3().crossVectors(lookDirection, new THREE.Vector3(0, 1, 0)).normalize()
      : new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), lookDirection).normalize();
    
    const stillOnWall = wallCheck(checkDir);
    
    // Wall jump - ALWAYS available during wallrun
    if (input.jump) {
      this.executeWallJump();
      return;
    }
    
    // End wallrun conditions - more forgiving
    const timedOut = this.wallrunTimer <= 0;
    const leftWall = !stillOnWall.hit || stillOnWall.distance > this.config.wallDetectionDistance * 1.5;
    const hitGround = this.isGrounded;
    
    if (timedOut || leftWall || hitGround) {
      this.endWallrun();
    }
  }

  private executeWallJump(): void {
    if (!this.body) return;
    
    // Powerful jump away from wall - feels like ninja leap
    const jumpDir = this.wallNormal.clone()
      .multiplyScalar(this.config.wallJumpForce.x);
    
    // Add forward momentum in look direction
    const forward = new THREE.Vector3(0, 0, -1);
    if (this.camera) {
      forward.applyQuaternion(this.camera.quaternion);
      forward.y = 0;
      forward.normalize();
    }
    jumpDir.addScaledVector(forward, this.config.wallJumpForce.x * 0.5);
    
    // Apply velocities
    this.velocity.x = jumpDir.x;
    this.velocity.z = jumpDir.z;
    this.body.velocity.y = this.config.wallJumpForce.y;
    
    // Refresh abilities for combo potential
    this.jumpsRemaining = 1; // Allow one more jump after wall jump
    this.canDash = true;     // Refresh dash
    
    this.endWallrun();
    this.setState('jumping');
  }

  private endWallrun(): void {
    this.wallrunSide = null;
    this.callbacks.onWallrunEnd?.();
  }

  private applyGravity(deltaTime: number): void {
    if (!this.body) return;
    
    // Gravity is handled by cannon-es, but we adjust for states
    if (this.state === 'dashing') {
      // No gravity during dash
      this.body.velocity.y = Math.max(this.body.velocity.y, 0);
    }
  }

  private updateVisuals(deltaTime: number, moveDir: THREE.Vector3): void {
    const speed = this.getHorizontalSpeed();
    
    // Head bob - more pronounced at higher speeds
    if (this.isGrounded && speed > 2) {
      const bobSpeed = this.state === 'sprinting' ? 1.2 : 0.9;
      this.headBob += deltaTime * speed * bobSpeed;
    } else {
      // Gradually reduce head bob in air
      this.headBob *= 0.95;
    }
    
    // Tilt based on state - more dramatic for better feedback
    if (this.state === 'wallrunning_left') {
      this.targetTilt = -0.2; // More pronounced wallrun tilt
    } else if (this.state === 'wallrunning_right') {
      this.targetTilt = 0.2;
    } else if (this.state === 'sliding') {
      // Tilt slightly in slide direction
      this.targetTilt = this.slideDirection.x * 0.08;
    } else if (this.state === 'dashing') {
      // Slight tilt in dash direction for impact
      this.targetTilt = this.dashDirection.x * 0.05;
    } else {
      // Responsive strafe tilt
      const strafeAmount = moveDir.dot(new THREE.Vector3(1, 0, 0));
      this.targetTilt = strafeAmount * 0.05;
    }
    
    // Smooth tilt interpolation - faster for responsive feel
    const tiltSpeed = this.state === 'dashing' || this.state.includes('wallrunning') ? 15 : 12;
    this.tiltAngle = THREE.MathUtils.lerp(this.tiltAngle, this.targetTilt, deltaTime * tiltSpeed);
    
    // FOV based on speed - more dramatic changes
    if (this.state === 'dashing') {
      this.targetFovMultiplier = 1.2;  // Big FOV punch on dash
    } else if (this.state === 'sliding') {
      this.targetFovMultiplier = 1.12;
    } else if (this.state === 'sprinting') {
      this.targetFovMultiplier = 1.1;
    } else if (this.state.includes('wallrunning')) {
      this.targetFovMultiplier = 1.08;
    } else if (speed > 20) {
      this.targetFovMultiplier = 1.06;
    } else {
      this.targetFovMultiplier = 1.0;
    }
    
    // Fast FOV transitions for snappy feel
    const fovSpeed = this.state === 'dashing' ? 15 : 10;
    this.fovMultiplier = THREE.MathUtils.lerp(this.fovMultiplier, this.targetFovMultiplier, deltaTime * fovSpeed);
  }

  private getHorizontalSpeed(): number {
    return Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
  }

  private syncPhysicsBody(): void {
    if (!this.body) return;
    
    // Apply velocity to physics body
    this.body.velocity.x = this.velocity.x;
    this.body.velocity.z = this.velocity.z;
  }

  // Ability state getters for UI
  canUseDash(): boolean {
    return this.canDash;
  }

  canUseSlide(): boolean {
    return this.canSlide && this.isGrounded;
  }

  getDashCooldownProgress(): number {
    return 1 - (this.dashCooldownTimer / this.config.dashCooldown);
  }

  getSlideCooldownProgress(): number {
    return 1 - (this.slideCooldownTimer / this.config.slideCooldown);
  }

  getJumpsRemaining(): number {
    return this.jumpsRemaining;
  }

  reset(): void {
    this.state = 'idle';
    this.velocity.set(0, 0, 0);
    this.momentum.set(0, 0, 0);
    this.jumpsRemaining = this.config.maxJumps;
    this.isGrounded = false;
    this.canDash = true;
    this.canSlide = true;
    this.canWallrun = true;
    this.dashCooldownTimer = 0;
    this.slideCooldownTimer = 0;
    this.wallrunSide = null;
    this.headBob = 0;
    this.tiltAngle = 0;
    this.fovMultiplier = 1;
  }
}
