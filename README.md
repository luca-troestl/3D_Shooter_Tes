# Arena Shooter 3D - Action Edition

A fast-paced 3D First-Person Shooter browser game with advanced movement mechanics, melee combat, and stunning visual effects. Built with Three.js, Cannon-ES, and TypeScript.

## 🎮 Features

### Core Gameplay
- **Fast-paced arena FPS** - Survive waves of enemies in a neon-lit arena
- **Two weapon types** - Rifle (fast, accurate) and Shotgun (spread, high damage)
- **Two enemy types** - Grunts (melee) and Shooters (ranged)
- **Wave system** - Progressive difficulty with scaling enemies
- **Combo system** - Chain hits for score multipliers up to 4x!

### Advanced Movement System
- **Double Jump** - Press SPACE twice for extra height
- **Dash** - SHIFT + direction for quick bursts of speed with ghosting trail
- **Wallrun** - Automatically run along walls when jumping near them
- **Smooth camera effects** - FOV changes, tilt during wallrun, landing impacts

### Melee Combat (Sword System)
- **Combo attacks** - Chain different sword moves for devastating combos
- **Slash variations** - Multiple attack patterns with unique animations
- **Sword trail effects** - Glowing trails follow your sword swings
- **Impact particles** - Satisfying hit feedback with sparks and effects

### Visual Enhancements
- **Post-processing effects** - Bloom, chromatic aberration, vignette
- **Dynamic lighting** - Neon accent lights, atmospheric point lights
- **Enhanced particles** - Muzzle flash, hit sparks, death explosions
- **Speed effects** - Motion blur indicators during fast movement
- **Animated environment** - Floating particles, pulsing lights

## 🎯 Controls

### Movement
| Key | Action |
|-----|--------|
| W A S D | Move |
| Mouse | Look around |
| Space | Jump / Double Jump |
| Shift + Direction | Dash |
| Near Wall | Wallrun (automatic) |

### Combat
| Key | Action |
|-----|--------|
| Left Click | Shoot |
| R | Reload |
| 1 / 2 | Switch weapon |

### Other
| Key | Action |
|-----|--------|
| ESC | Pause |
| M | Toggle mute |

## 🚀 Installation

```bash
# Install dependencies
npm install

# Install Playwright browsers (for E2E tests)
npx playwright install
```

## 💻 Development

```bash
# Start development server
npm run dev

# The game will open at http://localhost:3000
```

## 🔨 Building

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## 🧪 Testing

```bash
# Run unit tests
npm run test

# Run unit tests in watch mode
npm run test:watch

# Run E2E tests
npm run test:e2e

# Run E2E tests with UI
npm run test:e2e:ui
```

### Test Mode
Add `?test=1` to the URL for testing features:
- Press `K` to instantly kill the player (trigger game over)
- Faster wave transitions

## 📁 Project Structure

```
src/
├── engine/              # Core engine components
│   ├── AudioManager.ts      # Procedural audio generation
│   ├── InputManager.ts      # Keyboard/mouse input handling
│   ├── RenderEngine.ts      # Three.js rendering setup
│   ├── PostProcessing.ts    # Bloom, vignette, chromatic aberration
│   └── TimeManager.ts       # Delta time, FPS tracking
├── game/                # Game logic
│   ├── entities/            # Game entities
│   │   ├── Player.ts        # Player with advanced movement
│   │   ├── Enemy.ts         # AI enemies (Grunt, Shooter)
│   │   ├── Projectile.ts    # Projectile pooling
│   │   └── Particle.ts      # Basic particle effects
│   ├── systems/             # Game systems
│   │   ├── DamageSystem.ts  # Damage calculation
│   │   ├── CollisionSystem.ts # Hit detection
│   │   └── SpawnSystem.ts   # Wave/enemy spawning
│   ├── combat/              # Combat systems
│   │   └── MeleeCombat.ts   # Sword combat with combos
│   ├── movement/            # Movement systems
│   │   └── AdvancedMovement.ts # Dash, wallrun, double jump
│   ├── effects/             # Visual effects
│   │   └── EnhancedParticles.ts # Advanced particle system
│   ├── weapons/             # Weapon definitions
│   ├── Arena.ts             # Enhanced map with neon aesthetic
│   └── Game.ts              # Main game loop
├── ui/                  # User interface
│   └── UIManager.ts         # Menu/HUD with combo display
├── types/               # TypeScript types
├── utils/               # Utilities
│   ├── Storage.ts           # localStorage persistence
│   └── ObjectPool.ts        # Generic object pooling
├── main.ts              # Entry point
└── style.css            # Enhanced UI styling

tests/
├── unit/                # Vitest unit tests
│   ├── DamageSystem.test.ts
│   ├── WeaponSystem.test.ts
│   ├── SpawnSystem.test.ts
│   └── Storage.test.ts
└── e2e/                 # Playwright E2E tests
    └── gameplay.spec.ts
```

## ⚡ Performance Features

- Object pooling for projectiles and particles
- Shared geometry/materials where possible
- Configurable graphics quality (Low/Medium/High)
- Post-processing only on Medium/High
- Capped delta time to prevent physics issues
- Efficient raycast-based hit detection

## 🎨 Graphics Settings

| Setting | Low | Medium | High |
|---------|-----|--------|------|
| Shadows | Off | Basic | Soft |
| Post-processing | Off | On | Enhanced |
| Bloom | Off | Subtle | Strong |
| Particle Count | Reduced | Normal | High |

## 🌐 Browser Support

- Chrome (recommended)
- Firefox
- Edge
- Safari (WebGL required)

**Desktop only** - requires keyboard and mouse input.

## 📜 Tech Stack

- **TypeScript** - Type-safe development
- **Three.js** - 3D rendering
- **Cannon-ES** - Physics engine
- **Vite** - Build tool
- **Vitest** - Unit testing
- **Playwright** - E2E testing

## 🎯 Tips

1. **Use Dash to close gaps** - Shift + direction to quickly reach enemies
2. **Wallrun for height advantage** - Jump near walls to gain elevation
3. **Chain combos for higher scores** - Keep hitting enemies to maintain multiplier
4. **Double jump to dodge** - Extra mobility helps avoid projectiles
5. **Switch weapons for situations** - Rifle for range, Shotgun for groups

## License

MIT
