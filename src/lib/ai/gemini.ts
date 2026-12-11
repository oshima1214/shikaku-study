import { AiError, type AiGenerateOptions, type AiProvider, type AiTurn } from './provider';

export function buildGeminiBody(history: AiTurn[], system: string, model?: string, opts: AiGenerateOptions = {}): object {
  const generationConfig: Record<string, unknown> = { maxOutputTokens: opts.maxOutputTokens ?? 2048, temperature: 0.7 };
  // スケジュールなど、JSON だけで答えてほしいとき
  if (opts.json) generationConfig.responseMimeType = 'application/json';
  // 2.5 Flash 系は答える前に「考える」処理をし、その分も maxOutputTokens に数える。
  // 考えるだけで上限に達して返事が空になるのを防ぐため、考える処理を止める（Flash 系だけが 0 にできる）。
  if (model && /2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig,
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
    async generate(history, system, opts) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(buildGeminiBody(history, system, model, opts)),
          signal: controller.signal,
        });
        if (res.status === 429) throw new AiError('busy', 'Gemini rate limited (429)');
        if (!res.ok) {
          // Google が返す理由（例: API key not valid / model not found）をログ用に添える。鍵は含まれない
          let reason = '';
          try {
            const err = (await res.json()) as { error?: { message?: unknown } };
            if (typeof err.error?.message === 'string') reason = `: ${err.error.message.slice(0, 200)}`;
          } catch {
            // 本文が読めなくても続ける
          }
          throw new AiError('failed', `Gemini HTTP ${res.status}${reason}`);
        }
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
