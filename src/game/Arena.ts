import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Arena {
  private scene: THREE.Scene;
  private world: CANNON.World;
  private meshes: THREE.Mesh[] = [];
  private bodies: CANNON.Body[] = [];
  private lights: THREE.Light[] = [];
  private animatedObjects: { mesh: THREE.Object3D; animation: (time: number) => void }[] = [];
  
  // Arena dimensions
  private width: number = 70;
  private depth: number = 70;
  private wallHeight: number = 12;

  // Cartoon color palette
  private colors = {
    sky: 0x87CEEB,
    grass: 0x7CCD7C,
    grassDark: 0x5CB85C,
    platform: 0xFFE135,
    platformAlt: 0xFF6B6B,
    wall: 0x4ECDC4,
    wallAlt: 0xA855F7,
    accent: 0xFF9F43,
    pink: 0xFF6B9D,
    blue: 0x3498DB,
    white: 0xFFFFFF,
    shadow: 0x2C3E50
  };

  constructor(scene: THREE.Scene, world: CANNON.World) {
    this.scene = scene;
    this.world = world;
    this.createArena();
  }

  private createArena(): void {
    this.createSkybox();
    this.createFloor();
    this.createWalls();
    this.createCover();
    this.createRamps();
    this.createPlatforms();
    this.createWallrunSurfaces();
    this.createDecorations();
    this.createLights();
    this.createFloatingElements();
  }

  private createSkybox(): void {
    // Gradient sky with cartoon clouds feel
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    
    // Sky gradient - vibrant and cheerful
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#87CEEB');    // Light sky blue
    gradient.addColorStop(0.3, '#B4E4FF');  // Lighter blue
    gradient.addColorStop(0.6, '#FFE4B5');  // Warm horizon
    gradient.addColorStop(1, '#FFB6C1');    // Pink sunset
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
    
    // Add some cartoon clouds
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    this.drawCartoonCloud(ctx, 100, 80, 60);
    this.drawCartoonCloud(ctx, 300, 120, 80);
    this.drawCartoonCloud(ctx, 450, 60, 50);
    
    const texture = new THREE.CanvasTexture(canvas);
    this.scene.background = texture;
  }

  private drawCartoonCloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.beginPath();
    ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
    ctx.arc(x + size * 0.4, y - size * 0.1, size * 0.4, 0, Math.PI * 2);
    ctx.arc(x + size * 0.8, y, size * 0.35, 0, Math.PI * 2);
    ctx.arc(x + size * 0.3, y + size * 0.2, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private createFloor(): void {
    // Colorful checkered floor with cartoon style
    const floorGeometry = new THREE.PlaneGeometry(this.width, this.depth, 1, 1);
    
    // Create checkered texture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    
    const tileSize = 64;
    for (let x = 0; x < 512; x += tileSize) {
      for (let y = 0; y < 512; y += tileSize) {
        const isLight = ((x / tileSize) + (y / tileSize)) % 2 === 0;
        ctx.fillStyle = isLight ? '#7CCD7C' : '#5CB85C';
        ctx.fillRect(x, y, tileSize, tileSize);
        
        // Add subtle outline for cartoon effect
        ctx.strokeStyle = '#4A9F4A';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      }
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(8, 8);
    
    const floorMaterial = new THREE.MeshToonMaterial({
      map: texture,
      color: 0xFFFFFF
    });
    
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.meshes.push(floor);

    // Physics floor
    const floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: new CANNON.Material({ friction: 0.8, restitution: 0.1 })
    });
    floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floorBody);
    this.bodies.push(floorBody);
  }

  private createWalls(): void {
    const wallColors = [this.colors.wall, this.colors.wallAlt, this.colors.pink, this.colors.blue];
    
    const walls = [
      { pos: [0, this.wallHeight / 2, -this.depth / 2], size: [this.width, this.wallHeight, 1], colorIdx: 0 },
      { pos: [0, this.wallHeight / 2, this.depth / 2], size: [this.width, this.wallHeight, 1], colorIdx: 1 },
      { pos: [-this.width / 2, this.wallHeight / 2, 0], size: [1, this.wallHeight, this.depth], colorIdx: 2 },
      { pos: [this.width / 2, this.wallHeight / 2, 0], size: [1, this.wallHeight, this.depth], colorIdx: 3 }
    ];

    walls.forEach((wall) => {
      // Main wall with cartoon material
      const geometry = new THREE.BoxGeometry(wall.size[0], wall.size[1], wall.size[2]);
      const material = new THREE.MeshToonMaterial({
        color: wallColors[wall.colorIdx]
      });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(wall.pos[0], wall.pos[1], wall.pos[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.meshes.push(mesh);

      // Add cartoon outline effect
      const outlineMaterial = new THREE.MeshBasicMaterial({
        color: 0x2C3E50,
        side: THREE.BackSide
      });
      const outlineMesh = new THREE.Mesh(geometry.clone(), outlineMaterial);
      outlineMesh.position.copy(mesh.position);
      outlineMesh.scale.multiplyScalar(1.03);
      this.scene.add(outlineMesh);
      this.meshes.push(outlineMesh);

      // Physics wall
      const body = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(new CANNON.Vec3(wall.size[0] / 2, wall.size[1] / 2, wall.size[2] / 2)),
        position: new CANNON.Vec3(wall.pos[0], wall.pos[1], wall.pos[2])
      });
      this.world.addBody(body);
      this.bodies.push(body);
    });

    // Add decorative stripes on walls
    this.addWallDecorations();
  }

  private addWallDecorations(): void {
    // Colorful stripes along walls
    const stripeColors = [0xFFE135, 0xFF6B6B, 0xFFFFFF];
    
    const stripes = [
      { pos: [0, 2, -this.depth / 2 + 0.6], size: [this.width - 4, 0.8, 0.1] },
      { pos: [0, 5, -this.depth / 2 + 0.6], size: [this.width - 4, 0.5, 0.1] },
      { pos: [0, 8, -this.depth / 2 + 0.6], size: [this.width - 4, 0.8, 0.1] },
    ];

    stripes.forEach((stripe, i) => {
      const geometry = new THREE.BoxGeometry(stripe.size[0], stripe.size[1], stripe.size[2]);
      const material = new THREE.MeshToonMaterial({
        color: stripeColors[i % stripeColors.length]
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(stripe.pos[0], stripe.pos[1], stripe.pos[2]);
      this.scene.add(mesh);
      this.meshes.push(mesh);

      // Mirror on opposite wall
      const mirror = mesh.clone();
      mirror.position.z = this.depth / 2 - 0.6;
      this.scene.add(mirror);
      this.meshes.push(mirror);
    });
  }

  private createCover(): void {
    const coverPositions = [
      { pos: [-14, 1.75, -14], size: [4, 3.5, 4], color: this.colors.platform },
      { pos: [14, 1.75, -14], size: [4, 3.5, 4], color: this.colors.platformAlt },
      { pos: [-14, 1.75, 14], size: [4, 3.5, 4], color: this.colors.pink },
      { pos: [14, 1.75, 14], size: [4, 3.5, 4], color: this.colors.blue },
      { pos: [0, 2, -20], size: [8, 4, 2], color: this.colors.accent },
      { pos: [0, 2, 20], size: [8, 4, 2], color: this.colors.wall },
      { pos: [-20, 1.75, 0], size: [2, 3.5, 8], color: this.colors.wallAlt },
      { pos: [20, 1.75, 0], size: [2, 3.5, 8], color: this.colors.platform },
      // Center pillars
      { pos: [-7, 3, 0], size: [3, 6, 3], color: this.colors.platformAlt },
      { pos: [7, 3, 0], size: [3, 6, 3], color: this.colors.platform }
    ];

    coverPositions.forEach((cover) => {
      this.createCartoonBox(
        new THREE.Vector3(cover.pos[0], cover.pos[1], cover.pos[2]),
        new THREE.Vector3(cover.size[0], cover.size[1], cover.size[2]),
        cover.color,
        true
      );
    });
  }

  private createCartoonBox(
    position: THREE.Vector3, 
    size: THREE.Vector3, 
    color: number, 
    hasPhysics: boolean = true
  ): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
    const material = new THREE.MeshToonMaterial({ color });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.meshes.push(mesh);

    // Cartoon outline
    const outlineGeometry = new THREE.BoxGeometry(size.x + 0.15, size.y + 0.15, size.z + 0.15);
    const outlineMaterial = new THREE.MeshBasicMaterial({
      color: 0x2C3E50,
      side: THREE.BackSide
    });
    const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
    outline.position.copy(position);
    this.scene.add(outline);
    this.meshes.push(outline);

    // Add highlight on top
    const highlightGeometry = new THREE.BoxGeometry(size.x * 0.8, 0.1, size.z * 0.8);
    const highlightMaterial = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.3
    });
    const highlight = new THREE.Mesh(highlightGeometry, highlightMaterial);
    highlight.position.set(position.x, position.y + size.y / 2 + 0.05, position.z);
    this.scene.add(highlight);
    this.meshes.push(highlight);

    if (hasPhysics) {
      const body = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(new CANNON.Vec3(size.x / 2, size.y / 2, size.z / 2)),
        position: new CANNON.Vec3(position.x, position.y, position.z)
      });
      this.world.addBody(body);
      this.bodies.push(body);
    }

    return mesh;
  }

  private createRamps(): void {
    const ramps = [
      { pos: [-24, 1.5, -24], rotation: Math.PI / 4, color: this.colors.accent },
      { pos: [24, 1.5, -24], rotation: -Math.PI / 4, color: this.colors.pink },
      { pos: [-24, 1.5, 24], rotation: 3 * Math.PI / 4, color: this.colors.blue },
      { pos: [24, 1.5, 24], rotation: -3 * Math.PI / 4, color: this.colors.wall }
    ];

    ramps.forEach(ramp => {
      const geometry = new THREE.BoxGeometry(6, 0.8, 10);
      const material = new THREE.MeshToonMaterial({ color: ramp.color });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(ramp.pos[0], ramp.pos[1], ramp.pos[2]);
      mesh.rotation.y = ramp.rotation;
      mesh.rotation.x = -0.3;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.meshes.push(mesh);

      // Outline
      const outlineGeometry = new THREE.BoxGeometry(6.2, 1, 10.2);
      const outlineMaterial = new THREE.MeshBasicMaterial({
        color: 0x2C3E50,
        side: THREE.BackSide
      });
      const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
      outline.position.copy(mesh.position);
      outline.rotation.copy(mesh.rotation);
      this.scene.add(outline);
      this.meshes.push(outline);

      // Stripe decoration
      const stripeGeometry = new THREE.BoxGeometry(1, 0.85, 9.5);
      const stripeMaterial = new THREE.MeshToonMaterial({ color: 0xFFFFFF });
      
      [-1.5, 1.5].forEach(offset => {
        const stripe = new THREE.Mesh(stripeGeometry, stripeMaterial);
        stripe.position.copy(mesh.position);
        stripe.position.x += Math.cos(ramp.rotation) * offset;
        stripe.position.z += Math.sin(ramp.rotation) * offset;
        stripe.position.y += 0.05;
        stripe.rotation.copy(mesh.rotation);
        this.scene.add(stripe);
        this.meshes.push(stripe);
      });

      // Physics
      const body = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(new CANNON.Vec3(3, 0.4, 5)),
        position: new CANNON.Vec3(ramp.pos[0], ramp.pos[1], ramp.pos[2])
      });
      body.quaternion.setFromEuler(-0.3, ramp.rotation, 0);
      this.world.addBody(body);
      this.bodies.push(body);
    });
  }

  private createPlatforms(): void {
    const platforms = [
      { pos: [-24, 4, -24], size: [6, 0.8, 6], color: this.colors.platform },
      { pos: [24, 4, -24], size: [6, 0.8, 6], color: this.colors.platformAlt },
      { pos: [-24, 4, 24], size: [6, 0.8, 6], color: this.colors.pink },
      { pos: [24, 4, 24], size: [6, 0.8, 6], color: this.colors.blue },
      { pos: [0, 3, 0], size: [10, 0.8, 10], color: this.colors.accent } // Center platform
    ];

    platforms.forEach((platform, index) => {
      const mesh = this.createCartoonBox(
        new THREE.Vector3(platform.pos[0], platform.pos[1], platform.pos[2]),
        new THREE.Vector3(platform.size[0], platform.size[1], platform.size[2]),
        platform.color
      );

      // Add bouncing animation to corner platforms
      if (index < 4) {
        this.animatedObjects.push({
          mesh,
          animation: (time: number) => {
            mesh.position.y = platform.pos[1] + Math.sin(time * 2 + index) * 0.1;
          }
        });
      }
    });

    // Add jump pads
    this.createJumpPads();
  }

  private createJumpPads(): void {
    const padPositions = [
      { pos: [-24, 0.3, 0], color: this.colors.platform },
      { pos: [24, 0.3, 0], color: this.colors.platformAlt },
      { pos: [0, 0.3, -24], color: this.colors.pink },
      { pos: [0, 0.3, 24], color: this.colors.blue }
    ];

    padPositions.forEach((pad, index) => {
      // Base
      const baseGeometry = new THREE.CylinderGeometry(2, 2.2, 0.5, 8);
      const baseMaterial = new THREE.MeshToonMaterial({ color: pad.color });
      const base = new THREE.Mesh(baseGeometry, baseMaterial);
      base.position.set(pad.pos[0], pad.pos[1], pad.pos[2]);
      base.castShadow = true;
      this.scene.add(base);
      this.meshes.push(base);

      // Glowing top
      const topGeometry = new THREE.CylinderGeometry(1.5, 1.5, 0.2, 8);
      const topMaterial = new THREE.MeshBasicMaterial({ 
        color: 0xFFFFFF,
        transparent: true,
        opacity: 0.8
      });
      const top = new THREE.Mesh(topGeometry, topMaterial);
      top.position.set(pad.pos[0], pad.pos[1] + 0.35, pad.pos[2]);
      this.scene.add(top);
      this.meshes.push(top);

      // Animate glow
      this.animatedObjects.push({
        mesh: top,
        animation: (time: number) => {
          top.scale.setScalar(1 + Math.sin(time * 4 + index) * 0.1);
          (top.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(time * 4) * 0.2;
        }
      });

      // Arrow indicators
      const arrowGeometry = new THREE.ConeGeometry(0.5, 1, 4);
      const arrowMaterial = new THREE.MeshToonMaterial({ color: 0xFFFFFF });
      const arrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
      arrow.position.set(pad.pos[0], pad.pos[1] + 1.5, pad.pos[2]);
      this.scene.add(arrow);
      this.meshes.push(arrow);

      this.animatedObjects.push({
        mesh: arrow,
        animation: (time: number) => {
          arrow.position.y = pad.pos[1] + 1.5 + Math.sin(time * 3) * 0.3;
        }
      });
    });
  }

  private createWallrunSurfaces(): void {
    const surfaces = [
      { pos: [-12, 4, -this.depth / 2 + 1.5], size: [18, 6, 1], color: this.colors.wall },
      { pos: [12, 4, -this.depth / 2 + 1.5], size: [18, 6, 1], color: this.colors.wallAlt },
      { pos: [-12, 4, this.depth / 2 - 1.5], size: [18, 6, 1], color: this.colors.pink },
      { pos: [12, 4, this.depth / 2 - 1.5], size: [18, 6, 1], color: this.colors.blue }
    ];

    surfaces.forEach((surface, index) => {
      const geometry = new THREE.BoxGeometry(surface.size[0], surface.size[1], surface.size[2]);
      const material = new THREE.MeshToonMaterial({ color: surface.color });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(surface.pos[0], surface.pos[1], surface.pos[2]);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.meshes.push(mesh);

      // Arrows indicating wallrun direction
      const arrowCount = 4;
      for (let i = 0; i < arrowCount; i++) {
        const arrowGeometry = new THREE.ConeGeometry(0.3, 0.8, 3);
        const arrowMaterial = new THREE.MeshBasicMaterial({ 
          color: 0xFFFFFF,
          transparent: true,
          opacity: 0.7
        });
        const arrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
        arrow.rotation.z = Math.PI / 2 * (index % 2 === 0 ? 1 : -1);
        arrow.position.set(
          surface.pos[0] - 6 + i * 4,
          surface.pos[1],
          surface.pos[2] + (surface.pos[2] > 0 ? -0.6 : 0.6)
        );
        this.scene.add(arrow);
        this.meshes.push(arrow);

        this.animatedObjects.push({
          mesh: arrow,
          animation: (time: number) => {
            (arrow.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(time * 3 + i) * 0.3;
          }
        });
      }
    });
  }

  private createDecorations(): void {
    // Floating coins/stars
    const starPositions = [
      { pos: [-10, 5, -10], color: this.colors.platform },
      { pos: [10, 5, -10], color: this.colors.platformAlt },
      { pos: [-10, 5, 10], color: this.colors.pink },
      { pos: [10, 5, 10], color: this.colors.blue },
      { pos: [0, 6, 0], color: this.colors.accent }
    ];

    starPositions.forEach((star, index) => {
      const geometry = new THREE.OctahedronGeometry(0.6);
      const material = new THREE.MeshToonMaterial({ color: star.color });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(star.pos[0], star.pos[1], star.pos[2]);
      this.scene.add(mesh);
      this.meshes.push(mesh);

      this.animatedObjects.push({
        mesh,
        animation: (time: number) => {
          mesh.rotation.y = time * 2;
          mesh.rotation.x = Math.sin(time) * 0.3;
          mesh.position.y = star.pos[1] + Math.sin(time * 1.5 + index) * 0.3;
        }
      });
    });

    // Ground decorations - flowers/plants
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const radius = 28 + Math.random() * 4;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      
      this.createCartoonFlower(x, z);
    }
  }

  private createCartoonFlower(x: number, z: number): void {
    const colors = [this.colors.pink, this.colors.platform, this.colors.platformAlt, this.colors.accent];
    const color = colors[Math.floor(Math.random() * colors.length)];
    
    // Stem
    const stemGeometry = new THREE.CylinderGeometry(0.08, 0.1, 0.8, 6);
    const stemMaterial = new THREE.MeshToonMaterial({ color: 0x27AE60 });
    const stem = new THREE.Mesh(stemGeometry, stemMaterial);
    stem.position.set(x, 0.4, z);
    this.scene.add(stem);
    this.meshes.push(stem);

    // Flower head
    const flowerGeometry = new THREE.SphereGeometry(0.25, 8, 8);
    const flowerMaterial = new THREE.MeshToonMaterial({ color });
    const flower = new THREE.Mesh(flowerGeometry, flowerMaterial);
    flower.position.set(x, 0.9, z);
    this.scene.add(flower);
    this.meshes.push(flower);

    // Petals
    for (let i = 0; i < 5; i++) {
      const petalGeometry = new THREE.SphereGeometry(0.15, 6, 6);
      petalGeometry.scale(1, 0.3, 1);
      const petal = new THREE.Mesh(petalGeometry, flowerMaterial);
      const angle = (i / 5) * Math.PI * 2;
      petal.position.set(
        x + Math.cos(angle) * 0.2,
        0.9,
        z + Math.sin(angle) * 0.2
      );
      this.scene.add(petal);
      this.meshes.push(petal);
    }
  }

  private createFloatingElements(): void {
    // Floating platforms that bob up and down
    const floatingPlatforms = [
      { pos: [-15, 5, -15], size: [3, 0.5, 3], color: this.colors.platform },
      { pos: [15, 5, -15], size: [3, 0.5, 3], color: this.colors.platformAlt },
      { pos: [-15, 5, 15], size: [3, 0.5, 3], color: this.colors.pink },
      { pos: [15, 5, 15], size: [3, 0.5, 3], color: this.colors.blue }
    ];

    floatingPlatforms.forEach((platform, index) => {
      const mesh = this.createCartoonBox(
        new THREE.Vector3(platform.pos[0], platform.pos[1], platform.pos[2]),
        new THREE.Vector3(platform.size[0], platform.size[1], platform.size[2]),
        platform.color,
        false // No physics - these are decorative
      );

      this.animatedObjects.push({
        mesh,
        animation: (time: number) => {
          mesh.position.y = platform.pos[1] + Math.sin(time + index * 0.5) * 0.5;
          mesh.rotation.y = time * 0.3;
        }
      });
    });
  }

  private createLights(): void {
    // Bright, cheerful ambient light
    const ambient = new THREE.AmbientLight(0xFFFFFF, 0.6);
    this.scene.add(ambient);
    this.lights.push(ambient);

    // Main sun light - warm and bright
    const sun = new THREE.DirectionalLight(0xFFF5E6, 1.0);
    sun.position.set(30, 50, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 150;
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.001;
    this.scene.add(sun);
    this.lights.push(sun);

    // Fill light from opposite side
    const fill = new THREE.DirectionalLight(0xB4E4FF, 0.4);
    fill.position.set(-30, 20, -30);
    this.scene.add(fill);
    this.lights.push(fill);

    // Rim lights for cartoon pop
    const rim1 = new THREE.DirectionalLight(0xFFE135, 0.3);
    rim1.position.set(-40, 10, 0);
    this.scene.add(rim1);
    this.lights.push(rim1);

    const rim2 = new THREE.DirectionalLight(0xFF6B6B, 0.3);
    rim2.position.set(40, 10, 0);
    this.scene.add(rim2);
    this.lights.push(rim2);

    // Hemisphere light for nice gradient
    const hemi = new THREE.HemisphereLight(0x87CEEB, 0x7CCD7C, 0.4);
    this.scene.add(hemi);
    this.lights.push(hemi);
  }

  update(time: number): void {
    for (const obj of this.animatedObjects) {
      obj.animation(time);
    }
  }

  getSpawnPositions(): THREE.Vector3[] {
    return [
      new THREE.Vector3(-28, 1, -28),
      new THREE.Vector3(28, 1, -28),
      new THREE.Vector3(-28, 1, 28),
      new THREE.Vector3(28, 1, 28),
      new THREE.Vector3(-28, 1, 0),
      new THREE.Vector3(28, 1, 0),
      new THREE.Vector3(0, 1, -28),
      new THREE.Vector3(0, 1, 28)
    ];
  }

  getPlayerSpawnPosition(): THREE.Vector3 {
    return new THREE.Vector3(0, 4, 0);
  }

  isInBounds(position: THREE.Vector3): boolean {
    const margin = 2;
    return (
      position.x > -this.width / 2 + margin &&
      position.x < this.width / 2 - margin &&
      position.z > -this.depth / 2 + margin &&
      position.z < this.depth / 2 - margin
    );
  }

  destroy(): void {
    this.meshes.forEach(mesh => {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(m => m.dispose());
      } else {
        mesh.material.dispose();
      }
    });

    this.lights.forEach(light => {
      this.scene.remove(light);
    });

    this.bodies.forEach(body => {
      this.world.removeBody(body);
    });

    this.meshes = [];
    this.lights = [];
    this.bodies = [];
    this.animatedObjects = [];
  }
}
