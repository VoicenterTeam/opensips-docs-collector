# Core Documentation Workflows

There are 12 separate workflows for core documentation, each corresponding to a `DocType`. They all follow the same pattern but use different schemas and prompts sourced from `src/config/promts.config.ts`.

## List of Workflows
1. `extract-core-variables`
2. `extract-core-functions`
3. `extract-core-parameters`
4. `extract-operators`
5. `extract-statements`
6. `extract-routes`
7. `extract-flags`
8. `extract-transformations`
9. `extract-async`
10. `extract-mi-commands`
11. `extract-events`
12. `extract-statistics`

## Common Logic
1. **Fetch**: Download the specific documentation page.
2. **Extract**: Use LLM with the specific schema (e.g., `CoreVariablesSchema`).
3. **Validate**: Ensure fields match the schema.
4. **Save**: Write to `data/processed/{version}/core/{type}.json`.
5. **Update State**: Mark specific core item as `completed`.
