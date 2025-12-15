import * as THREE from 'three';

// Custom bloom effect using render targets
export class PostProcessing {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  
  // Render targets
  private renderTargetA: THREE.WebGLRenderTarget;
  private renderTargetB: THREE.WebGLRenderTarget;
  private renderTargetBright: THREE.WebGLRenderTarget;
  
  // Full screen quad
  private quad: THREE.Mesh;
  private quadScene: THREE.Scene;
  private quadCamera: THREE.OrthographicCamera;
  
  // Shaders
  private brightPassMaterial: THREE.ShaderMaterial;
  private blurMaterialH: THREE.ShaderMaterial;
  private blurMaterialV: THREE.ShaderMaterial;
  private compositeMaterial: THREE.ShaderMaterial;
  
  // Settings
  private enabled: boolean = true;
  private bloomStrength: number = 0.5;
  private bloomThreshold: number = 0.8;
  private chromaticAberration: number = 0.002;
  private vignette: number = 0.4;
  
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    // Create render targets
    this.renderTargetA = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    
    this.renderTargetB = new THREE.WebGLRenderTarget(width / 2, height / 2, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    
    this.renderTargetBright = new THREE.WebGLRenderTarget(width / 4, height / 4, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    
    // Create quad for post processing
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    
    const quadGeometry = new THREE.PlaneGeometry(2, 2);
    
    // Bright pass shader
    this.brightPassMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        threshold: { value: this.bloomThreshold }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float threshold;
        varying vec2 vUv;
        
        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          float brightness = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
          if (brightness > threshold) {
            gl_FragColor = color;
          } else {
            gl_FragColor = vec4(0.0);
          }
        }
      `
    });
    
    // Horizontal blur shader
    this.blurMaterialH = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2(width / 4, height / 4) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        varying vec2 vUv;
        
        void main() {
          vec2 texelSize = 1.0 / resolution;
          vec4 color = vec4(0.0);
          
          float weights[5];
          weights[0] = 0.227027;
          weights[1] = 0.1945946;
          weights[2] = 0.1216216;
          weights[3] = 0.054054;
          weights[4] = 0.016216;
          
          color += texture2D(tDiffuse, vUv) * weights[0];
          
          for (int i = 1; i < 5; i++) {
            color += texture2D(tDiffuse, vUv + vec2(texelSize.x * float(i), 0.0)) * weights[i];
            color += texture2D(tDiffuse, vUv - vec2(texelSize.x * float(i), 0.0)) * weights[i];
          }
          
          gl_FragColor = color;
        }
      `
    });
    
    // Vertical blur shader
    this.blurMaterialV = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2(width / 4, height / 4) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        varying vec2 vUv;
        
        void main() {
          vec2 texelSize = 1.0 / resolution;
          vec4 color = vec4(0.0);
          
          float weights[5];
          weights[0] = 0.227027;
          weights[1] = 0.1945946;
          weights[2] = 0.1216216;
          weights[3] = 0.054054;
          weights[4] = 0.016216;
          
          color += texture2D(tDiffuse, vUv) * weights[0];
          
          for (int i = 1; i < 5; i++) {
            color += texture2D(tDiffuse, vUv + vec2(0.0, texelSize.y * float(i))) * weights[i];
            color += texture2D(tDiffuse, vUv - vec2(0.0, texelSize.y * float(i))) * weights[i];
          }
          
          gl_FragColor = color;
        }
      `
    });
    
    // Composite shader with bloom, chromatic aberration, and vignette
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        bloomStrength: { value: this.bloomStrength },
        chromaticAberration: { value: this.chromaticAberration },
        vignette: { value: this.vignette },
        time: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform float bloomStrength;
        uniform float chromaticAberration;
        uniform float vignette;
        uniform float time;
        varying vec2 vUv;
        
        void main() {
          vec2 uv = vUv;
          
          // Chromatic aberration
          vec2 direction = uv - vec2(0.5);
          float dist = length(direction);
          vec2 offset = direction * dist * chromaticAberration;
          
          float r = texture2D(tDiffuse, uv + offset).r;
          float g = texture2D(tDiffuse, uv).g;
          float b = texture2D(tDiffuse, uv - offset).b;
          
          vec3 color = vec3(r, g, b);
          
          // Add bloom
          vec3 bloom = texture2D(tBloom, uv).rgb;
          color += bloom * bloomStrength;
          
          // Vignette
          float vig = 1.0 - smoothstep(0.5, 1.2, dist * vignette * 2.0);
          color *= vig;
          
          // Slight color grading
          color = pow(color, vec3(0.95)); // Slight contrast boost
          
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });
    
    this.quad = new THREE.Mesh(quadGeometry, this.compositeMaterial);
    this.quadScene.add(this.quad);
    
    // Handle resize
    window.addEventListener('resize', () => this.onResize());
  }

  private onResize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    this.renderTargetA.setSize(width, height);
    this.renderTargetB.setSize(width / 2, height / 2);
    this.renderTargetBright.setSize(width / 4, height / 4);
    
    this.blurMaterialH.uniforms.resolution.value.set(width / 4, height / 4);
    this.blurMaterialV.uniforms.resolution.value.set(width / 4, height / 4);
  }

  render(time: number): void {
    if (!this.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    
    // Step 1: Render scene to target A
    this.renderer.setRenderTarget(this.renderTargetA);
    this.renderer.render(this.scene, this.camera);
    
    // Step 2: Extract bright areas
    this.quad.material = this.brightPassMaterial;
    this.brightPassMaterial.uniforms.tDiffuse.value = this.renderTargetA.texture;
    this.renderer.setRenderTarget(this.renderTargetBright);
    this.renderer.render(this.quadScene, this.quadCamera);
    
    // Step 3: Horizontal blur
    this.quad.material = this.blurMaterialH;
    this.blurMaterialH.uniforms.tDiffuse.value = this.renderTargetBright.texture;
    this.renderer.setRenderTarget(this.renderTargetB);
    this.renderer.render(this.quadScene, this.quadCamera);
    
    // Step 4: Vertical blur
    this.quad.material = this.blurMaterialV;
    this.blurMaterialV.uniforms.tDiffuse.value = this.renderTargetB.texture;
    this.renderer.setRenderTarget(this.renderTargetBright);
    this.renderer.render(this.quadScene, this.quadCamera);
    
    // Step 5: Composite
    this.quad.material = this.compositeMaterial;
    this.compositeMaterial.uniforms.tDiffuse.value = this.renderTargetA.texture;
    this.compositeMaterial.uniforms.tBloom.value = this.renderTargetBright.texture;
    this.compositeMaterial.uniforms.time.value = time;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setBloomStrength(strength: number): void {
    this.bloomStrength = strength;
    this.compositeMaterial.uniforms.bloomStrength.value = strength;
  }

  setBloomThreshold(threshold: number): void {
    this.bloomThreshold = threshold;
    this.brightPassMaterial.uniforms.threshold.value = threshold;
  }

  setChromaticAberration(amount: number): void {
    this.chromaticAberration = amount;
    this.compositeMaterial.uniforms.chromaticAberration.value = amount;
  }

  setVignette(amount: number): void {
    this.vignette = amount;
    this.compositeMaterial.uniforms.vignette.value = amount;
  }

  applyGraphicsQuality(quality: 'low' | 'medium' | 'high'): void {
    switch (quality) {
      case 'low':
        this.setEnabled(false);
        break;
      case 'medium':
        this.setEnabled(true);
        this.setBloomStrength(0.3);
        this.setChromaticAberration(0.001);
        this.setVignette(0.3);
        break;
      case 'high':
        this.setEnabled(true);
        this.setBloomStrength(0.6);
        this.setChromaticAberration(0.003);
        this.setVignette(0.5);
        break;
    }
  }

  destroy(): void {
    this.renderTargetA.dispose();
    this.renderTargetB.dispose();
    this.renderTargetBright.dispose();
    this.brightPassMaterial.dispose();
    this.blurMaterialH.dispose();
    this.blurMaterialV.dispose();
    this.compositeMaterial.dispose();
  }
}

