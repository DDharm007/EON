# EON — Eternity of Agents: Architecture & Design

## System Architecture

EON enforces strict separation across three primary layers:

```text
[ src/simulation/ ]  -- Fixed 20 Hz SimulationEngine, Needs, Knowledge, Physics, A*, Multi-Model AI
         |
         |  ~10 Hz UI snapshots & world events (EventBus)
         v
[   src/game/     ]  -- Procedural Phaser 3 textures, Y-sorted CharacterRenderer, WorldScene, CameraController
         |
         v
[    src/ui/      ]  -- React 19 HUD, Tribe Members panel, Agent Inspector, Minimap, Discovery Modals
```

## Core Subsystems

### 1. Deterministic Simulation Kernel (`src/simulation/core/`)
- `SimulationClock` accumulates frame delta time and dispatches fixed `0.05s` ticks (`20 Hz`).
- `SeededRandom` provides reproducible PRNG streams for procedural cave layout, initial traits, and stochastic exploration.
- `EventBus` decouples discovery, communication, and interaction telemetry from rendering and UI subscribers.

### 2. World Rules & Navigation (`src/simulation/world/`, `src/simulation/navigation/`)
- `WorldMap` generates organic walkable tiles, rock walls, campfire coordinates, and water streams.
- `Pathfinder` executes zero-allocation 8-directional A* without diagonal corner-cutting, paired with line-of-sight path smoothing.
- `Steering` handles local peer separation and axis-separated static collision clamping.

### 3. Cognition, Communication & Multi-Model Routing (`src/simulation/ai/`, `src/simulation/communication/`)
- `EmergentAgentBrain` selects general action primitives from local perception, learned experiential deltas, curiosity, caution, and peer trust.
- `HybridAgentBrain` delegates high-level reflective turns to `AIProvider` (supporting OpenRouter, GroqCloud, and Google Gemini) inside non-blocking async boundaries protected by rate limits, timeouts, circuit breakers, and strict schema allow-lists.
- `PrimalLanguage` tracks emergent proto-word associations shared through proximity interactions (`vocalize`, `observe_peer`).

### 4. Procedural Visuals (`src/game/`)
- `EnvironmentArtGenerator` bakes terrain variants, animated campfire flames, water frames, props, and stepped dithered firelight halos into Phaser textures at startup.
- `CharacterSpriteGenerator` & `CharacterRenderer` composite layered integer-pixel-snapped sprites across 12 postures, 10 expressions, and 9 hand gestures for all 6 agents.
