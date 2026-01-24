# Module Extraction Workflow

**ID**: `extract-module`

Extracts documentation for a single module. This is the most resource-intensive workflow.

## Logic
1. **Check State**: If `completed`, return cached path.
2. **Fetch**: GET module HTML.
3. **Convert**: Turndown HTML to Markdown.
4. **LLM Extraction**:
   - Prompt: Template from `src/config/promts.config.ts` (module)
   - Schema: `ModuleDocumentSchema`
   - Model: Gemini Pro / GPT-4o
5. **Validation**:
   - Check against schema.
   - If invalid, auto-retry with validation error in prompt.
6. **Write**: Save to `data/processed/{version}/modules/{module}.json`.
7. **Update State**: Mark module as `completed`.

## Inputs
```typescript
{
  version: string;
  moduleName: string;
  url: string;
}
```

## Outputs
```typescript
{
  success: boolean;
  filePath: string;
  error?: string;
}
```
