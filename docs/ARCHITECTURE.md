# EON Architecture Notes

## Separation of Concerns

`src/simulation/` has **zero dependencies on Phaser or React**, keeping world rules, pathfinding, needs, interactions, and AI decisions completely independent of rendering:

- **`src/simulation/world/`**: `WorldMap` generates the organic cave, entrance corridor, dirt trails, footprints, and water brook; `WorldObjects` defines all interactive and collidable landmarks.
- **`src/simulation/navigation/`**: `Pathfinder` implements 8-directional A* without corner-cutting plus line-of-sight smoothing; `Steering` handles peer separation and axis-separated static tile collision clamping.
- **`src/simulation/ai/`**: `NeedsSystem` updates hunger, energy, safety, social, and curiosity; `AgentBrain` exposes the `IAgentBrain` interface (`decideNextAction`) implemented in Stage 1 by `UtilityPersonalityBrain` so Stage 2 LLM cognition and persistent memory can replace or augment it cleanly without touching Phaser or physics.
- **`src/simulation/interactions/`**: `InteractionSystem` executes stateful world mutations (harvesting berries, collecting/storing stones and branches, tending the campfire, eating, sharing food, sleeping, examining artifacts, and socializing) and emits factual `SimEvent` records to `EventBus`.
- **`src/simulation/core/`**: `SimulationEngine` steps the world via a deterministic fixed-timestep accumulator (`FIXED_DT = 0.05s`) driven by `SimulationClock`.

## Retro Pixel Rendering Layer (`src/game/`)

- **`EnvironmentArtGenerator.ts`**: Pre-bakes 16×16 terrain tile variants, animated water, animated campfire, stepped dithered firelight halo, world props, and carried items into Phaser textures.
- **`CharacterSpriteGenerator.ts`**: Procedurally draws `32×48` body sprite sheets (12 postures × 4 directions), `16×14` expression overlays (10 expressions × 3 visible facings), and `32×48` gesture overlays (9 gestures × 4 directions × 2 frames) for all 6 characters.
- **`CharacterRenderer.ts`**: Composites layered, integer-pixel-snapped character containers Y-sorted by depth.
- **`WorldScene.ts` & `CameraController.ts`**: Drives `SimulationEngine`, renders atmosphere and embers, handles mouse/keyboard camera controls, and pushes ~10 Hz snapshots to the React HUD (`src/ui/`).
