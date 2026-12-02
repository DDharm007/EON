# EON Architecture Notes

## Separation of Concerns

`src/simulation/` has **zero dependencies on Phaser or React**, keeping world rules, pathfinding, needs, interactions, and AI decisions completely independent of rendering:

- **`src/simulation/world/`**: `WorldMap` generates the organic cave, entrance corridor, dirt trails, footprints, and water brook; `WorldObjects` defines entities and objective physical properties (`nutrition`, `hydration`, `toxicity`, `flammability`, `portability`); `WorldPhysics` evaluates objective physical laws (nutrition, toxins, flint knapping, fire ignition, shelter building, wildlife contact) independently of agent knowledge.
- **`src/simulation/navigation/`**: `Pathfinder` implements zero-allocation 8-directional A* without corner-cutting plus line-of-sight smoothing; `Steering` handles peer separation and axis-separated static tile collision clamping.
- **`src/simulation/ai/`**:
  - `NeedsSystem` updates biological drives (`hunger`, `thirst`, `energy`, `safety`, `social`, `curiosity`) and environmental effects (fire warmth, cave enclosure, sickness).
  - `AgentKnowledge` & `AgentMemory` manage per-agent sensory perception, spatial memory, experiential outcome beliefs, peer trust, observational learning, and emergent proto-word associations. Agents start completely ignorant with zero shared knowledge.
  - `EmergentAgentBrain` implements `IAgentBrain` purely from local perception, learned experience deltas, curiosity, caution, and peer observation with zero hardcoded recipes or scripted milestones.
  - `AIProvider` & `HybridAgentBrain` add a non-blocking Stage-2 cognitive adapter with timeout, exponential retry, rate limiting, circuit breaker, prompt sanitization, and strict JSON allow-list validation.
- **`src/simulation/interactions/`**: `InteractionSystem` executes general action primitives (`touch_examine`, `pick_up`, `consume`, `experiment`, `rest_ground`, `retreat`, `confront`, `observe_peer`, `vocalize`, `give_item`, `reproduce`), evaluates `WorldPhysics`, and feeds actual physiological outcome deltas back into `AgentKnowledge`.
- **`src/simulation/core/`**: `SimulationEngine` steps the world via a deterministic fixed-timestep accumulator (`FIXED_DT = 0.05s`) driven by `SimulationClock`.

## Retro Pixel Rendering Layer (`src/game/`)

- **`EnvironmentArtGenerator.ts`**: Pre-bakes 16×16 terrain tile variants, animated water, animated campfire, stepped dithered firelight halo, world props, and carried items into Phaser textures.
- **`CharacterSpriteGenerator.ts`**: Procedurally draws `32×48` body sprite sheets (12 postures × 4 directions), `16×14` expression overlays (10 expressions × 3 visible facings), and `32×48` gesture overlays (9 gestures × 4 directions × 2 frames) for all 6 characters.
- **`CharacterRenderer.ts`**: Composites layered, integer-pixel-snapped character containers Y-sorted by depth.
- **`WorldScene.ts` & `CameraController.ts`**: Drives `SimulationEngine`, renders atmosphere and embers, handles mouse/keyboard camera controls, and pushes ~10 Hz snapshots to the React HUD (`src/ui/`).
