import { AiError, type AiProvider, type AiTurn } from './provider';

export function buildGeminiBody(history: AiTurn[], system: string): object {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
  };
}

type GeminiResponse = { candidates?: { content?: { parts?: { text?: unknown }[] } }[] };

export function createGeminiProvider(opts: {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): AiProvider {
  const { apiKey, model, fetchImpl = fetch, timeoutMs = 30_000 } = opts;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  return {
    async generate(history, system) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(buildGeminiBody(history, system)),
          signal: controller.signal,
        });
        if (res.status === 429) throw new AiError('busy', 'Gemini rate limited (429)');
        if (!res.ok) throw new AiError('failed', `Gemini HTTP ${res.status}`);
        const json = (await res.json()) as GeminiResponse;
        const parts = json.candidates?.[0]?.content?.parts ?? [];
        const text = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
        if (!text.trim()) throw new AiError('failed', 'Gemini returned no text');
        return text;
      } catch (e) {
        if (e instanceof AiError) throw e;
        throw new AiError('failed', 'Gemini request failed');
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
