import { PROTO_KEYS, ProtoKey } from '../communication/PrimalLanguage';
import { ActivityType, AIProviderKind, AIUpstreamProvider } from '../types';

export type { AIProviderKind, AIUpstreamProvider };

export interface AIProviderConfig {
  provider: AIProviderKind;
  upstreamProvider?: AIUpstreamProvider;
  model?: string;
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
  maxRetries?: number;
  baseRetryDelayMs?: number;
  maxRequestsPerMinute?: number;
  maxContextChars?: number;
  circuitBreakerThreshold?: number;
  circuitBreakerCooldownMs?: number;
}

export interface ServerBrainCapabilities {
  hasGemini: boolean;
  hasCloudflareAi: boolean;
  hasGroq: boolean;
  hasOpenRouter: boolean;
  geminiModels: string[];
}

export interface AIProviderRequest {
  agentId: string;
  systemPrompt: string;
  contextPrompt: string;
  allowedActivities: readonly ActivityType[];
  validTargetIds: readonly string[];
  modelOverride?: string;
  upstreamProviderOverride?: AIUpstreamProvider;
  endpointOverride?: string;
}

export interface AIProviderSuggestion {
  activity: ActivityType;
  targetId?: string;
  goalLabel?: string;
  expressionKey?: ProtoKey;
  reasoning?: string;
}

export interface AIProviderResult {
  ok: boolean;
  suggestion?: AIProviderSuggestion;
  provider: AIProviderKind;
  model?: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  retries: number;
  error?: string;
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

export interface AITransportResponse {
  status: number;
  bodyText: string;
}

export type AITransport = (
  url: string,
  init: {
    method: 'POST';
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<AITransportResponse>;

const VALID_PROTO_SET = new Set<string>(PROTO_KEYS);

/**
 * Reads non-secret provider configuration from Vite environment variables if available.
 * Never embeds or hardcodes API keys.
 */
export function readAIProviderConfigFromEnv(): AIProviderConfig {
  const viteEnv =
    (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string> }).env) || {};
  const procEnv =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const getVar = (key: string): string | undefined => viteEnv[key] ?? procEnv[key];

  const rawProvider = getVar('VITE_AI_PROVIDER');
  const useProxy = getVar('VITE_AI_USE_PROXY') === 'true';
  const provider: AIProviderKind =
    rawProvider === 'server-proxy' ||
    rawProvider === 'openai-compatible' ||
    rawProvider === 'anthropic' ||
    rawProvider === 'gemini'
      ? rawProvider
      : useProxy
        ? 'server-proxy'
        : 'local-utility';

  const rawUpstream = getVar('VITE_AI_UPSTREAM_PROVIDER');
  const upstreamProvider: AIUpstreamProvider | undefined =
    rawUpstream === 'gemini' ||
    rawUpstream === 'groq' ||
    rawUpstream === 'openrouter' ||
    rawUpstream === 'cloudflare_ai'
      ? rawUpstream
      : provider === 'server-proxy'
        ? 'gemini'
        : undefined;

  return {
    provider,
    upstreamProvider,
    model: getVar('VITE_AI_MODEL') || (provider === 'server-proxy' ? 'gemini-3.5-flash-lite' : undefined),
    endpoint: getVar('VITE_AI_ENDPOINT') || (provider === 'server-proxy' ? '/api/brain' : undefined),
    timeoutMs: getVar('VITE_AI_TIMEOUT_MS') ? Number(getVar('VITE_AI_TIMEOUT_MS')) : 9000,
    maxRetries: getVar('VITE_AI_MAX_RETRIES') ? Number(getVar('VITE_AI_MAX_RETRIES')) : 2,
    maxRequestsPerMinute: getVar('VITE_AI_RATE_LIMIT_RPM') ? Number(getVar('VITE_AI_RATE_LIMIT_RPM')) : 30,
  };
}

export async function probeServerBrainCapabilities(
  endpoint = '/api/brain',
  timeoutMs = 2500,
): Promise<ServerBrainCapabilities | null> {
  if (typeof fetch !== 'function') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}capabilities=1`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Partial<ServerBrainCapabilities>;
    return {
      hasGemini: Boolean(json.hasGemini),
      hasCloudflareAi: Boolean(json.hasCloudflareAi),
      hasGroq: Boolean(json.hasGroq),
      hasOpenRouter: Boolean(json.hasOpenRouter),
      geminiModels: Array.isArray(json.geminiModels)
        ? json.geminiModels.filter((m): m is string => typeof m === 'string')
        : [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function defaultFetchTransport(): AITransport {
  return async (url, init) => {
    const res = await fetch(url, init);
    const bodyText = await res.text();
    return { status: res.status, bodyText };
  };
}

function isTransientStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error('Aborted'));
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        reject(new Error('Aborted'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Provider-agnostic AI request executor with timeout handling, exponential backoff retries,
 * sliding-window rate limiting, circuit breaking, and strict output validation.
 */
export class ResilientAIProvider {
  private readonly config: Required<
    Pick<
      AIProviderConfig,
      | 'provider'
      | 'timeoutMs'
      | 'maxRetries'
      | 'baseRetryDelayMs'
      | 'maxRequestsPerMinute'
      | 'maxContextChars'
      | 'circuitBreakerThreshold'
      | 'circuitBreakerCooldownMs'
    >
  > &
    Pick<AIProviderConfig, 'upstreamProvider' | 'model' | 'endpoint' | 'apiKey'>;
  private readonly transport: AITransport;
  private readonly nowFn: () => number;

  private requestTimestamps: number[] = [];
  private modelCooldowns = new Map<string, number>();
  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;

  private totalRequests = 0;
  private succeeded = 0;
  private failed = 0;
  private totalRetries = 0;
  private rateLimited = 0;
  private circuitRejected = 0;
  private totalPromptTokens = 0;
  private totalCompletionTokens = 0;
  private totalLatencyMs = 0;

  constructor(
    config: AIProviderConfig,
    transport: AITransport = defaultFetchTransport(),
    nowFn: () => number = () => Date.now(),
  ) {
    this.config = {
      provider: config.provider,
      upstreamProvider: config.upstreamProvider,
      model: config.model,
      endpoint: config.endpoint ?? (config.provider === 'server-proxy' ? '/api/brain' : undefined),
      apiKey: config.apiKey,
      timeoutMs: Math.max(200, config.timeoutMs ?? 9000),
      maxRetries: Math.max(0, config.maxRetries ?? 2),
      baseRetryDelayMs: Math.max(0, config.baseRetryDelayMs ?? 350),
      maxRequestsPerMinute: Math.max(1, config.maxRequestsPerMinute ?? 30),
      maxContextChars: Math.max(200, config.maxContextChars ?? 1200),
      circuitBreakerThreshold: Math.max(1, config.circuitBreakerThreshold ?? 6),
      circuitBreakerCooldownMs: Math.max(1000, config.circuitBreakerCooldownMs ?? 30_000),
    };
    this.transport = transport;
    this.nowFn = nowFn;
  }

  isConfigured(): boolean {
    if (this.config.provider === 'local-utility') return false;
    if (this.config.provider === 'server-proxy') {
      return Boolean(this.config.endpoint);
    }
    return Boolean(this.config.endpoint) && Boolean(this.config.model);
  }

  getProviderKind(): AIProviderKind {
    return this.config.provider;
  }

  getEndpoint(): string | undefined {
    return this.config.endpoint;
  }

  isModelInCooldown(modelKey: string): boolean {
    const until = this.modelCooldowns.get(modelKey) ?? 0;
    return this.nowFn() < until;
  }

  getMetrics(): AIProviderMetrics {
    const now = this.nowFn();
    return {
      totalRequests: this.totalRequests,
      succeeded: this.succeeded,
      failed: this.failed,
      retries: this.totalRetries,
      rateLimited: this.rateLimited,
      circuitRejected: this.circuitRejected,
      totalPromptTokens: this.totalPromptTokens,
      totalCompletionTokens: this.totalCompletionTokens,
      averageLatencyMs:
        this.totalRequests > 0 ? Math.round(this.totalLatencyMs / this.totalRequests) : 0,
      circuitState: now < this.circuitOpenUntil ? 'open' : 'closed',
    };
  }

  async think(request: AIProviderRequest, externalSignal?: AbortSignal): Promise<AIProviderResult> {
    const started = this.nowFn();
    this.totalRequests += 1;

    if (!this.isConfigured()) {
      this.failed += 1;
      return {
        ok: false,
        provider: this.config.provider,
        model: this.config.model,
        latencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        retries: 0,
        error: 'External AI provider is not configured',
      };
    }

    if (started < this.circuitOpenUntil) {
      this.circuitRejected += 1;
      this.failed += 1;
      return {
        ok: false,
        provider: this.config.provider,
        model: this.config.model,
        latencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        retries: 0,
        error: 'Circuit breaker open',
      };
    }

    const effectiveModel = request.modelOverride ?? this.config.model;
    const effectiveUpstream = request.upstreamProviderOverride ?? this.config.upstreamProvider ?? 'gemini';
    const effectiveEndpoint = request.endpointOverride ?? this.config.endpoint!;
    const modelCooldownKey = `${effectiveUpstream}:${effectiveModel ?? 'default'}`;

    if (started < (this.modelCooldowns.get(modelCooldownKey) ?? 0)) {
      this.rateLimited += 1;
      this.failed += 1;
      return {
        ok: false,
        provider: this.config.provider,
        model: effectiveModel,
        latencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        retries: 0,
        error: `Model cooldown active for ${modelCooldownKey}`,
      };
    }

    const windowStart = started - 60_000;
    this.requestTimestamps = this.requestTimestamps.filter((ts) => ts > windowStart);
    if (this.requestTimestamps.length >= this.config.maxRequestsPerMinute) {
      this.rateLimited += 1;
      this.failed += 1;
      return {
        ok: false,
        provider: this.config.provider,
        model: effectiveModel,
        latencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        retries: 0,
        error: 'Rate limit exceeded',
      };
    }
    this.requestTimestamps.push(started);

    const boundedContext = request.contextPrompt.slice(0, this.config.maxContextChars);
    const estPromptTokens = estimateTokenCount(request.systemPrompt + boundedContext);

    let retries = 0;
    let lastError = 'Unknown error';
    let lastStatus: number | undefined;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      if (externalSignal?.aborted) {
        lastError = 'Aborted';
        break;
      }
      if (attempt > 0) {
        retries += 1;
        this.totalRetries += 1;
        const backoff = this.config.baseRetryDelayMs * Math.pow(2, attempt - 1);
        try {
          await sleep(backoff, externalSignal);
        } catch {
          lastError = 'Aborted';
          break;
        }
      }

      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), this.config.timeoutMs);
      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

      try {
        const { url, headers, body } = this.buildPayload(
          request.systemPrompt,
          boundedContext,
          effectiveModel,
          effectiveUpstream,
          effectiveEndpoint,
        );
        const res = await this.transport(url, {
          method: 'POST',
          headers,
          body,
          signal: controller.signal,
        });

        clearTimeout(timeoutHandle);
        externalSignal?.removeEventListener('abort', onExternalAbort);

        if (res.status >= 200 && res.status < 300) {
          const parsed = this.parseAndValidateResponse(res.bodyText, request);
          const latencyMs = Math.max(0, this.nowFn() - started);
          this.totalLatencyMs += latencyMs;
          this.totalPromptTokens += parsed.promptTokens ?? estPromptTokens;
          this.totalCompletionTokens += parsed.completionTokens;

          if (parsed.suggestion) {
            this.consecutiveFailures = 0;
            this.succeeded += 1;
            return {
              ok: true,
              suggestion: parsed.suggestion,
              provider: this.config.provider,
              model: effectiveModel,
              latencyMs,
              promptTokens: parsed.promptTokens ?? estPromptTokens,
              completionTokens: parsed.completionTokens,
              retries,
            };
          }

          lastError = parsed.error ?? 'Invalid provider payload';
          break;
        }

        lastStatus = res.status;
        lastError = `HTTP ${res.status}`;
        if (!isTransientStatus(res.status)) {
          break;
        }
      } catch (err) {
        clearTimeout(timeoutHandle);
        externalSignal?.removeEventListener('abort', onExternalAbort);
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? `Timeout after ${this.config.timeoutMs}ms`
            : err instanceof Error
              ? err.message
              : 'Transport failure';
        if (externalSignal?.aborted) break;
      }
    }

    const latencyMs = Math.max(0, this.nowFn() - started);
    this.totalLatencyMs += latencyMs;
    this.failed += 1;
    if (lastStatus === 429) {
      // Rate-limit only cools down this specific model so other providers/models stay active
      this.modelCooldowns.set(modelCooldownKey, this.nowFn() + 20_000);
    } else {
      this.consecutiveFailures += 1;
      if (lastStatus && lastStatus >= 500) {
        this.modelCooldowns.set(modelCooldownKey, this.nowFn() + 7_000);
      }
      if (this.consecutiveFailures >= this.config.circuitBreakerThreshold) {
        this.circuitOpenUntil = this.nowFn() + this.config.circuitBreakerCooldownMs;
      }
    }

    return {
      ok: false,
      provider: this.config.provider,
      model: effectiveModel,
      latencyMs,
      promptTokens: estPromptTokens,
      completionTokens: 0,
      retries,
      error: lastError,
    };
  }

  private buildPayload(
    systemPrompt: string,
    contextPrompt: string,
    model = this.config.model,
    upstreamProvider = this.config.upstreamProvider ?? 'gemini',
    endpoint = this.config.endpoint!,
  ): { url: string; headers: Record<string, string>; body: string } {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.config.provider === 'server-proxy') {
      return {
        url: endpoint,
        headers,
        body: JSON.stringify({
          provider: upstreamProvider,
          model: model ?? 'gemini-3.5-flash-lite',
          systemPrompt,
          prompt: contextPrompt,
        }),
      };
    }

    if (this.config.provider === 'anthropic') {
      if (this.config.apiKey) {
        headers['x-api-key'] = this.config.apiKey;
      }
      headers['anthropic-version'] = '2023-06-01';
      return {
        url: endpoint,
        headers,
        body: JSON.stringify({
          model,
          max_tokens: 180,
          system: systemPrompt,
          messages: [{ role: 'user', content: contextPrompt }],
        }),
      };
    }

    if (this.config.provider === 'gemini') {
      if (this.config.apiKey) {
        headers['x-goog-api-key'] = this.config.apiKey;
      }
      return {
        url: endpoint,
        headers,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: contextPrompt }] }],
          generationConfig: {
            maxOutputTokens: 180,
            responseMimeType: 'application/json',
          },
        }),
      };
    }

    if (this.config.apiKey) {
      headers.Authorization = `Bearer ${this.config.apiKey}`;
    }
    return {
      url: endpoint,
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 180,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: contextPrompt },
        ],
      }),
    };
  }

  private parseAndValidateResponse(
    bodyText: string,
    request: AIProviderRequest,
  ): {
    suggestion?: AIProviderSuggestion;
    promptTokens?: number;
    completionTokens: number;
    error?: string;
  } {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(bodyText);
    } catch {
      return { completionTokens: 0, error: 'Malformed JSON from provider' };
    }

    const obj = rawJson as Record<string, unknown>;
    let contentText: string | undefined;
    let promptTokens: number | undefined;
    let completionTokens = 0;

    if (Array.isArray(obj.choices) && obj.choices[0]) {
      const choice = obj.choices[0] as { message?: { content?: string } };
      contentText = choice.message?.content;
      const usage = obj.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
      promptTokens = usage?.prompt_tokens;
      completionTokens = usage?.completion_tokens ?? estimateTokenCount(contentText ?? '');
    } else if (Array.isArray(obj.content) && obj.content[0]) {
      const block = obj.content[0] as { text?: string };
      contentText = block.text;
      const usage = obj.usage as { input_tokens?: number; output_tokens?: number } | undefined;
      promptTokens = usage?.input_tokens;
      completionTokens = usage?.output_tokens ?? estimateTokenCount(contentText ?? '');
    } else if (Array.isArray(obj.candidates) && obj.candidates[0]) {
      const cand = obj.candidates[0] as { content?: { parts?: Array<{ text?: string }> } };
      contentText = cand.content?.parts?.[0]?.text;
      const usage = obj.usageMetadata as
        | { promptTokenCount?: number; candidatesTokenCount?: number }
        | undefined;
      promptTokens = usage?.promptTokenCount;
      completionTokens = usage?.candidatesTokenCount ?? estimateTokenCount(contentText ?? '');
    } else if (typeof obj.text === 'string') {
      contentText = obj.text;
      completionTokens = estimateTokenCount(obj.text);
    } else if (typeof obj.activity === 'string') {
      contentText = bodyText;
      completionTokens = estimateTokenCount(bodyText);
    }

    if (!contentText) {
      return { promptTokens, completionTokens, error: 'Empty completion content' };
    }

    let decisionJson: Record<string, unknown>;
    try {
      const stripped = contentText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const start = stripped.indexOf('{');
      const end = stripped.lastIndexOf('}');
      const jsonSlice = start !== -1 && end > start ? stripped.slice(start, end + 1) : stripped;
      decisionJson = JSON.parse(jsonSlice) as Record<string, unknown>;
    } catch {
      return { promptTokens, completionTokens, error: 'Completion is not valid JSON' };
    }

    const activity = decisionJson.activity;
    if (typeof activity !== 'string' || !request.allowedActivities.includes(activity as ActivityType)) {
      return { promptTokens, completionTokens, error: `Disallowed activity: ${String(activity)}` };
    }

    let targetId: string | undefined;
    if (decisionJson.targetId !== undefined && decisionJson.targetId !== null) {
      if (
        typeof decisionJson.targetId !== 'string' ||
        !request.validTargetIds.includes(decisionJson.targetId)
      ) {
        return {
          promptTokens,
          completionTokens,
          error: `Invalid targetId: ${String(decisionJson.targetId)}`,
        };
      }
      targetId = decisionJson.targetId;
    }

    const expressionKey =
      typeof decisionJson.expressionKey === 'string' && VALID_PROTO_SET.has(decisionJson.expressionKey)
        ? (decisionJson.expressionKey as ProtoKey)
        : undefined;

    const goalLabel =
      typeof decisionJson.goalLabel === 'string'
        ? decisionJson.goalLabel.replace(/[\r\n\t<>`]/g, ' ').trim().slice(0, 60)
        : undefined;

    return {
      promptTokens,
      completionTokens,
      suggestion: {
        activity: activity as ActivityType,
        targetId,
        goalLabel: goalLabel || undefined,
        expressionKey,
      },
    };
  }
}
