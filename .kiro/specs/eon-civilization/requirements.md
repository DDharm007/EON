# Requirements Document — EON Civilization Simulation & Procedural World

## Introduction

This specification defines the deterministic simulation engine (`src/simulation/`), procedural 16-bit Phaser 3 rendering pipeline (`frontend/src/game/`), and observer HUD (`frontend/src/ui/`) for **EON — Eternity of Agents**. Every agent begins ignorant of world objects, peer trust, and proto-language, learning purely from direct interaction with objective physical rules.

## Requirements

### Requirement 1: Deterministic Fixed-Timestep Engine & Decoupled Boundaries
**User Story:** As a simulation researcher, I want the world engine to advance deterministically in pure TypeScript without browser dependencies, so that experiments run identically in browser sessions, Vitest suites, and the Node backend.

#### Acceptance Criteria
1.1. **WHEN** `SimulationEngine` steps forward, **THE SYSTEM SHALL** advance physics and agent ticks using `FIXED_DT = 0.05` seconds (`20 Hz`) capped by `MAX_SUBSTEPS_PER_FRAME = 25` via `SimulationClock`.
1.2. **THE SYSTEM SHALL** draw stochastic decisions from `SeededRandom` so identical seeds yield reproducible initial worlds and agent placements.
1.3. **THE SYSTEM SHALL** keep all modules under `src/simulation/` free of `phaser` and `react` imports (`src/simulation/__tests__/architecture.test.ts`).

### Requirement 2: Ignorance-First Autonomous Agents & Experiential Learning
**User Story:** As an AI researcher, I want founding and offspring agents to start without pre-seeded crafting recipes or spatial maps, so that discovered behaviors genuinely reflect emergent learning.

#### Acceptance Criteria
2.1. **WHEN** `SimulationEngine` initializes agents from `FOUNDING_PAIR`, `EXTRA_INDIVIDUAL_TEMPLATES`, and `OFFSPRING_TEMPLATES`, **THE SYSTEM SHALL** initialize empty `spatialMemory`, `beliefs`, `peerTrust`, `discoveredWords`, and `observedActions` via `createEmptyKnowledgeState`.
2.2. **WHILE** an agent navigates the world, **THE SYSTEM SHALL** restrict planning to perceived local entities rather than unperceived distant objects outside sensory range.
2.3. **WHEN** an agent executes `InteractionSystem` primitives (`touch_examine`, `pick_up`, `consume`, `experiment`, `rest_ground`, `retreat`, `confront`, `observe_peer`, `vocalize`, `give_item`, `reproduce`), **THE SYSTEM SHALL** compute objective physical/physiological outcomes in `WorldPhysics` and update `AgentKnowledge` and `AgentMemory` deltas.

### Requirement 3: Procedural 16-Bit Pixel Rendering & Observer Controls
**User Story:** As a user watching the simulation, I want all characters, terrain, wildlife, expressions, and gestures rendered procedurally with responsive camera and time controls, so I can inspect civilization dynamics in real time.

#### Acceptance Criteria
3.1. **WHEN** `BootScene` and `WorldScene` initialize, **THE SYSTEM SHALL** generate procedural pixel textures via `EnvironmentArtGenerator`, `ExpandedEnvironmentArt`, `CharacterSpriteGenerator`, `CharacterRenderer`, and `WildlifeRenderer`.
3.2. **WHILE** observing the simulation, **THE SYSTEM SHALL** provide camera pan/zoom/follow (`CameraController`) alongside `TopBar`, `BottomControls`, `CharacterListPanel`, `CharacterInspectorPanel`, `EventLogPanel`, `MinimapPanel`, `PrimalAtlasModal`, and `WorldDiscoveryModal` in `frontend/src/ui/`.
