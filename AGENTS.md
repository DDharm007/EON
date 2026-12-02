# PRIMORDIA (EON) — Agent Repository Guide

TypeScript + React 19 + Vite 6 + Phaser 3 prehistoric ecosystem simulation governed by **GRAVITAS** Core + workspace rules.
Policy kernel lives in `.agents/skills/gravitas/SKILL.md`; always-on workspace invariants live in `.agents/rules/gravitas-invariants.md` and `GEMINI.md`.

## Kernel (Always True)

1. Read the target file, its tests, and its callers before editing.
2. Respect declared task scope and EON's simulation/rendering boundary (`src/simulation/` stays free of Phaser/React imports).
3. Completion requires fresh passing verification evidence after the final edit (stale or pre-edit passes do not count).
4. Never retry a failed command or edit byte-identically; update diagnosis/strategy first.
5. Verify every acceptance criterion with direct file/command observation.
6. Report unverified gaps or environment limitations honestly.

## Repository Layout

```text
├── .agents/
│   ├── rules/gravitas-invariants.md   # Always-on GRAVITAS invariants
│   └── skills/
│       ├── gravitas/                  # GRAVITAS Core kernel, agents, references, scripts
│       ├── gravitas-highstakes/       # Mandatory checkpoint procedure for destructive/high-risk changes
│       └── gravitas-typescript/       # TypeScript + Vitest verification & type safety guide
├── docs/ARCHITECTURE.md               # Simulation / Phaser / React architecture notes
├── src/
│   ├── App.tsx, main.tsx              # React shell & entry point
│   ├── simulation/                    # Pure TS fixed-timestep sim (zero Phaser/React deps)
│   │   ├── ai/                        # NeedsSystem, AgentKnowledge, AgentMemory, EmergentAgentBrain, HybridAgentBrain, AIProvider, DiscoveryAnalyzer
│   │   ├── characters/                # Initial agent definitions
│   │   ├── communication/             # PrimalLanguage
│   │   ├── core/                      # SimulationEngine, SimulationClock, EventBus, SeededRandom
│   │   ├── interactions/              # InteractionSystem
│   │   ├── navigation/                # Pathfinder (A*), Steering
│   │   ├── wildlife/                  # WildlifeSystem
│   │   ├── world/                     # WorldMap, WorldObjects, WorldPhysics, WeatherSystem
│   │   └── __tests__/                 # architecture.test.ts, expansion.test.ts, simulation.test.ts
│   ├── game/                          # Phaser 3 rendering, procedural sprites, camera, audio, WorldScene
│   ├── ui/                            # React HUD, inspector, minimap, atlas, discovery modals
│   └── styles/hud.css                 # HUD styling
├── GEMINI.md                          # Antigravity workspace rules & verification chain
├── GRAVITAS_MEMORY.md                 # Persistent project context & failure log
├── package.json                       # Scripts: dev, build, preview, typecheck, test
├── tsconfig.json                      # strict: true, noUnusedLocals, noUnusedParameters, noEmit
└── vitest.config.ts                   # Vitest node environment (`src/**/*.test.ts`)
```

## Verification Commands

Run before claiming task completion:
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — `vitest run`
- `npm run build` — `tsc && vite build`

## GRAVITAS Mode & Host Boundaries

- **Active Mode**: **GRAVITAS Core + Workspace Rules** (`.agents/skills/gravitas/`, `.agents/rules/gravitas-invariants.md`, `GEMINI.md`, `GRAVITAS_MEMORY.md`).
- **Doctor check**: run `.agents/skills/gravitas/scripts/doctor.py` with a working Python 3 interpreter to verify canonical Core skill integrity.
- **Limitation**: Native Antigravity lifecycle hooks (`PreToolUse` / `PostToolUse` / `Stop` in `gravitas-native`) are not active unless `agy` CLI (`agy plugin install`) is installed and a Git repository snapshot is available; without active hooks, GRAVITAS enforcement relies on skill/rule adherence plus manual execution of `npm run typecheck`, `npm test`, and `npm run build`.
