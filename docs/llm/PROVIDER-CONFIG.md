# Provider Configuration

We use the **Vercel AI SDK** (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/cerebras`) to abstract the provider differences.

## Supported Providers

### Cerebras - Default (Primary)
- **Models**: `zai-glm-4.7` (Recommended).
- **Config**: `CEREBRAS_API_KEY`.
- **Pros**: Blazing fast inference (~1000 tok/s), 131K context window, structured output support.

### Google (Gemini)
- **Models**: `gemini-3.1-pro-preview`, `gemini-3.1-flash-lite-preview`.
- **Config**: `GOOGLE_API_KEY`.
- **Pros**: Large context window (2M tokens), good fallback for complex pages.

### OpenAI
- **Models**: `gpt-4o`.
- **Config**: `OPENAI_API_KEY`.
- **Pros**: High reasoning capability, robust JSON mode.

### Anthropic
- **Models**: `claude-haiku-4-5-20251001`.
- **Config**: `ANTHROPIC_API_KEY`.
- **Pros**: Excellent at following complex instructions.

## Switching Providers
Set `LLM_PROVIDER` in `.env` or pass `--provider` flag to the CLI.

## Failover Chain

The default failover chain prioritizes speed. Each model has its own timeout:

| Order | Provider | Model | Timeout |
|-------|----------|-------|---------|
| 1 | Cerebras | zai-glm-4.7 | 90s |
| 2 | Google | gemini-3.1-pro-preview | 120s |
| 3 | Google | gemini-3.1-flash-lite-preview | 90s |

Only models with configured API keys are included. Worst-case time: ~4.5 min (vs previous 90 min).

## Configuration

Timeout configuration:
- `LLM_REQUEST_TIMEOUT_MS` (default: 120000 ms / 2 minutes, overridden by per-model timeout)

Prompt sizing configuration (to maximize content without overflow):
- `LLM_MAX_PROMPT_CHARS` (default: 2,000,000)
- `LLM_MAX_CONTENT_CHARS` (default: 1,800,000)

Model override configuration:
- `LLM_CEREBRAS_MODEL` (default: zai-glm-4.7)
- `LLM_GOOGLE_MODEL` (default: gemini-3.1-pro-preview)
- `LLM_OPENAI_MODEL` (default: gpt-4o)
- `LLM_ANTHROPIC_MODEL` (default: claude-haiku-4-5-20251001)

Prompt logging configuration:
- `LLM_PROMPT_PREVIEW_CHARS` (default: 400)
- `LLM_WAIT_LOG_INTERVAL_MS` (default: 30000 ms)
