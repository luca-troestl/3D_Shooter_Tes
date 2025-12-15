import * as THREE from 'three';
import { GameSettings } from '../types';

export class RenderEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private screenShakeIntensity: number = 0;
  private screenShakeDecay: number = 10;
  private originalCameraPosition: THREE.Vector3 = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    
    // Initialize renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping; // No tone mapping for cartoon look
    this.renderer.toneMappingExposure = 1.2;

    // Initialize scene
    this.scene = new THREE.Scene();
    // Background will be set by Arena's skybox
    this.scene.background = new THREE.Color(0x87CEEB); // Light sky blue default
    // Cartoon-style fog - lighter and further away
    this.scene.fog = new THREE.Fog(0x87CEEB, 50, 120);

    // Initialize camera
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 1.7, 0);

    // Handle resize
    window.addEventListener('resize', this.onResize.bind(this));
  }

  private onResize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  getScene(): THREE.Scene {
    return this.scene;
  }

  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  setFOV(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  applyGraphicsSettings(settings: GameSettings): void {
    switch (settings.graphics) {
      case 'low':
        this.renderer.shadowMap.enabled = false;
        this.renderer.setPixelRatio(1);
        if (this.scene.fog) {
          (this.scene.fog as THREE.Fog).near = 40;
          (this.scene.fog as THREE.Fog).far = 80;
        }
        break;
      case 'medium':
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        if (this.scene.fog) {
          (this.scene.fog as THREE.Fog).near = 50;
          (this.scene.fog as THREE.Fog).far = 120;
        }
        break;
      case 'high':
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        if (this.scene.fog) {
          (this.scene.fog as THREE.Fog).near = 60;
          (this.scene.fog as THREE.Fog).far = 150;
        }
        break;
    }

    this.setFOV(settings.fov);
    
    // Force shadow map update
    this.renderer.shadowMap.needsUpdate = true;
  }

  addScreenShake(intensity: number): void {
    this.screenShakeIntensity = Math.max(this.screenShakeIntensity, intensity);
  }

  updateScreenShake(deltaTime: number): void {
    if (this.screenShakeIntensity > 0) {
      const shakeX = (Math.random() - 0.5) * this.screenShakeIntensity * 0.1;
      const shakeY = (Math.random() - 0.5) * this.screenShakeIntensity * 0.1;
      
      this.camera.position.x += shakeX;
      this.camera.position.y += shakeY;
      
      this.screenShakeIntensity -= this.screenShakeDecay * deltaTime;
      if (this.screenShakeIntensity < 0) {
        this.screenShakeIntensity = 0;
      }
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  clearScene(): void {
    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      this.scene.remove(child);
      if ((child as THREE.Mesh).geometry) {
        (child as THREE.Mesh).geometry.dispose();
      }
      if ((child as THREE.Mesh).material) {
        const material = (child as THREE.Mesh).material;
        if (Array.isArray(material)) {
          material.forEach(m => m.dispose());
        } else {
          material.dispose();
        }
      }
    }
  }

  destroy(): void {
    window.removeEventListener('resize', this.onResize.bind(this));
    this.clearScene();
    this.renderer.dispose();
  }
}

