# System Architecture Overview

## High-Level Topology

The OpenSIPS Documentation Collector is designed as a modular, state-aware CLI application powered by MASTRA workflows and LLM extraction agents.

```mermaid
graph TD
    CLI[CLI Entry Point] --> Orchestrator[Main Collector Workflow]
    Orchestrator --> StateMgr[State Manager Service]
    
    Orchestrator --> Discovery[Discovery Workflow]
    Orchestrator --> Extraction[Extraction Phase]
    Orchestrator --> Enhancement[Enhancement Phase]
    Orchestrator --> Output[Output Phase]
    
    subgraph "Extraction Phase"
        ModExtract[Module Workflows]
        CoreExtract[Core Doc Workflows]
        GuideExtract[Guide Workflows]
    end
    
    subgraph "Services"
        LLM[LLM Provider]
        Fetcher[HTML Fetcher]
        Converter[HTML->Markdown]
        FileSys[File Service]
    end
    
    ModExtract --> LLM
    CoreExtract --> LLM
    GuideExtract --> LLM
    
    Discovery --> Fetcher
    Fetcher --> Converter
    
    Output --> JSON[JSON Files]
    Output --> MCP[Consolidated MCP File]
```

## Core Components

### 1. CLI Entry Point (`src/index.ts`)
The user interface built with Commander.js. Handles command parsing, argument validation, and progress visualization using `ora` spinners.

### 2. MASTRA Orchestrator (`src/workflows/`)
The heart of the application. Uses MASTRA's workflow engine to manage the complex dependency graph of tasks.
- **Decomposed Workflows**: 20+ granular workflows rather than one monolith.
- **Parallel Execution**: Independent tasks run concurrently (e.g., Core vs Guides).
- **Rate Limiting**: Controlled execution to respect upstream server limits.

### 3. State Management (`src/services/state.service.ts`)
Ensures resumability and observability.
- Tracks status of every single document.
- Persists to disk after every successful operation.
- Allows "stop and resume" behavior without data loss.

### 4. LLM Extraction Layer (`src/agents/`)
Abstracts the AI complexity.
- **Provider Agnostic**: Supports Gemini, OpenAI, Anthropic via Vercel AI SDK.
- **Schema-Driven**: Uses Zod schemas to enforce strict output formats.
- **Multi-Pass**: Implements a "Draft -> Validate -> Fix" loop for high reliability.

### 5. Data Pipeline
1. **Raw HTML**: Fetched from OpenSIPS.org with caching/rate-limiting.
2. **Markdown**: Converted using Turndown for token efficiency.
3. **Structured JSON**: Extracted by LLM into strict schemas.
4. **Enriched JSON**: Post-processed with cross-references and keywords.
5. **Consolidated Output**: Merged into a single file for MCP consumption.

## Key Design Decisions

1. **Granular Workflows**: We create a separate workflow for each document type. This allows specific error handling and retries per type.
2. **State-Based Recovery**: We never assume the process completes in one run. Every step checks "Is this already done?" before running.
3. **Documentation-First**: Schemas are defined in `docs/` and implemented in `src/`, ensuring the implementation never drifts from the spec.
4. **Vendor-Agnostic LLM**: The system can switch between AI providers via configuration, future-proofing against API changes or pricing shifts.
