# Extraction Prompts

System prompts are critical for accurate extraction.

> **IMPORTANT**: The source of truth for all prompts is `src/config/promts.config.ts`.
> The Markdown prompt guide (`docs/opensips-llm-extraction-prompts.md`) is synced from that config.

## Base System Prompt

```text
You are an expert OpenSIPS documentation parser. Your task is to extract structured information from the provided Markdown documentation with maximum precision.

Key Rules:
1. Extract ALL content. Do not summarize unless asked.
2. Preserve code examples exactly as they appear, including whitespace.
3. If a field is missing in the source, leave it null/undefined. Do not hallucinate.
4. For "valid_values", look for explicit lists or ranges in the text.
5. Identify types (integer, string) based on context if not explicitly stated.
```

## Module Extraction (Legacy - Full Document)

```text
Extract the documentation for the OpenSIPS module "{module_name}".
Focus on:
- Exported Parameters
- Exported Functions
- MI Commands
- Statistics
- Events

Output must match the provided JSON schema.
```

## Module Section Extraction (New - Per Section)

To avoid LLM timeouts on large modules, extraction is split into 8 focused sections. Each section prompt instructs the LLM to extract ONLY the relevant portion.

### module_overview

Extracts: module_name, overview, how_it_works, dependencies

```text
Extract ONLY the overview and dependencies from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

Extract:
- Module name (exact as shown in documentation)
- Overview/synopsis text (the introductory description)
- How it works description (if present, explains the module's operation)
- Required dependencies (modules, libraries, applications needed)
- Optional dependencies (nice-to-have dependencies)

IGNORE all other sections (parameters, functions, MI commands, statistics, events, examples).

CONTENT:
{content_markdown}
```

### module_parameters

Extracts: exported_parameters array

```text
Extract ONLY the exported parameters from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each parameter extract:
- Name (exact parameter name)
- Type (integer, string, etc.)
- Default value (if specified)
- Description (full text)
- Possible values (if enumerated)
- Valid range (min/max if specified)
- Scope (global, per-dialog, etc.)
- Example value and example code (modparam usage)
- Notes (any additional information)

IGNORE all other sections (overview, functions, MI commands, etc.).

CONTENT:
{content_markdown}
```

### module_functions

Extracts: exported_functions array

```text
Extract ONLY the exported functions from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each function extract:
- Name (function name)
- Signature (full signature with parameters)
- Parameters (name, type, required, default, description, valid_values)
- Return type and return values (value and condition pairs)
- Description (full text)
- Usage context (which routes: REQUEST_ROUTE, FAILURE_ROUTE, etc.)
- Examples (language, code, description, context)
- Related functions (if mentioned)
- Deprecated flag (if marked as deprecated)

IGNORE all other sections (overview, parameters, MI commands, etc.).

CONTENT:
{content_markdown}
```

### module_mi

Extracts: exported_mi_functions array

```text
Extract ONLY the MI (Management Interface) commands from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each MI command extract:
- Name (command name)
- Parameters (name, type, required, description)
- Return value (type, description, structure if complex)
- Description (full text)
- Examples (language, code, description)

If no MI commands are documented, return an empty array.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}
```

### module_statistics

Extracts: exported_statistics array

```text
Extract ONLY the statistics from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each statistic extract:
- Name (statistic name)
- Type (counter, gauge, histogram, or other)
- Description (what it measures)
- Access methods (how to read it)
- Reset method (how to reset it, if applicable)

If no statistics are documented, return an empty array.

IGNORE all other sections (overview, parameters, functions, MI commands, etc.).

CONTENT:
{content_markdown}
```

### module_events

Extracts: exported_events array

```text
Extract ONLY the events from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each event extract:
- Name (event name)
- Description (when it's triggered)
- Parameters (name, type, description for each event parameter)
- Subscribe method (how to subscribe to this event)
- Examples (if provided)

If no events are documented, return an empty array.

IGNORE all other sections (overview, parameters, functions, MI commands, etc.).

CONTENT:
{content_markdown}
```

### module_pvars

Extracts: exported_pseudo_variables array

```text
Extract ONLY the pseudo-variables from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each pseudo-variable extract:
- Name (variable name including $ prefix)
- Type (data type)
- Readable (true/false)
- Writable (true/false)
- Scope (request, reply, transaction, dialog, etc.)
- Description (full text)
- Possible values (if enumerated)

If no pseudo-variables are documented, return an empty array.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}
```

### module_examples

Extracts: configuration_examples array

```text
Extract ONLY the configuration examples from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each configuration example extract:
- Title (example name/title)
- Description (what the example demonstrates)
- Code (the full configuration code, preserved exactly)
- Explanation (any explanation provided after the code)

Look for sections titled "Example", "Configuration Example", "Sample Configuration", or similar.

If no configuration examples are documented, return an empty array.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}
```

## Core Variables Prompt

```text
Extract all core variables (pseudo-variables) described in this document.
Pay attention to:
- Read/Write status
- Subfields (e.g., $var(x))
- Context availability (Request/Reply)
```

## Prompt Template Keys

Source: `src/config/promts.config.ts`

| Key | Schema | Usage |
|-----|--------|-------|
| `module` | `ModuleDocumentSchema` | Legacy full module extraction |
| `module_overview` | `ModuleOverviewSectionSchema` | Section: overview |
| `module_parameters` | `ModuleParametersSectionSchema` | Section: parameters |
| `module_functions` | `ModuleFunctionsSectionSchema` | Section: functions |
| `module_mi` | `ModuleMISectionSchema` | Section: MI commands |
| `module_statistics` | `ModuleStatisticsSectionSchema` | Section: statistics |
| `module_events` | `ModuleEventsSectionSchema` | Section: events |
| `module_pvars` | `ModulePVarsSectionSchema` | Section: pseudo-variables |
| `module_examples` | `ModuleExamplesSectionSchema` | Section: examples |
| `core_variable` | `CoreVariableSchema` | Core variables |
| `core_function` | `CoreFunctionSchema` | Core functions |
| `core_parameter` | `CoreParameterSchema` | Core parameters |

## Section Extraction Strategy

### Why Sections?

Large OpenSIPS modules (e.g., `tm`, `dialog`, `usrloc`) have extensive documentation that exceeds LLM context limits or causes timeouts when extracted in a single call.

### Benefits

1. **Smaller payloads**: Each section is a focused extraction
2. **Better accuracy**: LLM can focus on one type of data
3. **Resumability**: Failed sections can be retried independently
4. **Parallelization**: Sections can be extracted concurrently

### Tradeoffs

1. **More API calls**: 8 calls instead of 1 per module
2. **Merge complexity**: Results must be combined correctly
3. **Cross-reference loss**: LLM can't see relationships across sections

## Related Files

- Config Implementation: `src/config/promts.config.ts`
- Module Schemas: `src/schemas/modules.schema.ts`
- Section Schemas: `src/schemas/module-sections.schema.ts`
- Workflow Docs: `docs/workflows/extract-module.workflow.md`
