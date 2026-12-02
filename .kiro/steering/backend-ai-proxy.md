---
inclusion: fileMatch
fileMatchPattern: "{backend,api,functions}/**/*.ts"
---

# Backend & Multi-Model AI Proxy Steering

When modifying `backend/`, `api/`, or `functions/`:

1. **Server-Side Secret Isolation**: Read `GEMINI_API_KEY`, `GROQ_API_KEY`, and `OPENROUTER_API_KEY` strictly from server environment variables (`process.env` / `.env` loaded non-destructively via `loadDotEnvNonDestructive`). Never embed API keys into Vite client bundles (`VITE_*` must stay non-secret).
2. **Capability Contract**: Keep `GET /api/brain` returning the `ServerBrainCapabilities` shape (`hasGemini`, `hasCloudflareAi`, `hasGroq`, `hasOpenRouter`, `geminiModels`) expected by `probeServerBrainCapabilities()` in `src/simulation/ai/AIProvider.ts`.
3. **Resilient Edge Handling**: Validate HTTP method (`GET` / `POST`, returning `405` otherwise), handle Gemini `thought` parts cleanly via `extractGeminiCandidateText`, and return valid JSON on all error paths.
4. **Dossier & Monitoring Integrity**: Preserve 1-to-1 agent-to-monitor mapping verification (`oneToOneMappingsValid`, `totalIsolationViolationsRejected`) inside `CheckpointSnapshot` and `FinalExperimentDossier` in `backend/PersistentEventStore.ts`.
