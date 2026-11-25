# PROJECT EON — THE FIRST CIVILIZATION

An autonomous prehistoric civilization simulation built 100% in code with a retro 16-bit pixel-art aesthetic using **React, TypeScript, Vite, and Phaser 3**.

## Features (Stage 1)

- **100% Procedural Retro Pixel Art**: Zero external image assets—every tile, rock wall, flickering campfire, dithered firelight halo, tree, berry bush, tool, carried item, character sprite sheet, facial expression, and hand gesture is rendered procedurally in code.
- **Prehistoric Cave & Wilderness**: Irregular natural cave with stone walls, rock formations, central campfire, leaf-and-hide sleeping areas, storage slab, stone tools, bones, ochre wall markings, outdoor berry thickets, trees, animal footprints, and an animated water brook.
- **Six Distinct Human Agents**: `Arin`, `Kara`, `Tor`, `Mira`, `Rak`, and `Eren`—each with unique pixel anatomy, hairstyles, primitive hide garments, personalities, needs, and movement characteristics.
- **Expressions, Gestures & Body Language**: 10 facial expressions (`neutral`, `happy`, `curious`, `confused`, `angry`, `afraid`, `surprised`, `sad`, `tired`, `focused`), 9 hand gestures, and 12 body postures including sitting, sleeping, crouching, bending, examining, communicating, and startling.
- **Autonomous Simulation**: Fixed-timestep (`20 Hz`) simulation engine with A* pathfinding, peer avoidance, stateful world interactions, configurable 30-minute duration, and `1x / 2x / 5x / 10x` time controls.

## Controls

- **Camera Pan**: `WASD`, Arrow keys, or click-and-drag
- **Camera Zoom**: Mouse wheel
- **Select Character**: Click a character in the world or in the left Tribe Members panel
- **Follow Character**: Double-click a character or click **Follow** in the Inspector
- **Focus Cave / Reset View**: Top bar buttons

## Commands

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```
