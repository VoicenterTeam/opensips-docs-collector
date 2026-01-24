# LLM Provider Service

**Class**: `LLMProvider`

Abstracts the underlying AI model provider, allowing switching between Gemini, OpenAI, and Anthropic.

## Configuration
Controlled by environment variables:
- `LLM_PROVIDER`: "google" | "openai" | "anthropic"
- `GOOGLE_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`

## Key Methods

- `generate<T>(prompt: string, schema: ZodSchema<T>): Promise<T>`
  - Generates structured output matching the schema.
  - Handles parsing and validation.
  - Implements auto-retry if validation fails.

- `setProvider(type: "google" | "openai" | "anthropic"): void`
  - Updates the active provider at runtime (CLI override support).
