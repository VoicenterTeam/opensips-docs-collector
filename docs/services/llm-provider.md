# LLM Provider Service

**Class**: `LLMProvider`

Abstracts the underlying AI model provider, allowing switching between Cerebras, Gemini, OpenAI, and Anthropic.

## Configuration
Controlled by environment variables:
- `LLM_PROVIDER`: "cerebras" | "google" | "openai" | "anthropic"
- `CEREBRAS_API_KEY` / `GOOGLE_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`
- `LLM_REQUEST_TIMEOUT_MS`: Global fallback timeout for LLM calls (default: 120000 ms)
- `LLM_CEREBRAS_MODEL`: Override the Cerebras model (default: zai-glm-4.7)
- `LLM_GOOGLE_MODEL`: Override the Google model (default: gemini-3-flash-preview)
- `LLM_OPENAI_MODEL`: Override the OpenAI model (default: gpt-4o)
- `LLM_ANTHROPIC_MODEL`: Override the Anthropic model (default: claude-haiku-4-5-20251001)
- `LLM_PROMPT_PREVIEW_CHARS`: Head/tail chars logged for prompt preview (default: 400)
- `LLM_WAIT_LOG_INTERVAL_MS`: Emit wait logs while an LLM call is in-flight (default: 30000 ms)

## Extraction Strategy

Uses `generateText()` (freeform text generation) instead of `generateObject()` (constrained JSON decoding) for significantly faster and more reliable extraction:

1. The Zod schema is converted to JSON Schema and appended to the prompt.
2. The LLM generates freeform text containing JSON.
3. JSON is extracted from the response (stripping markdown code fences if present).
4. The result is validated with `schema.parse()`.
5. On parse failure, the same model retries once with the error message before failing over.

## Failover Chain

Each model in the chain has its own timeout. On failure, the next model is attempted:

| Order | Provider | Model | Label | Timeout |
|-------|----------|-------|-------|---------|
| 1 | Cerebras | zai-glm-4.7 | cerebras-glm | 60s |
| 2 | Google | gemini-3-flash-preview | google-flash | 120s |
| 3 | Google | gemini-2.5-flash-lite-preview | google-flash-lite | 90s |

Only models with configured API keys are included in the chain.

## Key Methods

- `generate<T>(prompt: string, schema: ZodSchema<T>, systemPrompt?: string): Promise<T>`
  - Generates freeform text, extracts JSON, validates against schema.
  - Iterates through failover chain on failure.
  - Retries once per model on JSON parse or Zod validation errors.

- `setProvider(type: "cerebras" | "google" | "openai" | "anthropic"): void`
  - Updates the active provider at runtime (CLI override support).
