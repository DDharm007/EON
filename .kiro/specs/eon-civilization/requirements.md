# EON — Eternity of Agents: Requirements Specification

## Overview

EON simulates an autonomous prehistoric band navigating survival, environmental physics, social trust, and emergent culture without scripted behavior trees or hardcoded crafting recipes.

## Functional Requirements

### 1. Procedural World & Objective Physics
- **WHEN** a simulation initializes, **THE SYSTEM SHALL** procedurally generate a natural cave shelter, entrance corridor, dirt trails, water brook, resource nodes (berries, stones, wood, bones, campfire), and ambient wildlife.
- **THE SYSTEM SHALL** evaluate physical interactions (`nutrition`, `hydration`, `toxicity`, `flammability`, flint knapping, fire ignition, shelter building, wildlife contact) via `WorldPhysics` independently of what individual agents currently believe.

### 2. Autonomous Agents & Ignorance-First Learning
- **WHEN** the simulation starts, **THE SYSTEM SHALL** initialize six agents (`Arin`, `Kara`, `Tor`, `Mira`, `Rak`, `Eren`) with distinct traits and zero pre-seeded world or recipe knowledge.
- **WHILE** the simulation runs, **THE SYSTEM SHALL** update biological and psychological drives (`hunger`, `thirst`, `energy`, `safety`, `social`, `curiosity`) alongside environmental effects (fire warmth, cave enclosure, sickness).
- **WHEN** an agent executes an action primitive (`touch_examine`, `pick_up`, `consume`, `experiment`, `rest_ground`, `retreat`, `confront`, `observe_peer`, `vocalize`, `give_item`, `reproduce`), **THE SYSTEM SHALL** record physiological outcome deltas into `AgentKnowledge` and spatial/social memory into `AgentMemory`.

### 3. Multi-Model AI Cognitive Architecture
- **WHERE** LLM-assisted cognition is enabled via `AIProvider` and `HybridAgentBrain`, **THE SYSTEM SHALL** route requests asynchronously across supported providers (**OpenRouter**, **GroqCloud**, **Google Gemini**) without blocking the fixed-timestep simulation loop.
- **THE SYSTEM SHALL** enforce request timeouts, exponential backoff retries, rate limiting, circuit breaking, prompt sanitization, and strict JSON allow-list validation before applying cognitive decisions.
- **IF** an external AI provider times out or trips the circuit breaker, **THE SYSTEM SHALL** fall back seamlessly to `EmergentAgentBrain`.

### 4. Procedural Pixel-Art Rendering & Observer HUD
- **THE SYSTEM SHALL** procedurally generate all `16×16` terrain tiles, animated water and campfire sprites, dithered lighting halos, `32×48` character body animations (`12` postures × `4` directions), `16×14` facial expression overlays (`10` expressions), and `32×48` hand gesture overlays (`9` gestures).
- **THE SYSTEM SHALL** provide interactive camera pan (`WASD`, arrows, drag), zoom (scroll wheel), agent selection/following, minimap, discovery atlas, and time-scale controls (`1x`, `2x`, `5x`, `10x`).

## Non-Functional & Architectural Requirements
- `src/simulation/` **SHALL NOT** import `phaser` or `react` modules (`architecture.test.ts`).
- `SimulationEngine` **SHALL** step deterministically at a fixed `20 Hz` timestep (`FIXED_DT = 0.05s`) via `SimulationClock` and `SeededRandom`.
