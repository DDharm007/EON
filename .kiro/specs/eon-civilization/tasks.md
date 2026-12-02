# Implementation Plan — EON Civilization Simulation & Procedural World

- [x] 1. Implement Deterministic Simulation Kernel & Map Physics
  - [x] 1.1 Build `SimulationClock`, `SeededRandom`, `EventBus`, and `SimulationEngine` (`FIXED_DT = 0.05`) in `src/simulation/core/`. _Requirements: 1.1, 1.2_
  - [x] 1.2 Build `WorldMap`, `WorldObjects`, `WorldPhysics`, `WeatherSystem`, and `WildlifeSystem` with zero UI/Phaser imports. _Requirements: 1.3, 2.3_
  - [x] 1.3 Implement zero-allocation 8-dir A* `Pathfinder` and `Steering` collision/separation helpers. _Requirements: 1.1, 2.2_

- [x] 2. Implement Ignorance-First Agents, Needs & Action Primitives
  - [x] 2.1 Define `FOUNDING_PAIR`, `EXTRA_INDIVIDUAL_TEMPLATES`, and `OFFSPRING_TEMPLATES` in `src/simulation/characters/CharacterDefinitions.ts`. _Requirements: 2.1_
  - [x] 2.2 Implement `NeedsSystem`, `AgentKnowledge`, `AgentMemory`, `PrimalLanguage`, and `InteractionSystem` action primitives. _Requirements: 2.1, 2.2, 2.3_

- [x] 3. Build 100% Procedural Pixel Renderer & Observer HUD
  - [x] 3.1 Implement `EnvironmentArtGenerator`, `ExpandedEnvironmentArt`, `CharacterSpriteGenerator`, `PortraitRenderer`, `CharacterRenderer`, `WildlifeRenderer`, `BootScene`, and `WorldScene` in `frontend/src/game/`. _Requirements: 3.1_
  - [x] 3.2 Implement `CameraController`, `AmbientAudio`, and React HUD panels (`TopBar`, `BottomControls`, `CharacterListPanel`, `CharacterInspectorPanel`, `EventLogPanel`, `MinimapPanel`, `PrimalAtlasModal`, `WorldDiscoveryModal`) in `frontend/src/ui/`. _Requirements: 3.2_

- [x] 4. Verify Architectural Invariants & Simulation Tests
  - [x] 4.1 Run `npm run typecheck` and `npx vitest run src/simulation/__tests__/architecture.test.ts src/simulation/__tests__/simulation.test.ts src/simulation/__tests__/expansion.test.ts`. _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3_
