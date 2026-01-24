# LLM Strategy

The extractor relies on Large Language Models to transform unstructured HTML into structured JSON.

## Guiding Principles

1. **Precision over Speed**: We use `temperature: 0.0` for all extractions to maximize determinism.
2. **Schema Enforcement**: We leverage the provider's native structured output capabilities (e.g., Gemini JSON mode, OpenAI Function Calling) where possible, enforced by Zod validation in our code.
3. **Context Maximization**: We provide the full module documentation (as Markdown) to the LLM, ensuring it has all context needed for accurate extraction.
