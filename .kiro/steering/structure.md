---
inclusion: always
---

# Repository Structure

## Verified Layout

```text
├── api/
│   ├── brain.ts                   # Vercel edge re-export of backend/api/brain.ts
│   └── health.ts                  # Health check endpoint
├── backend/
│   ├── api/brain.ts               # Multi-provider proxy (Gemini, GroqCloud, OpenRouter)
│   ├── api/health.ts              # Backend health probe
│   ├── PersistentEventStore.ts    # Experiment runs, checkpoints, dossiers
│   ├── ReportGenerator.ts         # Markdown / HTML / JSON experiment reports
│   ├── SimulationBackendServer.ts # Headless simulation runner & HTTP service
│   ├── runExperiment.ts           # CLI experiment entrypoint
│   └── server.ts                  # Backend HTTP server entrypoint
├── docs/
│   └── ARCHITECTURE.md            # Simulation / Phaser / React design notes
├── frontend/
│   ├── index.html
│   └── src/
│       ├── App.tsx, main.tsx
│       ├── game/
│       │   ├── art/               # CharacterSpriteGenerator, EnvironmentArtGenerator, ExpandedEnvironmentArt, PortraitRenderer, palette
│       │   ├── audio/             # AmbientAudio
│       │   ├── camera/            # CameraController
│       │   ├── entities/          # CharacterRenderer, WildlifeRenderer
│       │   └── scenes/            # BootScene, WorldScene
│       ├── styles/hud.css
│       └── ui/                    # TopBar, BottomControls, CharacterListPanel, CharacterInspectorPanel, EventLogPanel, MinimapPanel, PrimalAtlasModal, WorldDiscoveryModal, PortraitCanvas
├── functions/api/brain.ts         # Cloudflare Pages Functions proxy wrapper
└── src/simulation/                # Pure TypeScript 20 Hz simulation engine (no Phaser/React)
    ├── ai/                        # AgentBrain, AgentKnowledge, AgentMemory, AIProvider, DiscoveryAnalyzer, EmergentAgentBrain, HybridAgentBrain, NeedsSystem
    ├── characters/                # CharacterDefinitions
    ├── communication/             # PrimalLanguage
    ├── core/                      # SimulationEngine, SimulationClock, EventBus, SeededRandom
    ├── interactions/              # InteractionSystem
    ├── monitoring/                # AgentMonitor, MonitoringRegistry, types
    ├── navigation/                # Pathfinder, Steering
    ├── wildlife/                  # WildlifeSystem
    ├── world/                     # WorldMap, WorldObjects, WorldPhysics, WeatherSystem
    ├── __tests__/                 # architecture, backendIntegration, expansion, monitoringAndBackend, simulation
    └── types.ts
```

## Architectural Boundary

`src/simulation/` runs equally in headless Node (`backend/`), Vitest, and the browser without depending on DOM, Phaser, or React APIs. `frontend/src/game/` and `frontend/src/ui/` observe snapshots and `EventBus` streams emitted by `SimulationEngine`.
