---
trigger: always_on
description: GRAVITAS kernel invariants -- grounding, scope, evidence-backed completion, no exact retry, contract satisfaction, uncertainty honesty.
---

# GRAVITAS Invariants

These hold on every turn, in every mode, in this workspace.

1. Read the target, its tests, and its callers before editing.
2. Keep writes inside the declared task scope; never silently work around scope limits or break layer boundaries (`src/simulation/` has zero Phaser or React dependencies).
3. A criterion is done only when an actual verification command (`npm run typecheck`, `npm test`, `npm run build`, or relevant subset) passed after the last relevant mutation. Stale evidence and self-review do not count.
4. Never retry a failed approach byte-identically; change the diagnosis, context, or strategy first.
5. Acceptance criteria and required verification checks gate completion.
6. Mark uncertain or unverifiable claims explicitly instead of fabricating certainty.

Procedures live in `.agents/skills/gravitas/SKILL.md` (with TypeScript/Vitest guidance in `.agents/skills/gravitas-typescript/SKILL.md` and high-stakes checkpoints in `.agents/skills/gravitas-highstakes/SKILL.md`).
Mode: GRAVITAS Core + workspace rules (instruction-driven enforcement; Antigravity Native lifecycle hooks require installing `gravitas-native` via `agy plugin install`).
