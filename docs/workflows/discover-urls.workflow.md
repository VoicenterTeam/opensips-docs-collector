# Discovery Workflow

**ID**: `discover-urls`

Finds all documentation URLs for a given version.

## Logic
1. **Fetch Module List**: 
   - URL: `https://opensips.org/Documentation/Modules-{MAJOR}-{MINOR}`
   - Scrape list of module names.
2. **Generate URLs**:
   - For each module: `https://opensips.org/html/docs/modules/{version}.x/{module}.html`
   - For core docs: Use standard patterns (see [URL Patterns](../opensips/URL-PATTERNS.md)).
   - For guides: Use standard patterns.
3. **Update State**:
   - Write list of all discovered items to `state.phases.modules.items`, etc.
   - Set status to `pending`.

## Inputs
```typescript
{
  version: string;
}
```

## Outputs
```typescript
{
  moduleCount: number;
  coreCount: number;
  guideCount: number;
  modules: string[]; // List of module names
}
```
