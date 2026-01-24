# Provider Configuration

We use the **Vercel AI SDK** (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`) to abstract the provider differences.

## Supported Providers

### Google (Gemini) - Default
- **Models**: `gemini-3-pro-preview` (Recommended), `gemini-2.0-flash`.
- **Config**: `GOOGLE_API_KEY`.
- **Pros**: Large context window (2M tokens) is perfect for long OpenSIPS module pages.

### OpenAI
- **Models**: `gpt-4o`.
- **Config**: `OPENAI_API_KEY`.
- **Pros**: High reasoning capability, robust JSON mode.

### Anthropic
- **Models**: `claude-3-5-sonnet-20240620`.
- **Config**: `ANTHROPIC_API_KEY`.
- **Pros**: Excellent at following complex instructions.

## Switching Providers
Set `LLM_PROVIDER` in `.env` or pass `--provider` flag to the CLI.
