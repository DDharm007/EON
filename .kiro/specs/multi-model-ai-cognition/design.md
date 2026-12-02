# Design Document — Multi-Model AI Cognition & Server Proxy

## Overview

Agents run on `HybridAgentBrain`, pairing deterministic local decision-making (`EmergentAgentBrain`) with asynchronous multi-model reflection routed through `ResilientAIProvider` and `/api/brain`.

## Architecture

```mermaid
sequenceDiagram
  participant Engine as SimulationEngine
  participant Hybrid as HybridAgentBrain (ACTIVE_MULTI_BRAIN_POOL)
  participant Provider as ResilientAIProvider
  participant Proxy as /api/brain (backend/api/brain.ts)
  participant Models as OpenRouter / GroqCloud / Gemini

  Engine->>Hybrid: decideNextAction(agent, ctx)
  Hybrid-->>Engine: Immediate EmergentAgentBrain baseline plan
  Hybrid->>Provider: Async AIProviderRequest (bounded + sanitized prompt)
  Provider->>Proxy: POST /api/brain (provider, model, prompt, systemPrompt)
  Proxy->>Models: Authenticated server-side API call
  Models-->>Proxy: JSON completion
  Proxy-->>Provider: Extracted structured payload
  Provider-->>Hybrid: Validated AIProviderSuggestion + metrics
```

## Core Types (`src/simulation/ai/AIProvider.ts`)

```ts
export interface ServerBrainCapabilities {
  hasGemini: boolean;
  hasCloudflareAi: boolean;
  hasGroq: boolean;
  hasOpenRouter: boolean;
  geminiModels: string[];
}

export interface AIProviderMetrics {
  totalRequests: number;
  succeeded: number;
  failed: number;
  retries: number;
  rateLimited: number;
  circuitRejected: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  averageLatencyMs: number;
  circuitState: 'closed' | 'open';
}
```

## Error Handling

- Rate-limit exhaustion increments `rateLimited` and returns a structured `AIProviderResult` with `ok: false`.
- Consecutive failures exceeding `circuitBreakerThreshold` flip `circuitState` to `'open'` for `circuitBreakerCooldownMs` while incrementing `circuitRejected`.
- Non-JSON or out-of-allow-list suggestions (`activity`, `targetId`, `expressionKey`) are rejected safely without affecting agent simulation state.

## Testing Strategy

- Injectable `AITransport` allows offline unit testing of retries, circuit breaker opening/recovery, token telemetry, and invalid output sanitization in `src/simulation/__tests__/architecture.test.ts` and `backendIntegration.test.ts`.
