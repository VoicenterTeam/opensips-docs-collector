# Converter Service

**Class**: `ConverterService`

Transforms raw HTML into clean, token-efficient Markdown for LLM consumption.

## Logic
- Uses **Cheerio** to extract the main content area (`#content` or similar), stripping headers/footers.
- Uses **Turndown** to convert HTML to Markdown.
- **Optimization**: Removes script tags, styles, and unnecessary attributes to reduce token count.
- **Cleanup**: Removes banners, navigation, page actions (edit/print/history), and images.
- **Broken Pages**: Detects common "page not found" markers and returns empty content.
- **Section Splitting**: Splits HTML into named sections by `<h2>` headings for focused extraction.

## Key Methods

- `convert(html: string): string`
  - Input: Raw HTML
  - Output: Clean Markdown

- `splitByHeadings(html: string): Map<string, string>`
  - Input: Raw HTML
  - Output: Map of normalized heading text to the HTML fragment for that section
  - Strips layout elements, finds all `<h2>` headings, collects siblings until next `<h2>`
  - Used by the orchestrator to pass only the relevant section to each LLM call
  - Reduces prompt sizes from ~30K to ~3-8K chars per section
