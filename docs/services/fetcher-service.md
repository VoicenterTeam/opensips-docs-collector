# Fetcher Service

**Class**: `FetcherService`

HTTP client optimized for scraping.

## Features
- **Rate Limiting**: Enforces minimum delay (default 500ms) between requests to same domain.
- **Retries**: Automatically retries 5xx errors and network timeouts (exponential backoff).
- **User Agent**: Sets appropriate User-Agent header.
- **Caching**: (Optional) Caches raw HTML to disk to speed up dev cycles.

## Key Methods

- `fetchText(url: string): Promise<string>`
  - Returns raw response body.
  
- `fetchBatch(urls: string[], concurrency: number): Promise<Map<string, string>>`
  - Fetches multiple URLs with controlled concurrency.
