# Multi-Pass Extraction Strategy

To ensure high quality, we use a freeform generation approach with post-hoc validation.

## Why `generateText` over `generateObject`

`generateObject()` uses constrained JSON decoding which is 3-10x slower than freeform text
generation and frequently produces parse errors on large/complex schemas. We instead use
`generateText()` and validate the output ourselves.

## Pass 1: Freeform Text Generation
- **Input**: Markdown Content + JSON Schema description appended to the prompt.
- **Action**: `generateText()` — the LLM produces freeform text containing JSON.
- **Output**: Raw text (may include markdown code fences).

## Pass 2: JSON Extraction + Validation
- **Action**: Strip markdown code fences (`\`\`\`json ... \`\`\``), then `JSON.parse()`.
- **Action**: `schema.parse(parsed)` via Zod.
- **Result**:
  - If valid -> Success.
  - If JSON parse or Zod validation fails -> Go to Pass 3.

## Pass 3: Same-Model Retry with Error Feedback
- **Input**: Original prompt + error message from Pass 2.
- **Prompt**: Appends the parse/validation error so the model can self-correct.
- **Action**: `generateText()` again on the same model.
- **Validation**: If it fails again, fail over to the next model in the chain.

## Failover Chain
If all passes fail on a model, the next model in the failover chain is attempted.
Each model gets one attempt + one retry (on parse errors only, not timeouts).
The chain is exhausted before the extraction is marked as failed.
