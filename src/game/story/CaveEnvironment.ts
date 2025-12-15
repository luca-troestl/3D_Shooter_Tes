import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/**
 * Dark cave environment for Story Mode
 * Atmospheric, claustrophobic, with environmental storytelling
 */

interface CaveSection {
  type: 'tunnel' | 'chamber' | 'camp';
  mesh: THREE.Group;
  body?: CANNON.Body;
  position: THREE.Vector3;
  lights: THREE.Light[];
}

export class CaveEnvironment {
  private scene: THREE.Scene;
  private world: CANNON.World;
  
  private sections: CaveSection[] = [];
  private ambientLights: THREE.Light[] = [];
  private torches: THREE.PointLight[] = [];
  private waterDrops: THREE.Mesh[] = [];
  
  // Materials
  private rockMaterial: THREE.MeshStandardMaterial;
  private dirtMaterial: THREE.MeshStandardMaterial;
  private crystalMaterial: THREE.MeshStandardMaterial;
  
  // Props
  private skeletons: THREE.Group[] = [];
  private crates: THREE.Mesh[] = [];
  private bloodStains: THREE.Mesh[] = [];
  
  // Player spawn
  private spawnPosition: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
  
  // Pickup locations
  private pistolLocation: THREE.Vector3 = new THREE.Vector3(0, 1, -60);
  private pistolPickup: THREE.Group | null = null;
  private pistolCollected: boolean = false;

  constructor(scene: THREE.Scene, world: CANNON.World) {
    this.scene = scene;
    this.world = world;
    
    // Create materials
    this.rockMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a2a2a,
      roughness: 0.9,
      metalness: 0.1,
    });
    
    this.dirtMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d2b1f,
      roughness: 1.0,
      metalness: 0,
    });
    
    this.crystalMaterial = new THREE.MeshStandardMaterial({
      color: 0x4488ff,
      roughness: 0.2,
      metalness: 0.8,
      emissive: 0x112244,
      emissiveIntensity: 0.5,
    });
    
    this.createEnvironment();
    this.createAtmosphere();
  }

  private createEnvironment(): void {
    // Ambient light - enough to see but still atmospheric
    const ambient = new THREE.AmbientLight(0x334455, 0.6);
    this.scene.add(ambient);
    this.ambientLights.push(ambient);
    
    // Add hemisphere light for better visibility
    const hemiLight = new THREE.HemisphereLight(0x445566, 0x222233, 0.5);
    this.scene.add(hemiLight);
    this.ambientLights.push(hemiLight);
    
    // Create the cave layout
    this.createStartingChamber();
    this.createFirstTunnel();
    this.createEnemyChamber();
    this.createSecondTunnel();
    this.createCampChamber();
    this.createFloor();
    
    // Add environmental details
    this.addCrystals();
    this.addWaterDropEffects();
    this.addEnvironmentalStoryElements();
  }

  private createStartingChamber(): void {
    const group = new THREE.Group();
    
    // Cave walls - circular chamber
    const wallGeometry = new THREE.CylinderGeometry(8, 8, 6, 32, 1, true);
    const walls = new THREE.Mesh(wallGeometry, this.rockMaterial);
    walls.position.y = 3;
    group.add(walls);
    
    // Rough ceiling
    const ceilingGeometry = new THREE.SphereGeometry(8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const ceiling = new THREE.Mesh(ceilingGeometry, this.rockMaterial);
    ceiling.position.y = 6;
    ceiling.rotation.x = Math.PI;
    group.add(ceiling);
    
    // Opening to first tunnel (cut out)
    const tunnelOpening = new THREE.Mesh(
      new THREE.BoxGeometry(4, 4, 2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tunnelOpening.position.set(0, 2, -8);
    
    // Dim light shaft from above (player is waking up)
    const wakeLight = new THREE.SpotLight(0x8899bb, 0.5, 15, Math.PI / 6, 0.5);
    wakeLight.position.set(0, 8, 0);
    wakeLight.target.position.set(0, 0, 0);
    group.add(wakeLight);
    group.add(wakeLight.target);
    
    // Small flickering torch on wall
    const torch = this.createTorch(new THREE.Vector3(5, 2.5, -3));
    group.add(torch.mesh);
    this.torches.push(torch.light);
    
    this.scene.add(group);
    
    // Collision walls
    this.createCylinderCollider(new THREE.Vector3(0, 3, 0), 8, 6);
    
    this.sections.push({
      type: 'chamber',
      mesh: group,
      position: new THREE.Vector3(0, 0, 0),
      lights: [wakeLight, torch.light]
    });
    
    this.spawnPosition = new THREE.Vector3(0, 1, 2);
  }

  private createFirstTunnel(): void {
    const group = new THREE.Group();
    const tunnelLength = 20;
    
    // Tunnel walls (box-like with uneven surfaces)
    for (let z = -10; z > -10 - tunnelLength; z -= 3) {
      // Left wall
      const leftWall = this.createRockWall(
        new THREE.Vector3(-3 + Math.random() * 0.5, 2, z),
        new THREE.Vector3(1, 4, 3)
      );
      group.add(leftWall);
      
      // Right wall
      const rightWall = this.createRockWall(
        new THREE.Vector3(3 - Math.random() * 0.5, 2, z),
        new THREE.Vector3(1, 4, 3)
      );
      group.add(rightWall);
      
      // Ceiling rocks
      const ceiling = this.createRockWall(
        new THREE.Vector3(0, 5 + Math.random() * 0.5, z),
        new THREE.Vector3(6, 1.5, 3)
      );
      group.add(ceiling);
    }
    
    // Tunnel light - brighter for visibility
    const tunnelLight = new THREE.PointLight(0x6688aa, 0.8, 20);
    tunnelLight.position.set(0, 3, -20);
    group.add(tunnelLight);
    
    this.scene.add(group);
    
    // Tunnel collision
    this.createBoxCollider(new THREE.Vector3(-3.5, 2, -20), new THREE.Vector3(0.5, 4, tunnelLength));
    this.createBoxCollider(new THREE.Vector3(3.5, 2, -20), new THREE.Vector3(0.5, 4, tunnelLength));
    
    this.sections.push({
      type: 'tunnel',
      mesh: group,
      position: new THREE.Vector3(0, 0, -20),
      lights: [tunnelLight]
    });
  }

  private createEnemyChamber(): void {
    const group = new THREE.Group();
    const chamberZ = -35;
    
    // Larger chamber for first combat
    const wallGeometry = new THREE.CylinderGeometry(12, 12, 6, 32, 1, true);
    const walls = new THREE.Mesh(wallGeometry, this.rockMaterial);
    walls.position.set(0, 3, chamberZ);
    group.add(walls);
    
    // Ceiling
    const ceilingGeometry = new THREE.SphereGeometry(12, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const ceiling = new THREE.Mesh(ceilingGeometry, this.rockMaterial);
    ceiling.position.set(0, 6, chamberZ);
    ceiling.rotation.x = Math.PI;
    group.add(ceiling);
    
    // Bioluminescent fungi for eerie lighting
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const x = Math.cos(angle) * 10;
      const z = chamberZ + Math.sin(angle) * 10;
      
      const fungi = this.createBioluminescentFungi(new THREE.Vector3(x, 0.5 + Math.random(), z));
      group.add(fungi.mesh);
    }
    
    // Combat area light - brighter for combat visibility
    const combatLight = new THREE.PointLight(0x6688aa, 1.0, 30);
    combatLight.position.set(0, 4, chamberZ);
    group.add(combatLight);
    
    this.scene.add(group);
    
    // Collision
    this.createCylinderCollider(new THREE.Vector3(0, 3, chamberZ), 12, 6);
    
    this.sections.push({
      type: 'chamber',
      mesh: group,
      position: new THREE.Vector3(0, 0, chamberZ),
      lights: [combatLight]
    });
  }

  private createSecondTunnel(): void {
    const group = new THREE.Group();
    const tunnelStart = -47;
    const tunnelLength = 15;
    
    // More winding tunnel
    for (let z = tunnelStart; z > tunnelStart - tunnelLength; z -= 3) {
      const offset = Math.sin((z - tunnelStart) * 0.3) * 2;
      
      const leftWall = this.createRockWall(
        new THREE.Vector3(-3 + offset, 2, z),
        new THREE.Vector3(1, 4, 3)
      );
      group.add(leftWall);
      
      const rightWall = this.createRockWall(
        new THREE.Vector3(3 + offset, 2, z),
        new THREE.Vector3(1, 4, 3)
      );
      group.add(rightWall);
      
      const ceiling = this.createRockWall(
        new THREE.Vector3(offset, 5, z),
        new THREE.Vector3(6, 1.5, 3)
      );
      group.add(ceiling);
    }
    
    this.scene.add(group);
    
    this.sections.push({
      type: 'tunnel',
      mesh: group,
      position: new THREE.Vector3(0, 0, tunnelStart - tunnelLength / 2),
      lights: []
    });
  }

  private createCampChamber(): void {
    const group = new THREE.Group();
    const campZ = -70;
    
    // Survivor camp chamber
    const wallGeometry = new THREE.CylinderGeometry(10, 10, 5, 32, 1, true);
    const walls = new THREE.Mesh(wallGeometry, this.rockMaterial);
    walls.position.set(0, 2.5, campZ);
    group.add(walls);
    
    // Ceiling
    const ceilingGeometry = new THREE.SphereGeometry(10, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const ceiling = new THREE.Mesh(ceilingGeometry, this.rockMaterial);
    ceiling.position.set(0, 5, campZ);
    ceiling.rotation.x = Math.PI;
    group.add(ceiling);
    
    // Campfire (extinguished, just embers)
    const campfire = this.createCampfire(new THREE.Vector3(0, 0, campZ));
    group.add(campfire.mesh);
    
    // Warm ember light - brighter camp fire glow
    const emberLight = new THREE.PointLight(0xff6622, 1.2, 15);
    emberLight.position.set(0, 0.5, campZ);
    group.add(emberLight);
    
    // Broken crates
    const crate1 = this.createBrokenCrate(new THREE.Vector3(-4, 0.5, campZ - 3));
    group.add(crate1);
    this.crates.push(crate1);
    
    const crate2 = this.createBrokenCrate(new THREE.Vector3(3, 0.5, campZ + 2));
    group.add(crate2);
    this.crates.push(crate2);
    
    // Old lantern
    const lantern = this.createLantern(new THREE.Vector3(-2, 1.2, campZ - 2));
    group.add(lantern.mesh);
    
    // Blood stains
    const bloodStain = this.createBloodStain(new THREE.Vector3(2, 0.02, campZ - 1));
    group.add(bloodStain);
    this.bloodStains.push(bloodStain);
    
    // Pistol on table/crate - THIS IS THE PICKUP
    this.createPistolPickup(new THREE.Vector3(3.5, 1.0, campZ + 2));
    
    // Skeleton (previous survivor)
    const skeleton = this.createSkeleton(new THREE.Vector3(-5, 0, campZ + 3));
    group.add(skeleton);
    this.skeletons.push(skeleton);
    
    this.scene.add(group);
    
    // Collision
    this.createCylinderCollider(new THREE.Vector3(0, 2.5, campZ), 10, 5);
    
    this.pistolLocation = new THREE.Vector3(3.5, 1.0, campZ + 2);
    
    this.sections.push({
      type: 'camp',
      mesh: group,
      position: new THREE.Vector3(0, 0, campZ),
      lights: [emberLight]
    });
  }

  private createFloor(): void {
    // Main cave floor
    const floorGeometry = new THREE.PlaneGeometry(100, 150);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 1.0,
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -40);
    this.scene.add(floor);
    
    // Physics floor
    const floorShape = new CANNON.Plane();
    const floorBody = new CANNON.Body({ mass: 0 });
    floorBody.addShape(floorShape);
    floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    this.world.addBody(floorBody);
  }

  private createRockWall(position: THREE.Vector3, size: THREE.Vector3): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
    
    // Distort vertices for rough rock look
    const positionAttr = geometry.attributes.position;
    for (let i = 0; i < positionAttr.count; i++) {
      positionAttr.setX(i, positionAttr.getX(i) + (Math.random() - 0.5) * 0.3);
      positionAttr.setY(i, positionAttr.getY(i) + (Math.random() - 0.5) * 0.2);
      positionAttr.setZ(i, positionAttr.getZ(i) + (Math.random() - 0.5) * 0.3);
    }
    geometry.computeVertexNormals();
    
    const mesh = new THREE.Mesh(geometry, this.rockMaterial);
    mesh.position.copy(position);
    return mesh;
  }

  private createTorch(position: THREE.Vector3): { mesh: THREE.Group; light: THREE.PointLight } {
    const group = new THREE.Group();
    
    // Torch holder
    const holderGeometry = new THREE.CylinderGeometry(0.05, 0.08, 0.6, 8);
    const holderMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3728 });
    const holder = new THREE.Mesh(holderGeometry, holderMaterial);
    holder.rotation.x = Math.PI / 6;
    group.add(holder);
    
    // Flame (simple cone)
    const flameGeometry = new THREE.ConeGeometry(0.1, 0.3, 8);
    const flameMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xff6600,
      transparent: true,
      opacity: 0.9
    });
    const flame = new THREE.Mesh(flameGeometry, flameMaterial);
    flame.position.y = 0.4;
    group.add(flame);
    
    // Light - bright torch
    const light = new THREE.PointLight(0xff8844, 2.0, 15);
    light.position.y = 0.4;
    group.add(light);
    
    group.position.copy(position);
    
    return { mesh: group, light };
  }

  private createBioluminescentFungi(position: THREE.Vector3): { mesh: THREE.Group } {
    const group = new THREE.Group();
    
    // Multiple small fungi
    for (let i = 0; i < 3; i++) {
      const capGeometry = new THREE.SphereGeometry(0.15 + Math.random() * 0.1, 8, 8);
      const capMaterial = new THREE.MeshStandardMaterial({
        color: 0x00ff88,
        emissive: 0x00ff88,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.8
      });
      const cap = new THREE.Mesh(capGeometry, capMaterial);
      cap.position.set(
        (Math.random() - 0.5) * 0.5,
        Math.random() * 0.3,
        (Math.random() - 0.5) * 0.5
      );
      cap.scale.y = 0.6;
      group.add(cap);
    }
    
    // Subtle glow light
    const glowLight = new THREE.PointLight(0x00ff88, 0.2, 3);
    glowLight.position.y = 0.2;
    group.add(glowLight);
    
    group.position.copy(position);
    
    return { mesh: group };
  }

  private createCampfire(position: THREE.Vector3): { mesh: THREE.Group } {
    const group = new THREE.Group();
    
    // Stones around fire
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const stoneGeometry = new THREE.SphereGeometry(0.15 + Math.random() * 0.1, 6, 6);
      const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0x333333 });
      const stone = new THREE.Mesh(stoneGeometry, stoneMaterial);
      stone.position.set(Math.cos(angle) * 0.5, 0.1, Math.sin(angle) * 0.5);
      stone.scale.y = 0.6;
      group.add(stone);
    }
    
    // Charred wood
    for (let i = 0; i < 3; i++) {
      const woodGeometry = new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6);
      const woodMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const wood = new THREE.Mesh(woodGeometry, woodMaterial);
      wood.rotation.z = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
      wood.rotation.y = (i / 3) * Math.PI;
      wood.position.y = 0.15;
      group.add(wood);
    }
    
    // Embers
    const emberGeometry = new THREE.SphereGeometry(0.02, 4, 4);
    const emberMaterial = new THREE.MeshBasicMaterial({ color: 0xff3300 });
    for (let i = 0; i < 10; i++) {
      const ember = new THREE.Mesh(emberGeometry, emberMaterial);
      ember.position.set(
        (Math.random() - 0.5) * 0.3,
        0.1 + Math.random() * 0.1,
        (Math.random() - 0.5) * 0.3
      );
      group.add(ember);
    }
    
    group.position.copy(position);
    
    return { mesh: group };
  }

  private createBrokenCrate(position: THREE.Vector3): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(1, 0.8, 1);
    const material = new THREE.MeshStandardMaterial({ 
      color: 0x5c4033,
      roughness: 0.9
    });
    const crate = new THREE.Mesh(geometry, material);
    crate.position.copy(position);
    crate.rotation.y = Math.random() * Math.PI;
    crate.rotation.z = (Math.random() - 0.5) * 0.2; // Slightly tilted
    return crate;
  }

  private createLantern(position: THREE.Vector3): { mesh: THREE.Group } {
    const group = new THREE.Group();
    
    // Lantern body
    const bodyGeometry = new THREE.CylinderGeometry(0.1, 0.12, 0.25, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x886633,
      metalness: 0.6
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    group.add(body);
    
    // Glass (broken, no light)
    const glassGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.15, 8, 1, true);
    const glassMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x333333,
      transparent: true,
      opacity: 0.3
    });
    const glass = new THREE.Mesh(glassGeometry, glassMaterial);
    group.add(glass);
    
    group.position.copy(position);
    group.rotation.z = Math.PI / 8; // Knocked over
    
    return { mesh: group };
  }

  private createBloodStain(position: THREE.Vector3): THREE.Mesh {
    const geometry = new THREE.CircleGeometry(0.5 + Math.random() * 0.3, 16);
    const material = new THREE.MeshStandardMaterial({ 
      color: 0x3a0000,
      roughness: 0.8
    });
    const stain = new THREE.Mesh(geometry, material);
    stain.rotation.x = -Math.PI / 2;
    stain.position.copy(position);
    return stain;
  }

  private createSkeleton(position: THREE.Vector3): THREE.Group {
    const group = new THREE.Group();
    const boneMaterial = new THREE.MeshStandardMaterial({ color: 0xd4c9a8 });
    
    // Skull
    const skullGeometry = new THREE.SphereGeometry(0.15, 8, 8);
    const skull = new THREE.Mesh(skullGeometry, boneMaterial);
    skull.position.set(0, 0.15, 0);
    skull.scale.set(1, 1.1, 1);
    group.add(skull);
    
    // Ribcage (simplified)
    const ribGeometry = new THREE.TorusGeometry(0.12, 0.02, 8, 8, Math.PI);
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(ribGeometry, boneMaterial);
      rib.position.set(0, 0.05 - i * 0.05, -0.15 - i * 0.02);
      rib.rotation.x = Math.PI / 2;
      group.add(rib);
    }
    
    // Arm bones
    const armGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6);
    const arm = new THREE.Mesh(armGeometry, boneMaterial);
    arm.position.set(0.25, 0, -0.1);
    arm.rotation.z = Math.PI / 2 + 0.3;
    group.add(arm);
    
    group.position.copy(position);
    group.rotation.z = Math.PI / 6; // Slumped
    
    return group;
  }

  private createPistolPickup(position: THREE.Vector3): void {
    const group = new THREE.Group();
    
    // Pistol model (simple but recognizable)
    const bodyGeometry = new THREE.BoxGeometry(0.12, 0.15, 0.25);
    const bodyMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x2a2a2a,
      metalness: 0.7,
      roughness: 0.3
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    group.add(body);
    
    // Barrel
    const barrelGeometry = new THREE.CylinderGeometry(0.025, 0.025, 0.15, 8);
    const barrel = new THREE.Mesh(barrelGeometry, bodyMaterial);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.18);
    group.add(barrel);
    
    // Grip
    const gripGeometry = new THREE.BoxGeometry(0.08, 0.12, 0.06);
    const gripMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3728 });
    const grip = new THREE.Mesh(gripGeometry, gripMaterial);
    grip.position.set(0, -0.1, 0.05);
    grip.rotation.x = 0.2;
    group.add(grip);
    
    // Highlight glow (subtle)
    const glowLight = new THREE.PointLight(0xffffcc, 0.5, 3);
    glowLight.position.y = 0.3;
    group.add(glowLight);
    
    group.position.copy(position);
    group.rotation.x = -Math.PI / 8;
    
    this.pistolPickup = group;
    this.scene.add(group);
  }

  private createAtmosphere(): void {
    // Light fog for depth - not too dense
    this.scene.fog = new THREE.FogExp2(0x111122, 0.015);
    
    // Dark blue-ish background
    this.scene.background = new THREE.Color(0x0a0a15);
  }

  private addCrystals(): void {
    // Add glowing crystals throughout the cave for better visibility
    const crystalPositions = [
      // Starting area
      new THREE.Vector3(-5, 1.5, 2),
      new THREE.Vector3(4, 2, -5),
      // First tunnel
      new THREE.Vector3(-2, 1, -12),
      new THREE.Vector3(2, 2, -18),
      new THREE.Vector3(-1, 1.5, -25),
      // Combat chamber
      new THREE.Vector3(-8, 1, -32),
      new THREE.Vector3(7, 2, -38),
      new THREE.Vector3(0, 3, -35),
      // Second tunnel
      new THREE.Vector3(-3, 1.5, -50),
      new THREE.Vector3(2, 1, -55),
      // Camp area
      new THREE.Vector3(-6, 2, -65),
      new THREE.Vector3(5, 1.5, -72),
    ];
    
    for (const pos of crystalPositions) {
      const crystalGeometry = new THREE.OctahedronGeometry(0.4);
      const crystal = new THREE.Mesh(crystalGeometry, this.crystalMaterial);
      crystal.position.copy(pos);
      crystal.rotation.set(Math.random(), Math.random(), Math.random());
      this.scene.add(crystal);
      
      // Crystal light - bright glow for visibility
      const crystalLight = new THREE.PointLight(0x66aaff, 1.5, 15);
      crystalLight.position.copy(pos);
      this.scene.add(crystalLight);
    }
  }

  private addWaterDropEffects(): void {
    // Water drip points
    const dripPositions = [
      new THREE.Vector3(2, 5, -12),
      new THREE.Vector3(-1, 5, -22),
      new THREE.Vector3(0, 5, -40),
    ];
    
    for (const pos of dripPositions) {
      const dropGeometry = new THREE.SphereGeometry(0.02, 8, 8);
      const dropMaterial = new THREE.MeshStandardMaterial({
        color: 0x6699cc,
        transparent: true,
        opacity: 0.6
      });
      const drop = new THREE.Mesh(dropGeometry, dropMaterial);
      drop.position.copy(pos);
      drop.userData.startY = pos.y;
      drop.userData.dripTimer = Math.random() * 2;
      this.waterDrops.push(drop);
      this.scene.add(drop);
    }
  }

  private addEnvironmentalStoryElements(): void {
    // Wall markings / scratches near starting area
    const markingGeometry = new THREE.PlaneGeometry(0.5, 0.3);
    const markingMaterial = new THREE.MeshBasicMaterial({
      color: 0x444444,
      transparent: true,
      opacity: 0.5
    });
    
    // Scratch marks (escape attempts?)
    for (let i = 0; i < 5; i++) {
      const marking = new THREE.Mesh(markingGeometry, markingMaterial);
      marking.position.set(
        -7.5 + Math.random() * 0.1, 
        1 + i * 0.3, 
        -2 + (Math.random() - 0.5)
      );
      marking.rotation.y = Math.PI / 2;
      marking.rotation.z = (Math.random() - 0.5) * 0.3;
      this.scene.add(marking);
    }
  }

  private createCylinderCollider(position: THREE.Vector3, radius: number, height: number): void {
    // Create invisible cylinder walls using multiple box colliders around perimeter
    const segments = 16;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const nextAngle = ((i + 1) / segments) * Math.PI * 2;
      
      const x1 = Math.cos(angle) * radius;
      const z1 = Math.sin(angle) * radius;
      const x2 = Math.cos(nextAngle) * radius;
      const z2 = Math.sin(nextAngle) * radius;
      
      const centerX = (x1 + x2) / 2;
      const centerZ = (z1 + z2) / 2;
      const segmentLength = Math.sqrt((x2 - x1) ** 2 + (z2 - z1) ** 2);
      
      const shape = new CANNON.Box(new CANNON.Vec3(0.3, height / 2, segmentLength / 2));
      const body = new CANNON.Body({ mass: 0 });
      body.addShape(shape);
      body.position.set(
        position.x + centerX,
        position.y,
        position.z + centerZ
      );
      body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), angle + Math.PI / 2);
      this.world.addBody(body);
    }
  }

  private createBoxCollider(position: THREE.Vector3, halfExtents: THREE.Vector3): void {
    const shape = new CANNON.Box(new CANNON.Vec3(halfExtents.x, halfExtents.y, halfExtents.z));
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(shape);
    body.position.set(position.x, position.y, position.z);
    this.world.addBody(body);
  }

  update(deltaTime: number, totalTime: number): void {
    // Animate torches (flickering)
    for (const torch of this.torches) {
      torch.intensity = 0.8 + Math.sin(totalTime * 10 + torch.position.x) * 0.2;
    }
    
    // Animate water drops
    for (const drop of this.waterDrops) {
      drop.userData.dripTimer -= deltaTime;
      if (drop.userData.dripTimer <= 0) {
        // Reset drop
        drop.position.y = drop.userData.startY;
        drop.userData.dripTimer = 2 + Math.random() * 3;
      } else if (drop.userData.dripTimer < 1) {
        // Drop falling
        drop.position.y -= deltaTime * 5;
      }
    }
    
    // Animate pistol pickup (gentle float/glow)
    if (this.pistolPickup && !this.pistolCollected) {
      this.pistolPickup.position.y = this.pistolLocation.y + Math.sin(totalTime * 2) * 0.05;
      this.pistolPickup.rotation.y = totalTime * 0.5;
    }
  }

  getSpawnPosition(): THREE.Vector3 {
    return this.spawnPosition.clone();
  }

  getEnemySpawnPositions(): THREE.Vector3[] {
    // Return positions where enemies can spawn
    return [
      new THREE.Vector3(-8, 1, -30),
      new THREE.Vector3(8, 1, -30),
      new THREE.Vector3(0, 1, -40),
      new THREE.Vector3(-5, 1, -35),
      new THREE.Vector3(5, 1, -35),
    ];
  }

  getPistolLocation(): THREE.Vector3 {
    return this.pistolLocation.clone();
  }

  isPistolCollected(): boolean {
    return this.pistolCollected;
  }

  collectPistol(): void {
    if (this.pistolPickup && !this.pistolCollected) {
      this.pistolCollected = true;
      this.scene.remove(this.pistolPickup);
      this.pistolPickup = null;
    }
  }

  checkPistolPickup(playerPosition: THREE.Vector3): boolean {
    if (this.pistolCollected) return false;
    
    const distance = playerPosition.distanceTo(this.pistolLocation);
    return distance < 2;
  }

  destroy(): void {
    for (const section of this.sections) {
      this.scene.remove(section.mesh);
    }
    
    for (const light of this.ambientLights) {
      this.scene.remove(light);
    }
    
    if (this.pistolPickup) {
      this.scene.remove(this.pistolPickup);
    }
    
    for (const drop of this.waterDrops) {
      this.scene.remove(drop);
    }
  }
}

