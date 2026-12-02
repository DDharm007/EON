---
inclusion: always
---

# EON — Eternity of Agents (Product Steering)

## Product Overview

**EON — Eternity of Agents** (created for **KiroWeen 2026**) is an autonomous prehistoric civilization simulation combining a pure-TypeScript deterministic world engine, 100% procedural 16-bit pixel rendering in Phaser 3, interactive research observability, and a multi-model AI cognitive backend.

- Live Simulation: `https://eon-private.vercel.app/`

## Core Pillars

1. **Ignorance-First Emergence**: Agents (`FOUNDING_PAIR`, `EXTRA_INDIVIDUAL_TEMPLATES`, and dynamic `OFFSPRING_TEMPLATES`) begin with zero pre-loaded spatial memory, zero object beliefs, zero peer trust, and zero discovered proto-words (`architecture.test.ts`). Survival behaviors, foraging, tool use, shelter building, fire use, social trust, and proto-language emerge purely from sensory perception, physiological feedback deltas, and peer observation.
2. **100% Procedural 16-Bit Pixel Art**: `frontend/src/game/art/` generates terrain tiles, animated campfires, stepped dithered firelight halos, flora, wildlife, character bodies across postures/directions, facial expressions, and hand gestures procedurally in code.
3. **Multi-Model AI Architecture**: `HybridAgentBrain` and `ResilientAIProvider` route agent reflection asynchronously through **OpenRouter**, **GroqCloud**, and **Google Gemini** via the server-side proxy (`/api/brain`), with strict JSON allow-list validation and automatic fallback to local `EmergentAgentBrain`.
4. **One-to-One Agent Monitoring & Research Dossiers**: `MonitoringRegistry` and `AgentMonitor` maintain isolated per-agent monitors (`agentToMonitorMap`), feeding `PersistentEventStore` checkpoints and `ReportGenerator` Markdown/HTML/JSON experiment dossiers in `backend/`.
