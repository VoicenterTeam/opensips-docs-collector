import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { generateObject } from 'ai';
import { z, ZodSchema } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

export type LLMProviderType = 'google' | 'openai' | 'anthropic';

type ProviderFactory =
  | ReturnType<typeof createGoogleGenerativeAI>
  | ReturnType<typeof createOpenAI>
  | ReturnType<typeof createAnthropic>;

export class LLMProvider {
  private provider!: ProviderFactory;
  private modelName!: string;
  private temperature: number;
  private maxRetries: number;
  private providerType: LLMProviderType;

  /**
   * @description Creates a provider wrapper that can swap between LLM vendors.
   * It's like a travel adapter for AI models, minus the sparks.
   * @param {LLMProviderType} type - Provider selection (google/openai/anthropic).
   * @param {number} temperature - Sampling temperature for generation.
   * @param {number} maxRetries - How many times to retry on validation errors.
   */
  constructor(
    type: LLMProviderType = (process.env.LLM_PROVIDER as LLMProviderType) || 'google',
    temperature: number = 0.0,
    maxRetries: number = 2
  ) {
    this.temperature = temperature;
    this.maxRetries = maxRetries;
    this.providerType = type;
    
    this.initializeProvider(type);
  }

  /**
   * @description Reconfigures the underlying provider at runtime.
   * Useful when CLI flags override the default provider selection.
   * @param {LLMProviderType} type - Provider selection (google/openai/anthropic).
   * @returns {void} Updates internal provider configuration.
   */
  setProvider(type: LLMProviderType): void {
    this.providerType = type;
    this.initializeProvider(type);
  }

  /**
   * @description Initializes the provider-specific client and model mapping.
   * @param {LLMProviderType} type - Provider selection.
   * @returns {void} Updates provider + model fields.
   */
  private initializeProvider(type: LLMProviderType): void {
    switch (type) {
      case 'google':
        const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_API_KEY });
        this.provider = google;
        this.modelName = 'gemini-3-pro-preview';
        break;
      case 'openai':
        const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
        this.provider = openai;
        this.modelName = 'gpt-4o';
        break;
      case 'anthropic':
        const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
        this.provider = anthropic;
        this.modelName = 'claude-3-5-sonnet-20240620';
        break;
      default:
        throw new Error(`Unsupported LLM provider: ${type}`);
    }
  }

  /**
   * @description Generates structured output that must validate against the schema.
   * Retries on validation or provider errors, because perfection is aspirational.
   * @template T
   * @param {string} prompt - User-facing prompt content.
   * @param {ZodSchema<T>} schema - Zod schema for validation.
   * @param {string} [systemPrompt] - Optional system prompt.
   * @returns {Promise<T>} Parsed and validated object output.
   */
  async generate<T>(prompt: string, schema: ZodSchema<T>, systemPrompt?: string): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const result = await generateObject({
          model: this.provider(this.modelName),
          schema,
          prompt,
          system: systemPrompt,
          temperature: this.temperature,
        });

        return result.object;
      } catch (error) {
        lastError = error;
        if (attempt >= this.maxRetries) {
          break;
        }
      }
    }

    const message = lastError instanceof Error ? lastError.message : String(lastError);
    console.error('LLM Generation Error:', message);
    throw lastError;
  }
}
