# GRAVITAS — Antigravity Rules (PRIMORDIA / EON)

When executing coding tasks in this repository, follow the GRAVITAS canonical policy kernel in `.agents/skills/gravitas/SKILL.md`, paired with `.agents/skills/gravitas-typescript/SKILL.md` for TypeScript/Vitest work and `.agents/skills/gravitas-highstakes/SKILL.md` for irreversible or structural changes. Check `GRAVITAS_MEMORY.md` at task start for project conventions and past failures.

## Non-Negotiable (6 Kernel Invariants — canonical: `.agents/skills/gravitas/SKILL.md`)

1. **Ground before mutating** — read the target file, its tests, and its callers before editing.
2. **Stay in declared scope** — keep edits strictly within task scope and architectural boundaries.
3. **Completion needs evidence** — claim done only after fresh passing runs (`npm run typecheck`, `npm test`, `npm run build`) executed after the last edit.
4. **Never exact-retry a failure** — change the diagnosis, context, or strategy before retrying.
5. **Satisfy the contract** — meet every acceptance criterion and verification gate before finishing.
6. **Say what you can't verify** — explicitly state anything that could not be verified or run.

## Project-Specific Boundaries (PRIMORDIA / EON)

- **Simulation Isolation**: Keep `src/simulation/` completely independent of Phaser (`src/game/`) and React (`src/ui/`).
- **No Agent Omniscience**: Preserve strict separation between objective world state (`WorldMap`, `WorldObjects`, `WorldPhysics`) and per-agent knowledge/memory (`AgentKnowledge`, `AgentMemory`). Agents start ignorant without pre-seeded food/danger/recipe knowledge.
- **No Scripted Progression / No Fake UI**: World behavior and discoveries must emerge from simulation state; every interactive UI control must reflect and affect live simulation state.
- **Performance & Resilience**: Preserve fixed-timestep determinism (`FIXED_DT` in `SimulationEngine`) at `1x / 2x / 5x / 10x`, and keep external AI calls (`AIProvider`, `HybridAgentBrain`) non-blocking with safe fallbacks.

## Planning Mode Selection

Choose the lightest tier warranted by task risk and blast radius (see `.agents/skills/gravitas/SKILL.md`):
- `direct` (trivial/localized edits)
- `compact` (multi-file or dependent changes)
- `deep` (cross-layer architectural changes, simulation physics/AI rewrites, high-stakes edits)
- `replan` (when assumptions break during execution)

## Verification

Run EON's project verification chain and cite observed output after the final edit:
- Typecheck: `npm run typecheck` (`tsc --noEmit`)
- Tests: `npm test` (`vitest run`)
- Production build: `npm run build` (`tsc && vite build`)

## Output Format

```markdown
## What Changed
[files changed and exact behavior implemented]

## Evidence
[verbatim command results observed after the final edit]

## Why
[concise rationale and unverified boundaries, if any]
```

## Deep-Dive Resources

Load from `.agents/skills/gravitas/` only when task complexity warrants it:
- `.agents/skills/gravitas/references/reconnaissance.md` — pre-edit discovery
- `.agents/skills/gravitas/references/verification.md` & `resources/verification-engine.md` — evidence & regression checks
- `.agents/skills/gravitas/references/delegation.md` & `agents/` — investigator, verifier, impact-auditor, planner roles
- `.agents/skills/gravitas/resources/adversarial-critique.md` — challenging risky plans
- `.agents/skills/gravitas/resources/memory-protocol.md` — updating `GRAVITAS_MEMORY.md` / session failure logs
