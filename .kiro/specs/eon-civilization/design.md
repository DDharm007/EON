# Design Document — EON Civilization Simulation & Procedural World

## Overview

EON separates deterministic world simulation (`src/simulation/`) from procedural Phaser 3 rendering (`frontend/src/game/`) and React 19 UI panels (`frontend/src/ui/`).

## Architecture

```mermaid
flowchart LR
  Engine["SimulationEngine (FIXED_DT = 0.05s)"] --> Needs["NeedsSystem & WeatherSystem"]
  Engine --> Nav["Pathfinder (8-dir A*) & Steering"]
  Engine --> Inter["InteractionSystem & WorldPhysics"]
  Engine --> Brain["IAgentBrain (Emergent / Hybrid)"]
  Engine --> Mon["MonitoringRegistry & EventBus"]
  Engine -. "SimulationSnapshot & CommLog" .-> Game["frontend/src/game (WorldScene)"]
  Engine -. "Snapshot + EventLog" .-> UI["frontend/src/ui (React HUD)"]
```

## Components & Interfaces

- **Core Kernel (`src/simulation/core/`)**: `SimulationEngine`, `SimulationClock`, `SeededRandom`, `EventBus`.
- **World & Wildlife (`src/simulation/world/`, `src/simulation/wildlife/`)**: `WorldMap` (`TILE_SIZE`), `WorldObjects` (`createInitialWorldObjects`), `WorldPhysics` (`stepWorldFirePhysics`), `WeatherSystem`, `WildlifeSystem`.
- **Navigation (`src/simulation/navigation/`)**: `Pathfinder`, `directionFromVector`, `separateOverlappingAgents`, `stepAgentMovement`.
- **Cognition & Language (`src/simulation/ai/`, `src/simulation/communication/`)**: `NeedsSystem`, `AgentKnowledge`, `AgentMemory` (`MAX_AGENT_MEMORY`, `MAX_INBOX_SIGNALS`), `PrimalLanguage` (`PROTO_KEYS`, `FACIAL_EXPRESSIONS`).
- **Procedural Art & HUD (`frontend/src/`)**: `EnvironmentArtGenerator`, `ExpandedEnvironmentArt`, `CharacterSpriteGenerator`, `CharacterRenderer`, `WildlifeRenderer`, `PortraitRenderer`, `AmbientAudio`, and React panels under `frontend/src/ui/`.

## Error Handling & Edge Cases

- Unreachable navigation targets are recorded via `markTargetUnreachable` and periodically pruned with `pruneExpiredUnreachables` so agents avoid infinite pathing stalls.
- Overlapping characters are cleanly separated using `separateOverlappingAgents` and axis-clamped against solid rock tiles.

## Testing Strategy

- `src/simulation/__tests__/architecture.test.ts`: Verifies ignorance-first startup, sensory perception limits, experiential learning, bounded memory, and zero Phaser/React imports.
- `src/simulation/__tests__/simulation.test.ts` & `expansion.test.ts`: Verifies clock determinism, pathfinding, wildlife, weather, and multi-generation population progression.
