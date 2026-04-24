import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createCerebras } from '@ai-sdk/cerebras';
import { generateObject, generateText } from 'ai';
import { ZodSchema, ZodError, ZodIssue } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
// Note: dotenv must be configured in index.ts before this module is imported

export type LLMProviderType = 'cerebras' | 'google' | 'openai' | 'anthropic';

/**
 * @description Represents a specific model configuration in the failover chain.
 */
interface ModelConfig {
  provider: LLMProviderType;
  model: string;
  label: string;
  timeoutMs: number;
}

type ProviderFactory =
  | ReturnType<typeof createCerebras>
  | ReturnType<typeof createGoogleGenerativeAI>
  | ReturnType<typeof createOpenAI>
  | ReturnType<typeof createAnthropic>;

/**
 * @description Maximum prompt length (characters) before skipping Cerebras.
 * Cerebras supports a 200K context window, but the text+parse strategy (prompt-injected
 * JSON schema + manual parsing) becomes less reliable on very large inputs. 100K chars
 * (~25K tokens) is a practical upper bound that covers all documentation pages in this
 * project. Truly enormous prompts are skipped to avoid wasting inference time before
 * inevitably timing out; the existing failover chain handles any failures gracefully.
 */
const MAX_CEREBRAS_PROMPT_LENGTH = 100_000;

/**
 * @description Default failover chain: Cerebras GLM -> Google Flash -> Google Flash Lite.
 * Cerebras leads at ~1000 tok/s; Google models provide fallback with larger context windows.
 */
const DEFAULT_MODEL_CHAIN: ModelConfig[] = [
  { provider: 'cerebras', model: 'zai-glm-4.7', label: 'cerebras-glm', timeoutMs: 90_000 },
  { provider: 'google', model: 'gemini-3-flash-preview', label: 'google-flash', timeoutMs: 120_000 },
  { provider: 'google', model: 'gemini-2.5-flash-lite-preview-09-2025', label: 'google-flash-lite', timeoutMs: 90_000 },
];

export class LLMProvider {
  private provider!: ProviderFactory;
  private modelName!: string;
  private temperature: number;
  private maxRetries: number;
  private requestTimeoutMs: number;
  private waitLogIntervalMs: number;
  private providerType: LLMProviderType;
  private modelChain: ModelConfig[];
  private currentModelIndex: number = 0;

  /**
   * @description Creates a provider wrapper that can swap between LLM vendors and models.
   * Supports a configurable failover chain: Cerebras GLM -> Google Flash -> Google Flash Lite.
   * @param {LLMProviderType} type - Initial provider selection (cerebras/google/openai/anthropic).
   * @param {number} temperature - Sampling temperature for generation.
   * @param {number} maxRetries - How many times to retry on validation errors per model.
   */
  constructor(
    type: LLMProviderType = (process.env.LLM_PROVIDER as LLMProviderType) || 'cerebras',
    temperature: number = 0.0,
    maxRetries: number = 2
  ) {
    this.temperature = temperature;
    this.maxRetries = maxRetries;
    this.requestTimeoutMs = Number(process.env.LLM_REQUEST_TIMEOUT_MS ?? 120000);
    this.waitLogIntervalMs = Number(process.env.LLM_WAIT_LOG_INTERVAL_MS ?? 30000);
    this.providerType = type;
    
    // Build model chain filtered by available API keys
    this.modelChain = this.buildModelChain();
    
    // Initialize with first available model (or use defaults if no keys)
    if (this.modelChain.length > 0) {
      this.initializeModel(this.modelChain[0]);
    } else {
      // Allow initialization without API keys (will fail at generate time)
      console.warn('[llm] warning: No API keys configured. Generation will fail.');
      this.initializeProvider(type);
    }

    console.info('[llm] config', {
      provider: this.providerType,
      model: this.modelName,
      timeoutMs: this.requestTimeoutMs,
      maxRetries: this.maxRetries,
      waitLogIntervalMs: this.waitLogIntervalMs,
      modelChain: this.modelChain.map((m) => m.label),
      hasCerebrasKey: Boolean(process.env.CEREBRAS_API_KEY),
      hasGoogleKey: Boolean(process.env.GOOGLE_API_KEY),
      hasOpenAIKey: Boolean(process.env.OPENAI_API_KEY),
      hasAnthropicKey: Boolean(process.env.ANTHROPIC_API_KEY),
    });
  }

  /**
   * @description Builds the model failover chain filtered by available API keys.
   * @returns {ModelConfig[]} Ordered list of available models.
   */
  private buildModelChain(): ModelConfig[] {
    return DEFAULT_MODEL_CHAIN.filter((config) => this.hasProviderKey(config.provider));
  }

  /**
   * @description Reconfigures the underlying provider at runtime.
   * @param {LLMProviderType} type - Provider selection (cerebras/google/openai/anthropic).
   * @returns {void} Updates internal provider configuration.
   */
  setProvider(type: LLMProviderType): void {
    this.providerType = type;
    this.initializeProvider(type);
  }

  /**
   * @description Initializes a specific model from the chain.
   * @param {ModelConfig} config - Model configuration to initialize.
   * @returns {void} Updates provider + model fields.
   */
  private initializeModel(config: ModelConfig): void {
    this.providerType = config.provider;
    this.modelName = config.model;
    this.initializeProvider(config.provider, config.model);
  }

  /**
   * @description Initializes the provider-specific client and model mapping.
   * @param {LLMProviderType} type - Provider selection.
   * @param {string} [modelOverride] - Optional model name override.
   * @returns {void} Updates provider + model fields.
   */
  private initializeProvider(type: LLMProviderType, modelOverride?: string): void {
    switch (type) {
      case 'cerebras': {
        const cerebras = createCerebras({ apiKey: process.env.CEREBRAS_API_KEY });
        this.provider = cerebras;
        this.modelName = modelOverride ?? process.env.LLM_CEREBRAS_MODEL ?? 'zai-glm-4.7';
        console.info('[llm] provider:ready', { provider: 'cerebras', model: this.modelName });
        break;
      }
      case 'google': {
        const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_API_KEY });
        this.provider = google;
        this.modelName = modelOverride ?? process.env.LLM_GOOGLE_MODEL ?? 'gemini-3-pro-preview';
        console.info('[llm] provider:ready', { provider: 'google', model: this.modelName });
        break;
      }
      case 'openai': {
        const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
        this.provider = openai;
        this.modelName = modelOverride ?? process.env.LLM_OPENAI_MODEL ?? 'gpt-4o';
        console.info('[llm] provider:ready', { provider: 'openai', model: this.modelName });
        break;
      }
      case 'anthropic': {
        const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
        this.provider = anthropic;
        this.modelName = modelOverride ?? process.env.LLM_ANTHROPIC_MODEL ?? 'claude-haiku-4-5-20251001';
        console.info('[llm] provider:ready', { provider: 'anthropic', model: this.modelName });
        break;
      }
      default:
        throw new Error(`Unsupported LLM provider: ${type}`);
    }
  }

  /**
   * @description Checks if a provider has the required API key configured.
   * @param {LLMProviderType} provider - Provider to validate.
   * @returns {boolean} True when the API key exists.
   */
  private hasProviderKey(provider: LLMProviderType): boolean {
    if (provider === 'cerebras') return Boolean(process.env.CEREBRAS_API_KEY);
    if (provider === 'google') return Boolean(process.env.GOOGLE_API_KEY);
    if (provider === 'openai') return Boolean(process.env.OPENAI_API_KEY);
    return Boolean(process.env.ANTHROPIC_API_KEY);
  }

  /**
   * @description Wraps a promise with a timeout guard.
   * @template T
   * @param {Promise<T>} promise - The promise to timebox.
   * @param {number} timeoutMs - Timeout in milliseconds.
   * @returns {Promise<T>} The resolved promise or a timeout error.
   */
  private withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error(`LLM request timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      promise
        .then((result) => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch((error) => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  /**
   * @description Recursively strips JSON Schema fields that Cerebras doesn't support:
   * pattern, format, minItems, maxItems. Also injects additionalProperties:false
   * on every object, which Cerebras requires for strict mode.
   * @param {Record<string, unknown>} node - A JSON Schema node to sanitize.
   * @returns {Record<string, unknown>} The sanitized node (mutated in-place for performance).
   */
  private sanitizeSchemaForCerebras(node: Record<string, unknown>): Record<string, unknown> {
    if (typeof node !== 'object' || node === null) return node;

    const UNSUPPORTED_FIELDS = ['pattern', 'format', 'minItems', 'maxItems'];
    for (const field of UNSUPPORTED_FIELDS) {
      delete node[field];
    }

    if (node['type'] === 'object') {
      node['additionalProperties'] = false;
    }

    if (node['properties'] && typeof node['properties'] === 'object') {
      for (const value of Object.values(node['properties'] as Record<string, unknown>)) {
        if (typeof value === 'object' && value !== null) {
          this.sanitizeSchemaForCerebras(value as Record<string, unknown>);
        }
      }
    }

    if (node['items'] && typeof node['items'] === 'object') {
      this.sanitizeSchemaForCerebras(node['items'] as Record<string, unknown>);
    }

    if (node['$defs'] && typeof node['$defs'] === 'object') {
      for (const value of Object.values(node['$defs'] as Record<string, unknown>)) {
        if (typeof value === 'object' && value !== null) {
          this.sanitizeSchemaForCerebras(value as Record<string, unknown>);
        }
      }
    }

    if (Array.isArray(node['anyOf'])) {
      for (const variant of node['anyOf']) {
        if (typeof variant === 'object' && variant !== null) {
          this.sanitizeSchemaForCerebras(variant as Record<string, unknown>);
        }
      }
    }

    if (Array.isArray(node['allOf'])) {
      for (const variant of node['allOf']) {
        if (typeof variant === 'object' && variant !== null) {
          this.sanitizeSchemaForCerebras(variant as Record<string, unknown>);
        }
      }
    }

    if (Array.isArray(node['oneOf'])) {
      for (const variant of node['oneOf']) {
        if (typeof variant === 'object' && variant !== null) {
          this.sanitizeSchemaForCerebras(variant as Record<string, unknown>);
        }
      }
    }

    return node;
  }

  /**
   * @description Extracts JSON from LLM text output, stripping markdown code fences.
   * @param {string} text - Raw LLM output text.
   * @returns {unknown} Parsed JSON value.
   */
  private extractJSON(text: string): unknown {
    let cleaned = text.trim();
    const fenceMatch = cleaned.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/);
    if (fenceMatch) {
      cleaned = fenceMatch[1].trim();
    }
    return JSON.parse(cleaned);
  }

  /**
   * @description Recursively cleans LLM JSON output to survive Zod validation.
   * Handles two common Cerebras quirks:
   *  1. Explicit null for optional fields → removes the key (Zod .optional() wants absent, not null)
   *  2. Non-ISO datetime strings → attempts coercion to ISO 8601, strips if impossible
   * @param {unknown} obj - The parsed JSON value to clean.
   * @returns {unknown} The sanitized structure.
   */
  private cleanLLMOutput(obj: unknown): unknown {
    if (obj === null || obj === undefined) return obj;

    if (Array.isArray(obj)) {
      return obj.map((item) => this.cleanLLMOutput(item));
    }

    if (typeof obj === 'object') {
      const cleaned: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        if (value === null) continue;

        if (typeof value === 'string' && this.isDatetimeField(key)) {
          const iso = this.coerceToISO(value);
          if (iso) {
            cleaned[key] = iso;
          }
          continue;
        }

        cleaned[key] = this.cleanLLMOutput(value);
      }
      return cleaned;
    }

    return obj;
  }

  /**
   * @description Checks if a field name is likely a datetime field.
   * @param {string} key - JSON field name.
   * @returns {boolean} True for known datetime field names.
   */
  private isDatetimeField(key: string): boolean {
    return key === 'last_updated' || key === 'extracted_at' ||
           key.endsWith('_at') || key.endsWith('_date');
  }

  /**
   * @description Attempts to coerce a string into a valid ISO 8601 datetime.
   * Returns null if the string is gibberish that Date can't parse.
   * @param {string} value - Candidate datetime string.
   * @returns {string | null} ISO string or null if unrecoverable.
   */
  private coerceToISO(value: string): string | null {
    if (!value || value.trim() === '') return null;

    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
    if (isoRegex.test(value)) return value;

    const parsed = new Date(value);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }

    return null;
  }

  /**
   * @description Attempts to patch missing required fields by inspecting Zod validation errors.
   * When the LLM omits a required field, Zod reports it as "Required" with the expected type.
   * This injects sensible defaults: "" for strings, [] for arrays, false for booleans.
   * @template T
   * @param {unknown} data - The cleaned JSON data that failed validation.
   * @param {ZodSchema<T>} schema - The Zod schema to validate against.
   * @returns {{ data: T; patched: boolean }} The validated data and whether patching was needed.
   * @throws {ZodError} Re-throws if patching can't fix all issues.
   */
  private patchAndValidate<T>(data: unknown, schema: ZodSchema<T>): { data: T; patched: boolean } {
    const first = schema.safeParse(data);
    if (first.success) {
      return { data: first.data, patched: false };
    }

    let obj = data as Record<string, unknown>;
    let didPatch = false;

    for (const issue of first.error.issues) {
      if (issue.code !== 'invalid_type' || issue.message !== 'Required') continue;

      const defaultForType = this.defaultForExpected(issue);
      if (defaultForType === undefined) continue;

      this.setNestedValue(obj, issue.path, defaultForType);
      didPatch = true;
    }

    if (!didPatch) throw first.error;

    const second = schema.safeParse(obj);
    if (second.success) {
      console.info('[llm] patch:applied', {
        patchedFields: first.error.issues
          .filter((i) => i.code === 'invalid_type' && i.message === 'Required')
          .map((i) => i.path.join('.')),
      });
      return { data: second.data, patched: true };
    }

    throw second.error;
  }

  /**
   * @description Returns a sensible default value for a Zod "Required" error based on expected type.
   * @param {ZodIssue} issue - The Zod validation issue.
   * @returns {unknown} Default value or undefined if no safe default exists.
   */
  private defaultForExpected(issue: ZodIssue): unknown {
    if (issue.code !== 'invalid_type') return undefined;
    const expected = (issue as { expected?: string }).expected;
    if (expected === 'string') return '';
    if (expected === 'array') return [];
    if (expected === 'boolean') return false;
    if (expected === 'number') return 0;
    return undefined;
  }

  /**
   * @description Sets a value at a nested path in an object, creating intermediate objects/arrays as needed.
   * @param {Record<string, unknown>} obj - The root object.
   * @param {Array<string | number>} path - Path segments (strings for object keys, numbers for array indices).
   * @param {unknown} value - The value to set.
   */
  private setNestedValue(obj: Record<string, unknown>, path: Array<string | number>, value: unknown): void {
    let current: unknown = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const segment = path[i];
      if (current === null || current === undefined || typeof current !== 'object') return;

      if (Array.isArray(current)) {
        current = current[segment as number];
      } else {
        current = (current as Record<string, unknown>)[segment as string];
      }
    }

    const lastKey = path[path.length - 1];
    if (current === null || current === undefined || typeof current !== 'object') return;

    if (Array.isArray(current)) {
      current[lastKey as number] = value;
    } else {
      (current as Record<string, unknown>)[lastKey as string] = value;
    }
  }

  /**
   * @description Cerebras-specific generation path: uses generateText with a sanitized
   * JSON Schema instruction in the prompt, then parses + validates with Zod.
   * Cerebras doesn't support pattern/format in structured output, so we bypass
   * the provider's schema validation entirely.
   * @template T
   * @param {string} prompt - User-facing prompt content.
   * @param {ZodSchema<T>} schema - Zod schema for post-generation validation.
   * @param {string | undefined} systemPrompt - Optional system prompt.
   * @param {string} label - Model label for logging.
   * @param {number} modelIdx - 0-based index in the failover chain.
   * @returns {Promise<T>} Parsed and validated output.
   */
  private async generateWithCerebras<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt: string | undefined,
    label: string,
    modelIdx: number,
    timeoutMs: number
  ): Promise<T> {
    const rawJsonSchema = zodToJsonSchema(schema) as Record<string, unknown>;
    const sanitized = this.sanitizeSchemaForCerebras(structuredClone(rawJsonSchema));
    const schemaInstruction = `\n\nRespond ONLY with valid JSON (no markdown, no explanation) matching this JSON Schema.\nIMPORTANT RULES:\n- Never use null values. Omit optional fields entirely instead of setting them to null.\n- For required string fields use "" if unknown. For required array fields use [] if empty.\n- All datetime fields (extracted_at, last_updated, etc.) MUST be ISO 8601 format: "2024-01-15T00:00:00.000Z"\n- Version strings MUST be MAJOR.MINOR only (e.g., "3.6", not "3.6.0")\n${JSON.stringify(sanitized, null, 2)}`;
    const fullPrompt = prompt + schemaInstruction;

    const attemptStart = Date.now();
    const waitInterval = this.waitLogIntervalMs > 0
      ? setInterval(() => {
          console.info('[llm] generate:waiting', {
            model: label,
            modelIdx: modelIdx + 1,
            totalModels: this.modelChain.length,
            elapsedMs: Date.now() - attemptStart,
            timeoutMs,
          });
        }, this.waitLogIntervalMs)
      : null;

    try {
      const result = await this.withTimeout(
        generateText({
          model: this.provider(this.modelName),
          prompt: fullPrompt,
          system: systemPrompt,
          temperature: this.temperature,
        }),
        timeoutMs
      );

      console.info('[llm] generate:textDone', {
        model: label,
        durationMs: Date.now() - attemptStart,
        responseLength: result.text.length,
      });

      if (result.text.length === 0) {
        throw new Error('Empty response from model');
      }

      const parsed = this.extractJSON(result.text);
      const cleaned = this.cleanLLMOutput(parsed);
      const { data, patched } = this.patchAndValidate(cleaned, schema);

      if (patched) {
        console.info('[llm] generate:patched', { model: label });
      }

      return data;
    } finally {
      if (waitInterval) clearInterval(waitInterval);
    }
  }

  /**
   * @description Standard generation path: uses generateObject with the Zod schema
   * directly. Used for providers that support the full JSON Schema spec (Google, OpenAI, Anthropic).
   * @template T
   * @param {string} prompt - User-facing prompt content.
   * @param {ZodSchema<T>} schema - Zod schema for structured output.
   * @param {string | undefined} systemPrompt - Optional system prompt.
   * @param {string} label - Model label for logging.
   * @param {number} modelIdx - 0-based index in the failover chain.
   * @returns {Promise<T>} Structured output.
   */
  private async generateWithObject<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt: string | undefined,
    label: string,
    modelIdx: number,
    timeoutMs: number
  ): Promise<T> {
    const attemptStart = Date.now();
    const waitInterval = this.waitLogIntervalMs > 0
      ? setInterval(() => {
          console.info('[llm] generate:waiting', {
            model: label,
            modelIdx: modelIdx + 1,
            totalModels: this.modelChain.length,
            elapsedMs: Date.now() - attemptStart,
            timeoutMs,
          });
        }, this.waitLogIntervalMs)
      : null;

    try {
      const result = await this.withTimeout(
        generateObject({
          model: this.provider(this.modelName),
          prompt,
          system: systemPrompt,
          schema,
          temperature: this.temperature,
        }),
        timeoutMs
      );

      console.info('[llm] generate:objectDone', {
        model: label,
        durationMs: Date.now() - attemptStart,
      });

      return result.object;
    } finally {
      if (waitInterval) clearInterval(waitInterval);
    }
  }

  /**
   * @description Generates structured output with failover across the model chain.
   * Cerebras models use generateText + sanitized JSON Schema in the prompt.
   * All other providers use generateObject with native structured output.
   * Each model gets up to maxRetries attempts before moving to the next.
   * @template T
   * @param {string} prompt - User-facing prompt content.
   * @param {ZodSchema<T>} schema - Zod schema for validation / structured output.
   * @param {string} [systemPrompt] - Optional system prompt.
   * @returns {Promise<T>} Parsed and validated object output.
   */
  async generate<T>(prompt: string, schema: ZodSchema<T>, systemPrompt?: string): Promise<T> {
    let lastError: unknown;
    let succeeded = false;
    const promptLength = prompt.length;
    const systemPromptLength = systemPrompt?.length ?? 0;

    const originalModelIndex = this.currentModelIndex;
    console.info('[llm] failover:chain', {
      models: this.modelChain.map((m) => m.label),
      startIndex: originalModelIndex,
    });

    try {
      for (let modelIdx = 0; modelIdx < this.modelChain.length; modelIdx++) {
        const modelConfig = this.modelChain[modelIdx];

        if (modelIdx !== this.currentModelIndex ||
            this.modelName !== modelConfig.model) {
          console.info('[llm] failover:switch', {
            from: this.modelChain[this.currentModelIndex]?.label,
            to: modelConfig.label,
          });
          this.currentModelIndex = modelIdx;
          this.initializeModel(modelConfig);
        }

        const isCerebras = modelConfig.provider === 'cerebras';
        const strategy = isCerebras ? 'text+parse' : 'generateObject';

        if (isCerebras && promptLength > MAX_CEREBRAS_PROMPT_LENGTH) {
          console.info('[llm] generate:skip', {
            model: modelConfig.label,
            reason: 'prompt exceeds Cerebras limit',
            promptLength,
            maxLength: MAX_CEREBRAS_PROMPT_LENGTH,
          });
          continue;
        }

        const baseTimeoutMs = modelConfig.timeoutMs ?? this.requestTimeoutMs;
        const timeoutMs = promptLength > 30_000
          ? Math.round(baseTimeoutMs * 2)
          : promptLength > 15_000
            ? Math.round(baseTimeoutMs * 1.5)
            : baseTimeoutMs;

        console.info('[llm] generate:start', {
          modelIdx: modelIdx + 1,
          totalModels: this.modelChain.length,
          model: modelConfig.label,
          provider: modelConfig.provider,
          modelName: modelConfig.model,
          strategy,
          promptLength,
          systemPromptLength,
          timeoutMs,
        });

        for (let attempt = 0; attempt < this.maxRetries; attempt++) {
          try {
            const result = isCerebras
              ? await this.generateWithCerebras(prompt, schema, systemPrompt, modelConfig.label, modelIdx, timeoutMs)
              : await this.generateWithObject(prompt, schema, systemPrompt, modelConfig.label, modelIdx, timeoutMs);

            console.info('[llm] generate:done', {
              model: modelConfig.label,
              attempt: attempt + 1,
              strategy,
            });

            succeeded = true;
            return result;
          } catch (error) {
            lastError = error;
            const msg = error instanceof Error ? error.message : String(error);
            const name = error instanceof Error ? error.name : undefined;

            console.warn('[llm] generate:attempt:failed', {
              model: modelConfig.label,
              attempt: attempt + 1,
              maxRetries: this.maxRetries,
              strategy,
              message: msg,
              name,
            });

            const isFatal = msg.includes('timed out') ||
              msg.includes('401') ||
              msg.includes('403') ||
              msg.includes('Empty response');

            if (isFatal) {
              console.warn('[llm] generate:fatal', {
                model: modelConfig.label,
                message: msg,
                nextModel: this.modelChain[modelIdx + 1]?.label ?? 'none',
              });
              break;
            }
          }
        }
      }
    } finally {
      if (succeeded && this.currentModelIndex !== originalModelIndex && this.modelChain[originalModelIndex]) {
        console.info('[llm] model:restore', {
          from: this.modelChain[this.currentModelIndex]?.label,
          to: this.modelChain[originalModelIndex]?.label,
        });
        this.currentModelIndex = originalModelIndex;
        this.initializeModel(this.modelChain[originalModelIndex]);
      }
    }

    const message = lastError instanceof Error ? lastError.message : String(lastError);
    console.error('[llm] generate:error', { message, chainExhausted: true });
    throw lastError;
  }
}
