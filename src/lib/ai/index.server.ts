import 'server-only';
import { createGeminiProvider } from './gemini';
import { AiError, type AiProvider } from './provider';

export function getAiProvider(): AiProvider {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiError('failed', 'GEMINI_API_KEY is not set');
  return createGeminiProvider({ apiKey, model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' });
}
