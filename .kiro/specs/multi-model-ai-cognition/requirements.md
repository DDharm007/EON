# Requirements Document — Multi-Model AI Cognition & Server Proxy

## Introduction

This specification defines EON's resilient multi-model AI cognitive layer (`src/simulation/ai/AIProvider.ts`, `HybridAgentBrain.ts`, `EmergentAgentBrain.ts`, `DiscoveryAnalyzer.ts`) and server-side proxy endpoints (`backend/api/brain.ts`, `api/brain.ts`, `functions/api/brain.ts`) supporting **OpenRouter**, **GroqCloud**, and **Google Gemini**.

## Requirements

### Requirement 1: Resilient Multi-Provider Cognitive Client
**User Story:** As a simulation developer, I want agents to leverage OpenRouter, GroqCloud, and Google Gemini models through a unified adapter without ever stalling the 20 Hz simulation loop.

#### Acceptance Criteria
1.1. **WHEN** reading environment config via `readAIProviderConfigFromEnv()`, **THE SYSTEM SHALL** parse non-secret provider metadata (`AIProviderConfig`) without embedding or hardcoding API keys in client bundles.
1.2. **WHEN** `ResilientAIProvider` dispatches an `AIProviderRequest`, **THE SYSTEM SHALL** enforce configured `timeoutMs`, `maxRetries`, `baseRetryDelayMs`, `maxRequestsPerMinute`, `maxContextChars`, and `circuitBreakerThreshold` / `circuitBreakerCooldownMs`.
1.3. **WHEN** a model returns a candidate response, **THE SYSTEM SHALL** validate `AIProviderSuggestion` strictly against `allowedActivities`, `validTargetIds`, and `PROTO_KEYS`.
1.4. **IF** the circuit breaker opens or a provider request fails, **THE SYSTEM SHALL** degrade cleanly back to deterministic local `EmergentAgentBrain` heuristics (`HybridAgentBrain`).

### Requirement 2: Edge & Node Proxy Security & Provider Routing
**User Story:** As a deployment maintainer, I want `/api/brain` to keep upstream provider API keys strictly on the server while exposing safe capability checks to the frontend.

#### Acceptance Criteria
2.1. **WHEN** handling `GET /api/brain`, **THE SYSTEM SHALL** return `ServerBrainCapabilities` (`hasGemini`, `hasCloudflareAi`, `hasGroq`, `hasOpenRouter`, `geminiModels`) without leaking secret key values.
2.2. **WHEN** handling `POST /api/brain`, **THE SYSTEM SHALL** route requests according to `provider` across server-configured `GEMINI_API_KEY`, `GROQ_API_KEY`, and `OPENROUTER_API_KEY`, returning structured JSON (`405` on unsupported methods).
2.3. **WHEN** parsing Google Gemini candidate responses, **THE SYSTEM SHALL** filter non-thought text parts cleanly via `extractGeminiCandidateText`.
