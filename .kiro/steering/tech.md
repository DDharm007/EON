---
inclusion: always
---

# Technical Stack & Verification Commands

## Verified Stack (`package.json`)

- **Language**: TypeScript `^5.7.3` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noEmit`)
- **Frontend UI**: React `^19.0.0`, React DOM `^19.0.0`
- **Renderer**: Phaser `^3.88.2`
- **Bundler**: Vite `^6.1.0` + `@vitejs/plugin-react` `^4.3.4`
- **Test Runner**: Vitest `^3.0.6` (`vitest.config.ts`)
- **Backend / Edge Proxy**: Node ESM (`scripts/build-backend.mjs`) + edge runtime `/api/brain` (`backend/api/brain.ts`, `api/brain.ts`, `functions/api/brain.ts`)

## Package Scripts

- `npm install` — Install dependencies
- `npm run dev` — Run Vite development server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Execute all Vitest suites in `src/simulation/__tests__/`:
  - `architecture.test.ts`
  - `backendIntegration.test.ts`
  - `expansion.test.ts`
  - `monitoringAndBackend.test.ts`
  - `simulation.test.ts`
- `npm run build` — Run `tsc && vite build`
- `npm run build:backend` — Bundle backend ESM scripts (`node scripts/build-backend.mjs`)
- `npm run backend:start` — Build and launch `dist-backend/server.mjs`
- `npm run sim:run` — Run headless simulation experiment (`dist-backend/runExperiment.mjs`)
