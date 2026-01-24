# Converter Service

**Class**: `ConverterService`

Transforms raw HTML into clean, token-efficient Markdown for LLM consumption.

## Logic
- Uses **Cheerio** to extract the main content area (`#content` or similar), stripping headers/footers.
- Uses **Turndown** to convert HTML to Markdown.
- **Optimization**: Removes script tags, styles, and unnecessary attributes to reduce token count.

## Key Methods

- `convert(html: string): string`
  - Input: Raw HTML
  - Output: Clean Markdown
