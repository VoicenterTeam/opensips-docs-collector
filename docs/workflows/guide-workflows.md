# Guide Extraction Workflows

Workflows for extraction of narrative guides.

## List of Workflows
1. `extract-install-guide`
2. `extract-config-guide`
3. `extract-syntax-guide`

## Logic
These workflows extract less structured data than modules but still impose a schema (steps, sections, etc.).

1. **Fetch**: Download guide page.
2. **Extract**: Use `GuideDocumentSchema` and prompt templates from `src/config/promts.config.ts`.
3. **Validate**: Check against schema.
4. **Save**: Write to `data/processed/{version}/guides/{type}.json`.
5. **Update State**: Mark guide as `completed`.
