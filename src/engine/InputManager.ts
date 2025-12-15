import { InputState } from '../types';

export class InputManager {
  private state: InputState;
  private canvas: HTMLCanvasElement;
  private isPointerLocked: boolean = false;
  private onPointerLockChange: ((locked: boolean) => void) | null = null;
  private sensitivity: number = 1;
  
  // Accumulated mouse movement (reset after read)
  private accumulatedMouseX: number = 0;
  private accumulatedMouseY: number = 0;
  
  // Previous state for just-pressed detection
  private previousState: InputState;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.state = this.createEmptyState();
    this.previousState = this.createEmptyState();
    this.setupEventListeners();
  }

  private createEmptyState(): InputState {
    return {
      forward: false,
      backward: false,
      left: false,
      right: false,
      jump: false,
      sprint: false,
      crouch: false,
      dash: false,
      fire: false,
      reload: false,
      melee: false,
      weapon1: false,
      weapon2: false,
      pause: false,
      mute: false,
      mouseDeltaX: 0,
      mouseDeltaY: 0
    };
  }

  private setupEventListeners(): void {
    // Keyboard events
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    
    // Mouse events
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    
    // Pointer lock events
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    
    // Prevent context menu on right click
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    // Prevent default for game keys
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyC', 'KeyV'].includes(event.code)) {
      event.preventDefault();
    }
    
    this.updateKeyState(event.code, true);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.updateKeyState(event.code, false);
  };

  private updateKeyState(code: string, pressed: boolean): void {
    switch (code) {
      // Movement
      case 'KeyW': this.state.forward = pressed; break;
      case 'KeyS': this.state.backward = pressed; break;
      case 'KeyA': this.state.left = pressed; break;
      case 'KeyD': this.state.right = pressed; break;
      case 'Space': this.state.jump = pressed; break;
      
      // Sprint & Dash (Shift)
      case 'ShiftLeft':
      case 'ShiftRight': 
        this.state.sprint = pressed;
        // Dash is triggered when sprint + direction
        break;
      
      // Crouch/Slide (Ctrl or C)
      case 'ControlLeft':
      case 'ControlRight':
      case 'KeyC':
        this.state.crouch = pressed;
        break;
      
      // Quick Melee (V)
      case 'KeyV':
        this.state.melee = pressed;
        break;
      
      // Dash (Q or E as alternatives)
      case 'KeyQ':
      case 'KeyE':
        this.state.dash = pressed;
        break;
      
      // Weapon controls
      case 'KeyR': this.state.reload = pressed; break;
      case 'Digit1': this.state.weapon1 = pressed; break;
      case 'Digit2': this.state.weapon2 = pressed; break;
      
      // System
      case 'Escape': this.state.pause = pressed; break;
      case 'KeyM': this.state.mute = pressed; break;
      
      // Test mode
      case 'KeyK': 
        if (pressed && this.isTestMode()) {
          window.dispatchEvent(new CustomEvent('testKillPlayer'));
        }
        break;
    }
  }

  private isTestMode(): boolean {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('test') === '1';
  }

  private handleMouseMove = (event: MouseEvent): void => {
    if (this.isPointerLocked) {
      this.accumulatedMouseX += event.movementX * this.sensitivity;
      this.accumulatedMouseY += event.movementY * this.sensitivity;
    }
  };

  private handleMouseDown = (event: MouseEvent): void => {
    if (event.button === 0) { // Left click - fire
      this.state.fire = true;
    } else if (event.button === 2) { // Right click - could be aim or alt fire
      // Reserved for future use
    }
  };

  private handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.state.fire = false;
    }
  };

  private handlePointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
    if (this.onPointerLockChange) {
      this.onPointerLockChange(this.isPointerLocked);
    }
    
    // Reset input state when pointer lock changes
    if (!this.isPointerLocked) {
      this.state = this.createEmptyState();
    }
  };

  private handlePointerLockError = (): void => {
    console.warn('Pointer lock error');
  };

  requestPointerLock(): void {
    this.canvas.requestPointerLock();
  }

  exitPointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  getIsPointerLocked(): boolean {
    return this.isPointerLocked;
  }

  setPointerLockCallback(callback: (locked: boolean) => void): void {
    this.onPointerLockChange = callback;
  }

  setSensitivity(sensitivity: number): void {
    this.sensitivity = sensitivity;
  }

  getState(): InputState {
    // Copy state and include accumulated mouse movement
    const currentState = { ...this.state };
    currentState.mouseDeltaX = this.accumulatedMouseX;
    currentState.mouseDeltaY = this.accumulatedMouseY;
    
    // Reset accumulated mouse movement
    this.accumulatedMouseX = 0;
    this.accumulatedMouseY = 0;
    
    return currentState;
  }

  wasJustPressed(key: keyof InputState): boolean {
    const current = this.state[key];
    const previous = this.previousState[key];
    return Boolean(current) && !Boolean(previous);
  }

  updatePreviousState(): void {
    this.previousState = { ...this.state };
  }

  resetState(): void {
    this.state = this.createEmptyState();
    this.accumulatedMouseX = 0;
    this.accumulatedMouseY = 0;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
  }
}
