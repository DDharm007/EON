---
inclusion: fileMatch
fileMatchPattern: "src/simulation/**/*.ts"
---

# Simulation Engine Invariants

When modifying any file under `src/simulation/`:

1. **Zero UI/Renderer Coupling**: Never import `phaser`, `react`, `react-dom`, or browser-only globals assuming DOM availability inside `src/simulation/`. Everything in `src/simulation/` must execute headlessly inside Node (`backend/SimulationBackendServer.ts` and Vitest).
2. **Deterministic Fixed Timestep**: Preserve `FIXED_DT = 0.05` (`20 Hz`) in `src/simulation/core/SimulationEngine.ts` and draw randomness exclusively from `SeededRandom` so runs can be reproduced by seed.
3. **Ignorance-First Constraint**: Never pre-populate `spatialMemory`, `beliefs`, `peerTrust`, or `discoveredWords` on agent creation, and never hardcode crafting recipes in `EmergentAgentBrain` or `HybridAgentBrain` (`src/simulation/__tests__/architecture.test.ts`).
4. **Bounded Memory & Prompt Hygiene**: Keep agent memory and sensory inboxes bounded (`MAX_AGENT_MEMORY`, `MAX_INBOX_SIGNALS`) and sanitize text via `sanitizePromptText` before sending context to external AI providers.
5. **Post-Edit Verification**: Run `npm run typecheck` and `npm test` after every change in `src/simulation/`.
