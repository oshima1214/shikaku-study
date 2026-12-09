export type AiTurn = { role: 'user' | 'model'; text: string };
export type AiErrorKind = 'busy' | 'failed';

export class AiError extends Error {
  constructor(
    public kind: AiErrorKind,
    message?: string,
  ) {
    super(message ?? kind);
    this.name = 'AiError';
  }
}

export interface AiProvider {
  generate(history: AiTurn[], system: string): Promise<string>;
}
