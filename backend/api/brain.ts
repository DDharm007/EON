/**
 * Edge Backend Proxy (`/api/brain`) for multi-provider prehistoric agent cognition.
 * Supports Gemini, Groq, and OpenRouter via server-side environment variables
 * without exposing API secrets to client code.
 */

export const config = { runtime: 'edge' };

interface GeminiCandidatePart {
  thought?: boolean;
  text?: string;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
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

export default async function handler(request: Request): Promise<Response> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const env = proc?.env ?? {};
  const geminiKey = env.GEMINI_API_KEY ?? '';
  const groqKey = env.GROQ_API_KEY ?? '';
  const openRouterKey = env.OPENROUTER_API_KEY ?? '';
  const jsonHeaders = { 'Content-Type': 'application/json' };

  if (request.method === 'GET') {
    return new Response(
      JSON.stringify({
        hasGemini: Boolean(geminiKey),
        hasCloudflareAi: false,
        hasGroq: Boolean(groqKey),
        hasOpenRouter: Boolean(openRouterKey),
        geminiModels: [],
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

    if (provider === 'gemini' && geminiKey) {
      const targetModel = model || 'gemini-3.5-flash-lite';
      const isGemma = targetModel.toLowerCase().startsWith('gemma');
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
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
        status: r.status,
        headers: jsonHeaders,
      });
    }

    if (provider === 'groq' && groqKey) {
      const targetModel = model || 'openai/gpt-oss-120b';
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { ...jsonHeaders, Authorization: `Bearer ${groqKey}` },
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
        status: r.status,
        headers: jsonHeaders,
      });
    }

    if (provider === 'openrouter' && openRouterKey) {
      const targetModel = model || 'nvidia/nemotron-3.5-lightning:free';
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { ...jsonHeaders, Authorization: `Bearer ${openRouterKey}` },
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
        status: r.status,
        headers: jsonHeaders,
      });
    }

    return new Response(JSON.stringify({ error: 'Provider not configured' }), {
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
}
