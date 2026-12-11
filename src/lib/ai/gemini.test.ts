import { describe, it, expect, vi } from 'vitest';
import { buildGeminiBody, createGeminiProvider } from './gemini';
import { AiError } from './provider';

const hist = [{ role: 'user' as const, text: 'こんにちは' }];
const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('buildGeminiBody', () => {
  it('2.5 Flash では考える処理を止める（返事が空になるのを防ぐ）', () => {
    const body = buildGeminiBody([{ role: 'user', text: 'q' }], 'SYS', 'gemini-2.5-flash') as {
      generationConfig: { thinkingConfig?: { thinkingBudget: number } };
    };
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });
  it('ほかのモデルでは thinkingConfig を付けない', () => {
    const body = buildGeminiBody([{ role: 'user', text: 'q' }], 'SYS', 'gemini-2.5-pro') as {
      generationConfig: Record<string, unknown>;
    };
    expect(body.generationConfig).not.toHaveProperty('thinkingConfig');
  });

  it('has the expected shape', () => {
    expect(buildGeminiBody(hist, 'SYS')).toEqual({
      systemInstruction: { parts: [{ text: 'SYS' }] },
      contents: [{ role: 'user', parts: [{ text: 'こんにちは' }] }],
      generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
    });
  });
});

describe('createGeminiProvider', () => {
  const mk = (fetchImpl: typeof fetch, timeoutMs?: number) =>
    createGeminiProvider({ apiKey: 'KEY', model: 'gemini-2.5-flash', fetchImpl, timeoutMs });

  it('joins parts and sends url/headers', async () => {
    const f = vi.fn(async () =>
      ok({ candidates: [{ content: { parts: [{ text: 'こ' }, { text: 'れ' }] } }] }),
    );
    const r = await mk(f as unknown as typeof fetch).generate(hist, 'SYS');
    expect(r).toBe('これ');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('models/gemini-2.5-flash:generateContent');
    expect(init.method).toBe('POST');
    const h = init.headers as Record<string, string>;
    expect(h['x-goog-api-key']).toBe('KEY');
    expect(h['content-type']).toBe('application/json');
  });

  it('429 -> busy', async () => {
    const p = mk((async () => ok({}, 429)) as unknown as typeof fetch);
    await expect(p.generate(hist, 's')).rejects.toMatchObject({ kind: 'busy' });
  });

  it('500 -> failed, without leaking key', async () => {
    const p = mk((async () => ok({}, 500)) as unknown as typeof fetch);
    const e = await p.generate(hist, 's').catch((x) => x);
    expect(e).toBeInstanceOf(AiError);
    expect(e.kind).toBe('failed');
    expect(e.message).not.toContain('KEY');
  });

  it('no candidates -> failed', async () => {
    const p = mk((async () => ok({})) as unknown as typeof fetch);
    await expect(p.generate(hist, 's')).rejects.toMatchObject({ kind: 'failed' });
  });

  it('timeout -> failed', async () => {
    const f = (async (_u: string, init: RequestInit) =>
      new Promise((_, rej) => {
        init.signal?.addEventListener('abort', () => rej(new Error('aborted')));
      })) as unknown as typeof fetch;
    await expect(mk(f, 10).generate(hist, 's')).rejects.toMatchObject({ kind: 'failed' });
  });
});

describe('buildGeminiBody の指定', () => {
  it('JSON だけで答える指定と、答えの長さの上限を渡せる', () => {
    const body = buildGeminiBody([{ role: 'user', text: 'x' }], 'sys', 'gemini-3.5-flash-lite', { json: true, maxOutputTokens: 8192 }) as {
      generationConfig: Record<string, unknown>;
    };
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.maxOutputTokens).toBe(8192);
  });
  it('指定しなければ今までどおり', () => {
    const body = buildGeminiBody([{ role: 'user', text: 'x' }], 'sys') as { generationConfig: Record<string, unknown> };
    expect(body.generationConfig.responseMimeType).toBeUndefined();
    expect(body.generationConfig.maxOutputTokens).toBe(2048);
  });
});
