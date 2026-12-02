---
inclusion: always
---

# Repository Structure & Architectural Boundaries

## Directory Overview

```text
├── api/                 # Serverless API endpoints
├── backend/             # Backend cognitive & orchestration services
├── docs/
│   └── ARCHITECTURE.md  # Simulation / Phaser / React design notes
├── frontend/            # Deployment/frontend wrappers
├── functions/           # Cloud/edge functions
├── scripts/             # Build and experiment runner scripts
├── src/
│   ├── App.tsx          # React shell
│   ├── main.tsx         # Application entry point
│   ├── simulation/      # Pure TypeScript fixed-timestep engine (ZERO Phaser/React deps)
│   │   ├── ai/          # NeedsSystem, AgentKnowledge, AgentMemory, EmergentAgentBrain, HybridAgentBrain, AIProvider, DiscoveryAnalyzer
│   │   ├── characters/  # Six initial prehistoric human agents
│   │   ├── communication/ # PrimalLanguage proto-vocabulary system
│   │   ├── core/        # SimulationEngine, SimulationClock, EventBus, SeededRandom
│   │   ├── interactions/# InteractionSystem action primitives
│   │   ├── navigation/  # Pathfinder (8-dir A*), Steering
│   │   ├── wildlife/    # WildlifeSystem
│   │   ├── world/       # WorldMap, WorldObjects, WorldPhysics, WeatherSystem
│   │   └── __tests__/   # architecture.test.ts, expansion.test.ts, simulation.test.ts
│   ├── game/            # Procedural Phaser 3 art, animations, audio, WorldScene, CameraController
│   ├── ui/              # React HUD, inspector, minimap, atlas, discovery modals (~10 Hz snapshots)
│   └── styles/hud.css   # HUD styles
└── vitest.config.ts     # Vitest configuration
```

## Non-Negotiable Boundary Invariant

`src/simulation/` MUST stay completely decoupled from `src/game/` (Phaser) and `src/ui/` (React). UI and rendering components read immutable state snapshots emitted by the engine rather than mutating simulation internals directly.
