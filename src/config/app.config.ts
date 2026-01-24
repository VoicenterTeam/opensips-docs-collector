export interface LLMConfig {
  provider: 'google' | 'openai' | 'anthropic';
  model?: string;
  apiKey?: string;
  temperature?: number;
}

export const APP_CONFIG = {
  defaultProvider: 'google',
  rateLimitDelay: 500, // ms
  maxConcurrency: 5,
  stateDir: './data/state',
  outputDir: './data/processed',
};
