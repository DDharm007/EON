# GRAVITAS Memory — PRIMORDIA (EON)

## User / Stack
- Project: `eon-the-first-civilization` (PRIMORDIA / EON)
- Stack: TypeScript `^5.7.3`, React `^19.0.0`, Vite `^6.1.0`, Phaser `^3.88.2`
- TypeScript config (`tsconfig.json`): `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`, `moduleResolution: "bundler"`, `noEmit: true`
- Test runner: Vitest `^3.0.6` (`vitest.config.ts`: `environment: 'node'`, `include: ['src/**/*.test.ts']`) — use `npm test`, NOT `jest`
- Lint: None configured in `package.json` (no `eslint` script or config present)
- Required verification chain: `npm run typecheck && npm test && npm run build`

## Project Layout
- Simulation kernel (framework-agnostic): `src/simulation/`
  - Core loop: `src/simulation/core/SimulationEngine.ts` (`FIXED_DT = 0.05s`), `SimulationClock.ts`, `EventBus.ts`, `SeededRandom.ts`
  - World & physics: `src/simulation/world/WorldMap.ts`, `WorldObjects.ts`, `WorldPhysics.ts`, `WeatherSystem.ts`
  - AI & memory: `src/simulation/ai/` (`EmergentAgentBrain.ts`, `HybridAgentBrain.ts`, `AgentBrain.ts`, `AgentKnowledge.ts`, `AgentMemory.ts`, `NeedsSystem.ts`, `AIProvider.ts`, `DiscoveryAnalyzer.ts`)
  - Wildlife & interactions: `src/simulation/wildlife/WildlifeSystem.ts`, `src/simulation/interactions/InteractionSystem.ts`, `src/simulation/navigation/`
  - Tests: `src/simulation/__tests__/architecture.test.ts`, `expansion.test.ts`, `simulation.test.ts`
- Phaser 3 layer: `src/game/` (`WorldScene.ts`, procedural art generators, entity renderers, camera, audio)
- React HUD: `src/ui/` and `src/App.tsx`

## Conventions
- Keep `src/simulation/` free of Phaser and React imports.
- Never pre-populate agent knowledge or hardcode survival recipes; preserve strict separation between objective world state and per-agent experiential beliefs.
- Avoid `any` and unsafe casts; honor strict TS compiler flags (`noUnusedLocals`, `noUnusedParameters`).
- Keep simulation deterministic on a fixed timestep and responsive at `1x`, `2x`, `5x`, and `10x` speeds; keep AI provider calls non-blocking with safe fallbacks.
- Inspect `docs/ARCHITECTURE.md` before changing cross-layer contracts between `src/simulation/`, `src/game/`, and `src/ui/`.

## Environment Notes
- GRAVITAS Core skills installed under `.agents/skills/` (`gravitas`, `gravitas-highstakes`, `gravitas-typescript`), with always-on rule `.agents/rules/gravitas-invariants.md`.
- Note on Windows environments: if `python3` resolves to a Windows Store alias stub, invoke the concrete Python 3 binary when running `.agents/skills/gravitas/scripts/doctor.py`.

## Session Failures
[none yet]
