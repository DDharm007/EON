/**
 * Cloudflare Pages Function (`/api/brain`) for multi-provider prehistoric agent cognition.
 * Supports Cloudflare Workers AI (`env.AI`), Gemini, Groq, and OpenRouter via server env vars.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  AI?: {
    run: (
      model: string,
      input: {
        messages: Array<{ role: 'system' | 'user'; content: string }>;
        max_tokens?: number;
      },
    ) => Promise<{ response?: string }>;
  };
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ thought?: boolean; text?: string }>;
    };
  }>;
}

interface GeminiModelsPayload {
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
}

interface OpenAIChatPayload {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

function extractGeminiCandidateText(payload: GeminiResponsePayload): string {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const nonThought = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text ?? '')
    .join('\n');
  if (nonThought.trim()) return nonThought;
  return parts.map((p) => p.text ?? '').join('\n') || '{}';
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const jsonHeaders = { 'Content-Type': 'application/json' };

  if (request.method === 'GET') {
    let geminiModels: string[] = [];
    if (env.GEMINI_API_KEY) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        );
        if (r.ok) {
          const j = (await r.json()) as GeminiModelsPayload;
          geminiModels = (j.models ?? [])
            .filter(
              (m) =>
                Array.isArray(m.supportedGenerationMethods) &&
                m.supportedGenerationMethods.includes('generateContent'),
            )
            .map((m) => String(m.name ?? '').replace(/^models\//, ''))
            .filter((id) => /^(gemini|gemma)/i.test(id));
        }
      } catch {
        // Non-fatal capability probe fallback
      }
    }
    return new Response(
      JSON.stringify({
        hasGemini: Boolean(env.GEMINI_API_KEY),
        hasCloudflareAi: Boolean(env.AI),
        hasGroq: Boolean(env.GROQ_API_KEY),
        hasOpenRouter: Boolean(env.OPENROUTER_API_KEY),
        geminiModels,
      }),
      { headers: jsonHeaders },
    );
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: jsonHeaders,
    });
  }

  try {
    const body = (await request.json()) as {
      provider?: unknown;
      model?: unknown;
      prompt?: unknown;
      systemPrompt?: unknown;
    };

    const provider = typeof body.provider === 'string' ? body.provider : '';
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const systemPrompt =
      typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
        ? body.systemPrompt.trim()
        : 'Respond with ONLY a valid JSON object.';

    if (!provider || !prompt) {
      return new Response(JSON.stringify({ error: 'Missing provider or prompt' }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    if (provider === 'cloudflare_ai' && env.AI) {
      const out = await env.AI.run(model || '@cf/meta/llama-3.1-8b-instruct-fp8-fast', {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        max_tokens: 320,
      });
      return new Response(JSON.stringify({ text: out.response ?? '{}' }), { headers: jsonHeaders });
    }

    if (provider === 'gemini' && env.GEMINI_API_KEY) {
      const targetModel = model || 'gemini-3.5-flash-lite';
      const isGemma = targetModel.toLowerCase().startsWith('gemma');
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: jsonHeaders,
          body: JSON.stringify({
            systemInstruction: isGemma ? undefined : { parts: [{ text: systemPrompt }] },
            contents: [
              {
                role: 'user',
                parts: [{ text: isGemma ? `${systemPrompt}\n\n${prompt}` : prompt }],
              },
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 450,
              ...(isGemma ? {} : { responseMimeType: 'application/json' }),
            },
          }),
        },
      );
      if (!r.ok) {
        return new Response(await r.text(), { status: r.status, headers: jsonHeaders });
      }
      const j = (await r.json()) as GeminiResponsePayload;
      return new Response(JSON.stringify({ text: extractGeminiCandidateText(j) }), {
        headers: jsonHeaders,
      });
    }

    if (provider === 'groq' && env.GROQ_API_KEY) {
      const targetModel = model || 'openai/gpt-oss-120b';
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { ...jsonHeaders, Authorization: `Bearer ${env.GROQ_API_KEY}` },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 450,
        }),
      });
      if (!r.ok) {
        return new Response(await r.text(), { status: r.status, headers: jsonHeaders });
      }
      const j = (await r.json()) as OpenAIChatPayload;
      return new Response(JSON.stringify({ text: j.choices?.[0]?.message?.content ?? '{}' }), {
        headers: jsonHeaders,
      });
    }

    if (provider === 'openrouter' && env.OPENROUTER_API_KEY) {
      const targetModel = model || 'nvidia/nemotron-3.5-lightning:free';
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { ...jsonHeaders, Authorization: `Bearer ${env.OPENROUTER_API_KEY}` },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 450,
        }),
      });
      if (!r.ok) {
        return new Response(await r.text(), { status: r.status, headers: jsonHeaders });
      }
      const j = (await r.json()) as OpenAIChatPayload;
      return new Response(JSON.stringify({ text: j.choices?.[0]?.message?.content ?? '{}' }), {
        headers: jsonHeaders,
      });
    }

    return new Response(JSON.stringify({ error: 'Provider key not configured on server' }), {
      status: 400,
      headers: jsonHeaders,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
};
