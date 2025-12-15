export class TimeManager {
  private lastTime: number = 0;
  private deltaTime: number = 0;
  private totalTime: number = 0;
  private frameCount: number = 0;
  private fps: number = 0;
  private fpsUpdateInterval: number = 500;
  private lastFpsUpdate: number = 0;
  private frameCountSinceLastFps: number = 0;
  private maxDeltaTime: number = 0.1; // Cap delta time to prevent physics explosions
  private timeScale: number = 1;
  private isPaused: boolean = false;

  constructor() {
    this.lastTime = performance.now();
    this.lastFpsUpdate = this.lastTime;
  }

  update(): number {
    const currentTime = performance.now();
    const rawDeltaTime = (currentTime - this.lastTime) / 1000;
    
    // Cap delta time
    this.deltaTime = Math.min(rawDeltaTime, this.maxDeltaTime);
    
    // Apply time scale and pause
    if (this.isPaused) {
      this.deltaTime = 0;
    } else {
      this.deltaTime *= this.timeScale;
    }
    
    this.lastTime = currentTime;
    this.totalTime += this.deltaTime;
    this.frameCount++;
    this.frameCountSinceLastFps++;

    // Update FPS counter
    if (currentTime - this.lastFpsUpdate >= this.fpsUpdateInterval) {
      this.fps = Math.round((this.frameCountSinceLastFps * 1000) / (currentTime - this.lastFpsUpdate));
      this.lastFpsUpdate = currentTime;
      this.frameCountSinceLastFps = 0;
    }

    return this.deltaTime;
  }

  getDeltaTime(): number {
    return this.deltaTime;
  }

  getTotalTime(): number {
    return this.totalTime;
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  getFPS(): number {
    return this.fps;
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0, scale);
  }

  getTimeScale(): number {
    return this.timeScale;
  }

  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
  }

  getIsPaused(): boolean {
    return this.isPaused;
  }

  reset(): void {
    this.lastTime = performance.now();
    this.deltaTime = 0;
    this.totalTime = 0;
    this.frameCount = 0;
    this.isPaused = false;
    this.timeScale = 1;
  }
}

