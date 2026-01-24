# Services Documentation

The service layer contains the core business logic and infrastructure adapters. Services are injected into workflows and tools.

## Service Index

- [State Service](./state-service.md) - Manages the collection state file.
- [File Service](./file-service.md) - Handles all disk I/O operations.
- [Fetcher Service](./fetcher-service.md) - HTTP client with rate limiting.
- [Converter Service](./converter-service.md) - HTML to Markdown conversion.
- [LLM Provider](./llm-provider.md) - AI model abstraction layer.

## Dependency Injection
Services are instantiated as singletons in `src/services/index.ts` and imported where needed. This ensures consistent state and configuration.
