---
inclusion: always
---

# Technical Stack & Commands

## Core Technologies

- **Language**: TypeScript `^5.7.3` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noEmit`)
- **Frontend UI**: React `^19.0.0`, React DOM `^19.0.0`
- **Game / Pixel Renderer**: Phaser `^3.88.2`
- **Build Tool**: Vite `^6.1.0` with `@vitejs/plugin-react` `^4.3.4`
- **Testing**: Vitest `^3.0.6` (`src/**/*.test.ts` in Node environment)
- **Backend / Worker Tooling**: Node ESM build pipeline (`scripts/build-backend.mjs`) with multi-provider LLM integration (OpenRouter, GroqCloud, Google Gemini)

## Standard Development & Verification Commands

- `npm install` — Install workspace dependencies
- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Run `vitest run` unit and architectural boundary tests
- `npm run build` — Typecheck and bundle production frontend (`tsc && vite build`)
- `npm run build:backend` — Build backend bundle (`node scripts/build-backend.mjs`)
- `npm run backend:start` — Build and launch backend server (`node dist-backend/server.mjs`)
- `npm run sim:run` — Run headless simulation experiment (`node dist-backend/runExperiment.mjs`)

## Engineering Rules

- Run `npm run typecheck` and `npm test` after any simulation, rendering, or UI modification.
- Never import `phaser` or `react` inside `src/simulation/`.
- Keep the simulation fixed-timestep (`FIXED_DT = 0.05s` / `20 Hz`) deterministic for a given seed.
