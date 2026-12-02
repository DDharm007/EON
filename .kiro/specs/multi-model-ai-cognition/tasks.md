# Implementation Plan — Multi-Model AI Cognition & Server Proxy

- [x] 1. Build Resilient Multi-Model Adapter
  - [x] 1.1 Define `AIProviderConfig`, `ServerBrainCapabilities`, `AIProviderRequest`, `AIProviderSuggestion`, `AIProviderResult`, and `AIProviderMetrics` in `src/simulation/ai/AIProvider.ts`. _Requirements: 1.1, 1.2, 1.3_
  - [x] 1.2 Implement `ResilientAIProvider` timeout, exponential backoff retries, rate limiting, circuit breaker, and `AITransport` injection. _Requirements: 1.2, 1.3_
  - [x] 1.3 Implement `HybridAgentBrain` (`ACTIVE_MULTI_BRAIN_POOL`) and `DiscoveryAnalyzer` with non-blocking fallback to `EmergentAgentBrain`. _Requirements: 1.4_

- [x] 2. Build Multi-Runtime Proxy Endpoints (`/api/brain`)
  - [x] 2.1 Implement edge handler in `backend/api/brain.ts` supporting `GET` capability probing and `POST` dispatch across Google Gemini, GroqCloud, and OpenRouter. _Requirements: 2.1, 2.2, 2.3_
  - [x] 2.2 Wire Vercel (`api/brain.ts`, `api/health.ts`) and Cloudflare (`functions/api/brain.ts`) entrypoints plus health checks (`backend/api/health.ts`). _Requirements: 2.1, 2.2_

- [x] 3. Verify Resilience & Security Tests
  - [x] 3.1 Verify prompt sanitization, circuit breaker behavior, and proxy integration in `src/simulation/__tests__/architecture.test.ts` and `src/simulation/__tests__/backendIntegration.test.ts`. _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2_
