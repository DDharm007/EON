# EON — Eternity of Agents: Implementation Tasks

- [x] **1. Deterministic Simulation Kernel & World Physics**
  - Implement `SimulationEngine`, `SimulationClock`, `SeededRandom`, and `EventBus` in `src/simulation/core/`.
  - Implement procedural cave map, world objects, weather, and `WorldPhysics` in `src/simulation/world/`.
  - Implement `Pathfinder` (8-directional A*) and `Steering` in `src/simulation/navigation/`.

- [x] **2. Biological Needs, Knowledge & Action Primitives**
  - Implement `NeedsSystem`, `AgentKnowledge`, and `AgentMemory` in `src/simulation/ai/`.
  - Implement general physical and social action primitives in `src/simulation/interactions/InteractionSystem.ts`.
  - Add wildlife encounters (`WildlifeSystem`) and emergent proto-vocabulary (`PrimalLanguage`).

- [x] **3. Multi-Model AI Cognitive Architecture**
  - Implement local baseline decision engine `EmergentAgentBrain`.
  - Build non-blocking `AIProvider` and `HybridAgentBrain` supporting OpenRouter, GroqCloud, and Google Gemini with rate limiting, retries, circuit breaker, and strict JSON allow-list validation.
  - Add `DiscoveryAnalyzer` and backend/API orchestration in `backend/`, `api/`, and `functions/`.

- [x] **4. 100% Procedural 16-Bit Pixel Renderer & Observer HUD**
  - Build `EnvironmentArtGenerator.ts`, `CharacterSpriteGenerator.ts`, `CharacterRenderer.ts`, `WorldScene.ts`, and `CameraController.ts` in `src/game/`.
  - Build React HUD, Tribe Members list, Inspector, Minimap, Atlas, and discovery overlays in `src/ui/`.

- [x] **5. Architectural Boundaries & Verification**
  - Enforce zero Phaser/React dependencies inside `src/simulation/` via `src/simulation/__tests__/architecture.test.ts`.
  - Verify full suite (`npm run typecheck`, `npm test`, `npm run build`).
