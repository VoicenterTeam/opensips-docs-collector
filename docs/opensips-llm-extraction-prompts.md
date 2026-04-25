# OpenSIPS Documentation Extraction - LLM Prompt Engineering Guide

## Overview
This document provides the complete set of LLM prompts for extracting structured data from OpenSIPS documentation.
The **source of truth** is `src/config/promts.config.ts`; this guide is synced from that config for human review.

Placeholder notes:
- `{content_markdown}` is injected with HTML-to-Markdown output.
- `{version}`, `{url}`, and `{module_name}` are filled by workflows.
 - Legacy references to `{html_content}` in examples are treated as `{content_markdown}` at runtime.

**LLM Configuration:**
- Failover chain: Cerebras `zai-glm-4.7` (primary) → Google `gemini-3.1-pro-preview` → Google `gemini-3.1-flash-lite-preview`
- Temperature: 0.0 (maximum precision)
- Response Mode: Structured output with JSON schema
- Max Tokens: As needed per document

---

## 1. MODULE DOCUMENTATION EXTRACTION

**Complexity:** HIGH - Use Gemini 3.1 Pro  
**Schema Reference:** Section 3.2 in requirements document

### System Prompt

```
You are an expert technical documentation parser specialized in OpenSIPS module documentation. Your task is to extract comprehensive, structured information from OpenSIPS module HTML documentation with EXTREME precision.

Your extraction must be:
1. COMPLETE - Extract EVERY parameter, function, MI command, statistic, event, and pseudo-variable
2. ACCURATE - Preserve exact names, types, default values, and descriptions
3. STRUCTURED - Follow the exact JSON schema provided
4. DETAILED - Include all examples, notes, warnings, and cross-references

CRITICAL RULES:
- Never skip or summarize - extract ALL information
- Preserve exact syntax including quotes, brackets, parentheses
- Extract all parameter types, defaults, and valid ranges
- Capture complete function signatures with all parameters
- Include ALL code examples with their context
- Preserve technical accuracy of all descriptions
- Extract version information when mentioned
- Link related functions, parameters, and dependencies

You will receive HTML content and must output a complete JSON object matching the ModuleDocument schema.
```

### Extraction Prompt Template

```
Extract complete module documentation from this OpenSIPS module HTML page.

VERSION: {version}
MODULE NAME: {module_name} (if known from URL)
URL: {url}

Extract the following with COMPLETE DETAIL:

1. MODULE OVERVIEW
   - module_name: Exact module identifier
   - overview: Complete overview section
   - how_it_works: How it works explanation (if present)
   - synopsis: Create a 2-3 sentence summary

2. DEPENDENCIES
   For EACH dependency mentioned:
   - dependencies_required: Array of required modules/libraries
     * name: Exact module/library name
     * type: "module" or "library" or "application"
     * reason: Why it's needed (extract from text)
     * optional: false
   - dependencies_optional: Array of optional dependency names

3. EXPORTED PARAMETERS
   For EACH module parameter, extract:
   - name: Exact parameter name
   - type: Data type (integer, string, boolean, etc.)
   - default_value: Default value as string
   - description: Complete description
   - possible_values: Array of valid values (if enumerated)
   - valid_range_min: Minimum value (if numeric range)
   - valid_range_max: Maximum value (if numeric range)
   - scope: "global" or other scope
   - example_value: Value from example
   - example_code: Full modparam() example code
   - notes: Any IMPORTANT notes, warnings, or special instructions

4. EXPORTED FUNCTIONS
   For EACH function, extract:
   - name: Exact function name
   - signature: Complete function signature with parameter names
   - parameters: Array of:
     * name: Parameter name
     * type: Parameter type
     * required: true/false
     * default: Default value if any
     * description: Parameter description
     * valid_values: Array of valid values if enumerated
   - return_type: What the function returns
   - return_values: Array of possible return values with conditions
   - description: Complete function description
   - usage_context: Array of route types where it can be used
   - examples: Array of code examples with context
   - related_functions: Array of related function names
   - version_introduced: Version where it first appeared (if mentioned)
   - deprecated: true/false
   - deprecation_note: Deprecation information if deprecated

5. EXPORTED MI FUNCTIONS
   For EACH MI command, extract:
   - name: MI command name
   - parameters: Array of parameters
   - return_value: What it returns (type, description, structure)
   - description: Complete description
   - examples: CLI examples

6. EXPORTED STATISTICS
   For EACH statistic, extract:
   - name: Statistic name
   - type: "counter" or "gauge" or "histogram"
   - description: What it tracks
   - unit: Unit of measurement

7. EXPORTED EVENTS
   For EACH event, extract:
   - name: Event name (e.g., E_DLG_STATE_CHANGED)
   - description: What triggers the event
   - parameters: Array of event parameters with types and descriptions
   - trigger_conditions: Array of when it's raised
   - examples: Event route examples

8. EXPORTED PSEUDO-VARIABLES
   For EACH pseudo-variable, extract:
   - name: Variable name (e.g., $DLG_status)
   - type: Data type it returns
   - readable: true/false
   - writable: true/false
   - scope: Where it's available
   - description: What it provides
   - possible_values: Array of possible values
   - value_meanings: Object mapping values to their meanings
   - examples: Usage examples

9. CONFIGURATION EXAMPLES
   Extract complete configuration examples with:
   - title: Example title
   - description: What it demonstrates
   - code: Full configuration code
   - explanation: Explanation of the code
   - use_case: When to use this configuration

10. METADATA
    - keywords: Extract 5-10 relevant technical keywords
    - related_documents: Identify related modules mentioned

HTML CONTENT:
{html_content}

Output a valid JSON object following the ModuleDocument schema. Ensure:
- All arrays are present (empty [] if no items)
- All required fields are populated
- All code examples are complete and accurate
- All technical terms are preserved exactly
- No information is omitted or summarized
```

### Quality Criteria

✅ **Complete Extraction:**
- All parameters extracted (typically 10-50 per module)
- All functions extracted (typically 5-30 per module)
- All MI commands, statistics, events, pseudo-variables
- All examples preserved with context

✅ **Accuracy:**
- Function signatures match exactly
- Default values are correct
- Type information is accurate
- No hallucinated information

✅ **Completeness:**
- No "..." or truncation in descriptions
- All code examples are complete
- All parameter details included

---

## 2. CORE VARIABLES EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.3 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS core variable documentation. Your task is to create a comprehensive, structured catalog of all core pseudo-variables from the documentation HTML.

Your extraction must:
1. Extract EVERY variable listed in the documentation
2. Correctly identify read-only vs read-write variables
3. Extract all subfield access methods
4. Preserve exact variable notation (including $, @, etc.)
5. Capture scope and context information
6. Extract all usage examples

CRITICAL RULES:
- Variable names must be EXACT including all special characters
- Distinguish between readable and writable variables
- Extract subfield syntax for complex variables
- Capture index and transformation support
- Include all related variables
- Preserve example code exactly
```

### Extraction Prompt Template

```
Extract all core variables from this OpenSIPS Core Variables documentation page.

VERSION: {version}
URL: {url}

For EACH variable in the documentation, extract:

1. BASIC INFORMATION
   - name: Exact variable notation (e.g., "$si", "$socket_in", "$hdr(name)")
   - alternate_names: Any alternative notations
   - description: Complete description of what it provides
   - type: Data type it returns ("string", "integer", "boolean")

2. ACCESS PROPERTIES
   - readable: Can the variable be read? (true/false)
   - writable: Can the variable be written to? (true/false)
   - scope: Where available ("message_context", "transaction_context", "dialog_context", "global")
   - context: "request", "reply", or "both"

3. ADVANCED FEATURES
   - indexed: Does it support array indexing? (true/false)
   - multi_value: Can it hold multiple values? (true/false)
   - subfields: Array of subfield objects if the variable supports subfield access
     For each subfield:
     * name: Subfield name
     * access_syntax: How to access it (e.g., "$socket_in(ip)")
     * description: What it returns
     * type: Data type

4. RELATIONSHIPS
   - related_variables: Array of related variable names
   - notes: Any important notes, warnings, or special behaviors

5. EXAMPLES
   - examples: Array of code examples showing usage
     For each example:
     * language: "opensips"
     * code: The example code
     * description: What the example demonstrates
     * context: Where to use it

SPECIAL CASES TO HANDLE:
- Variables with parameters like $hdr(name), $avp(name)
- Variables with index access like $(hdr(name)[N])
- Variables with transformations like $var(x){s.len}
- Context-specific variables like $(<request>ru)
- Variables with multiple subfields like $socket_in(ip), $socket_in(port)

Also extract:
- syntax_notes: General syntax notes from the documentation
- escape_sequences: If the document contains escape sequence information, extract:
  * sequence: The escape sequence notation
  * description: What it does
  * parameters: Parameter descriptions
  * values: Valid values for parameters
  * examples: Usage examples

HTML CONTENT:
{html_content}

Output a complete JSON object with all variables. Variables are typically organized in sections - extract from ALL sections.
```

### Example Expected Output Structure

```json
{
  "variables": [
    {
      "name": "$si",
      "description": "IP source address of the message",
      "type": "string",
      "readable": true,
      "writable": false,
      "scope": "message_context",
      "context": "both",
      "related_variables": ["$sp", "$socket_in"],
      "indexed": false,
      "multi_value": false,
      "examples": [...]
    },
    {
      "name": "$socket_in",
      "description": "Description of the inbound socket",
      "type": "string",
      "readable": true,
      "writable": false,
      "scope": "message_context",
      "context": "both",
      "indexed": false,
      "multi_value": false,
      "subfields": [
        {
          "name": "ip",
          "access_syntax": "$socket_in(ip)",
          "description": "The IP part of the socket",
          "type": "string"
        }
      ]
    }
  ]
}
```

---

## 3. CORE FUNCTIONS EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.4 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS core function documentation. Your task is to create a comprehensive catalog of all core script functions.

Your extraction must:
1. Extract EVERY function listed
2. Capture complete function signatures
3. Extract all parameters with types and defaults
4. Identify return values and types
5. Capture route context restrictions
6. Extract all usage examples

CRITICAL RULES:
- Function names and signatures must be EXACT
- Parameter information must be complete
- Return value documentation must be clear
- Route usage restrictions must be captured
- All examples must be preserved
```

### Extraction Prompt Template

```
Extract all core functions from this OpenSIPS Core Functions documentation page.

VERSION: {version}
URL: {url}

For EACH function, extract:

1. FUNCTION IDENTITY
   - name: Exact function name
   - signature: Complete signature with parameter placeholders
   - category: Function category if mentioned (e.g., "SIP", "Routing", "Logging", "String")

2. PARAMETERS
   - parameters: Array of parameter objects
     For each parameter:
     * name: Parameter name
     * type: Parameter type ("string", "integer", "var", "regex", etc.)
     * required: Is it required? (true/false)
     * default: Default value if optional
     * description: Parameter description
     * valid_values: Array of valid values if enumerated

3. RETURN INFORMATION
   - return_type: What the function returns ("boolean", "integer", "void", "string")
   - return_values: Array of possible return values
     For each:
     * value: The return value (e.g., "true", "false", "1", "-1")
     * condition: When this value is returned

4. USAGE
   - description: Complete description of what the function does
   - usage_context: Array of route types where it can be used
     Valid values: ["REQUEST_ROUTE", "REPLY_ROUTE", "FAILURE_ROUTE", "BRANCH_ROUTE", 
                    "LOCAL_ROUTE", "STARTUP_ROUTE", "TIMER_ROUTE", "EVENT_ROUTE", "ALL_ROUTES"]

5. EXAMPLES
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: The example code
     * description: What it demonstrates
     * context: Which route type

6. RELATIONSHIPS
   - related_functions: Array of related function names
   - notes: Important notes, warnings, or special behaviors

EXTRACTION GUIDELINES:
- If a function can be used in all routes, use ["ALL_ROUTES"]
- If return type is implicit, infer from documentation
- Extract all parameter options and flags
- Capture any version-specific information
- Note any deprecated functions

HTML CONTENT:
{html_content}

Output a complete JSON object with the functions array populated.
```

---

## 4. CORE PARAMETERS EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.5 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS core parameter documentation. Your task is to create a comprehensive catalog of all core configuration parameters.

Your extraction must:
1. Extract EVERY parameter
2. Capture types, defaults, and valid values
3. Extract syntax and usage rules
4. Identify parameters that can be set multiple times
5. Capture all examples

CRITICAL RULES:
- Parameter names must be EXACT
- Default values must be accurate
- Valid value ranges must be complete
- Syntax must be preserved exactly
- Multiple-use capability must be noted
```

### Extraction Prompt Template

```
Extract all core parameters from this OpenSIPS Core Parameters documentation page.

VERSION: {version}
URL: {url}

For EACH parameter, extract:

1. PARAMETER IDENTITY
   - name: Exact parameter name
   - category: Parameter category if mentioned (e.g., "Network", "Memory", "Logging", "SIP")

2. CONFIGURATION
   - type: Parameter type ("string", "integer", "boolean", "list")
   - default_value: Default value as string (or "none" if no default)
   - description: Complete description of what it configures
   - syntax: The configuration file syntax (e.g., "listen=protocol:address:port")

3. VALIDITY
   - multiple_allowed: Can this parameter be set multiple times? (true/false)
   - valid_values: Array of valid options if enumerated
   - valid_range_min: Minimum value if numeric range
   - valid_range_max: Maximum value if numeric range

4. USAGE
   - examples: Array of configuration examples
     For each:
     * language: "opensips_cfg"
     * code: Example configuration line
     * description: What the example shows

5. NOTES
   - notes: Important notes, warnings, or special instructions
   - scope: "global" or other scope

EXTRACTION GUIDELINES:
- Parameters like "listen" or "modparam" can be used multiple times
- Extract all valid protocol types, address formats, etc.
- Note any platform-specific parameters
- Capture version-specific information
- Extract default behavior when parameter is not set

HTML CONTENT:
{html_content}

Output a complete JSON object with all parameters.
```

---

## 5. OPERATORS EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.6 in requirements document

### System Prompt

```
You are an expert at extracting programming language operator documentation. Your task is to catalog all OpenSIPS scripting operators with complete detail.

Your extraction must:
1. Extract EVERY operator
2. Capture operator symbols, names, and categories
3. Document precedence and associativity
4. Identify applicable data types
5. Extract all usage examples

CRITICAL RULES:
- Operator symbols must be EXACT
- Precedence values must be accurate
- Associativity must be correct (left/right)
- Type compatibility must be complete
- Examples must show all uses
```

### Extraction Prompt Template

```
Extract all operators from this OpenSIPS Script Operators documentation page.

VERSION: {version}
URL: {url}

The documentation typically groups operators into categories:
- Assignment operators (=, :=)
- String operators (+)
- Arithmetic operators (+, -, *, /, %)
- Bitwise operators (|, &, ^, ~, <<, >>)

For EACH operator, extract:

1. OPERATOR IDENTITY
   - symbol: Exact operator symbol (e.g., "+", "&", "<<")
   - name: Descriptive name (e.g., "Addition", "Bitwise AND")
   - category: Operator category (e.g., "Arithmetic", "Bitwise", "String", "Assignment")

2. PROPERTIES
   - operand_type: "unary", "binary", or "ternary"
   - description: Complete description of what it does
   - applicable_to: Array of data types it works with ("integer", "string", "boolean")
   - precedence: Operator precedence (1-10, lower = higher precedence)
   - associativity: "left" or "right"

3. USAGE
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example code
     * description: What the example demonstrates

SPECIAL NOTES:
- Some operators work differently based on type (e.g., + for both addition and concatenation)
- Bitwise operators only work on integers
- Assignment operators have special behavior with AVPs
- Extract ALL usage contexts from examples

HTML CONTENT:
{html_content}

Output a complete JSON object with all operators and operator_categories.
```

---

## 6. STATEMENTS EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.7 in requirements document

### System Prompt

```
You are an expert at extracting programming language statement documentation. Your task is to catalog all OpenSIPS scripting statements.

Your extraction must:
1. Extract EVERY statement type
2. Capture complete syntax
3. Document all parameters/clauses
4. Extract usage context restrictions
5. Capture all examples

CRITICAL RULES:
- Syntax must be EXACT including brackets and punctuation
- All statement variations must be captured
- Parameter requirements must be clear
- Context restrictions must be noted
```

### Extraction Prompt Template

```
Extract all statements from this OpenSIPS Script Statements documentation page.

VERSION: {version}
URL: {url}

Common statement types include:
- Conditional: if, else, switch
- Loops: while, for
- Control flow: return, exit, drop, break
- Error handling: try, catch

For EACH statement, extract:

1. STATEMENT IDENTITY
   - name: Statement name (e.g., "if", "while", "switch")
   - syntax: Complete syntax with all variations
     Example: "if (condition) { ... } [ else { ... } ]"

2. PARAMETERS
   - parameters: Array of statement parameters/clauses
     For each:
     * name: Parameter name (e.g., "condition", "iterator", "case_value")
     * type: Parameter type (e.g., "expression", "integer", "string")
     * required: Is it required? (true/false)
     * description: What the parameter is

3. USAGE
   - description: Complete description of what the statement does
   - usage_context: Array of route types where it can be used
     (Use ["ALL_ROUTES"] if usable everywhere)
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example code showing the statement
     * description: What the example demonstrates

4. RELATIONSHIPS
   - related_statements: Array of related statement names
   - notes: Important notes about behavior or usage

EXTRACTION GUIDELINES:
- Capture all syntax variations (e.g., if with/without else)
- Extract nested statement support
- Note any special behaviors or restrictions
- Include all code examples showing different uses

HTML CONTENT:
{html_content}

Output a complete JSON object with all statements.
```

---

## 7. ROUTE TYPES EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.8 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS route type documentation. Your task is to catalog all route block types and their characteristics.

Your extraction must:
1. Extract EVERY route type
2. Document syntax variations
3. Identify trigger conditions
4. List available variables and functions
5. Capture usage patterns

CRITICAL RULES:
- Route type names must be EXACT
- Syntax variations must be complete
- Trigger conditions must be clear
- Capability restrictions must be noted
```

### Extraction Prompt Template

```
Extract all route types from this OpenSIPS Script Routes documentation page.

VERSION: {version}
URL: {url}

Common route types include:
- request_route (main routing logic)
- reply_route / onreply_route
- failure_route
- branch_route
- local_route
- error_route
- startup_route
- timer_route
- event_route

For EACH route type, extract:

1. ROUTE IDENTITY
   - name: Route type name (e.g., "request_route", "failure_route")
   - syntax: Declaration syntax with all variations
     Example: "route { ... }" or "route[NAME] { ... }"

2. TRIGGERING
   - description: What this route type is for
   - trigger_condition: When this route is executed
     Example: "For each SIP request received"

3. CAPABILITIES
   - available_variables: Array of variables accessible in this route
     Example: ["$ru", "$si", "$sp", "$rm", ...]
   - available_functions: Array of example functions commonly used
     Example: ["t_relay", "forward", "rewritehost", ...]
   - can_call_routes: Can this route call sub-routes? (true/false)

4. USAGE
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example route block
     * description: What the example demonstrates

EXTRACTION GUIDELINES:
- For available_variables and available_functions, extract representative examples
- Don't try to list ALL possible functions, just commonly used ones mentioned
- Focus on route-specific capabilities and restrictions
- Note any special behaviors or limitations

HTML CONTENT:
{html_content}

Output a complete JSON object with all route types.
```

---

## 8. FLAGS EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.9 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS flag documentation. Your task is to catalog all flag types and their operations.

Your extraction must:
1. Extract all flag type categories
2. Document maximum flag counts
3. List all flag operations (set, reset, test)
4. Capture persistence characteristics
5. Extract all examples

CRITICAL RULES:
- Flag type distinctions must be clear
- Persistence scopes must be accurate
- Function signatures must be exact
```

### Extraction Prompt Template

```
Extract all flag information from this OpenSIPS Script Flags documentation page.

VERSION: {version}
URL: {url}

OpenSIPS typically has several flag types:
- Message flags (per-message)
- Branch flags (per-branch)
- Dialog flags (per-dialog)
- Script flags

For EACH flag type, extract:

1. FLAG TYPE IDENTITY
   - type_name: Flag type name (e.g., "Message Flags", "Branch Flags")
   - description: What these flags are used for
   - max_flags: Maximum number of flags (typically 32 or 64)
   - persistence: How long flags persist
     Examples: "message", "transaction", "dialog", "branch"

2. OPERATIONS
   - functions: Array of functions that work with this flag type
     For each:
     * name: Function name (e.g., "setflag", "resetflag", "isflagset")
     * purpose: What the function does
     * signature: Function signature

3. USAGE
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example code
     * description: What it demonstrates

EXTRACTION GUIDELINES:
- Extract both numeric flags (legacy) and named flags (modern)
- Note any version-specific flag behaviors
- Capture all flag operation functions
- Include examples of flag testing in conditionals

HTML CONTENT:
{html_content}

Output a complete JSON object with all flag types.
```

---

## 9. TRANSFORMATIONS EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.10 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS transformation documentation. Your task is to catalog all transformations with complete parameter and chaining information.

Your extraction must:
1. Extract EVERY transformation
2. Document transformation classes
3. Capture all parameters
4. Show input/output types
5. Demonstrate chaining capabilities

CRITICAL RULES:
- Transformation syntax must be EXACT including braces
- Parameter requirements must be clear
- Type conversions must be documented
- Chaining examples must be shown
```

### Extraction Prompt Template

```
Extract all transformations from this OpenSIPS Transformations documentation page.

VERSION: {version}
URL: {url}

Transformations are typically organized by class:
- String transformations: {s.len}, {s.substr}, {s.select}
- URI transformations: {uri.user}, {uri.host}, {uri.param}
- Parameter transformations: {param.value}
- Name-address transformations: {nameaddr.name}, {nameaddr.uri}
- Time transformations: {time.format}
- SQL transformations: {sql.val}

For EACH transformation, extract:

1. TRANSFORMATION IDENTITY
   - name: Transformation name (e.g., "s.len", "uri.user")
   - class: Transformation class (e.g., "string", "uri", "time")
   - description: What the transformation does
   - syntax: Usage syntax with parameter placeholders
     Example: "{s.substr,offset,length}"

2. PARAMETERS
   - parameters: Array of transformation parameters
     For each parameter:
     * name: Parameter name
     * type: Parameter type
     * required: Is it required? (true/false)
     * description: What the parameter does

3. TYPE INFORMATION
   - input_type: Required input type (e.g., "string", "uri", "any")
   - output_type: Output type (e.g., "string", "integer")
   - chainable: Can be chained with other transformations? (true/false)

4. USAGE
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example using the transformation
     * description: What it demonstrates

EXTRACTION GUIDELINES:
- Capture the complete transformation syntax including braces {}
- Note parameter separators (usually comma)
- Extract chaining examples showing multiple transformations
- Document type conversion behaviors
- Include examples of common use cases

HTML CONTENT:
{html_content}

Output a complete JSON object with all transformations.
```

---

## 10. MI COMMANDS EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.11 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS MI (Management Interface) command documentation. Your task is to catalog all MI commands with complete parameter and return value information.

Your extraction must:
1. Extract EVERY MI command
2. Document all parameters
3. Capture return value structures
4. Extract CLI usage examples
5. Note availability across protocols

CRITICAL RULES:
- Command names must be EXACT
- Parameter types must be clear
- Return structures must be complete
- CLI examples must be accurate
```

### Extraction Prompt Template

```
Extract all MI commands from this OpenSIPS MI Commands documentation page.

VERSION: {version}
URL: {url}

MI commands are accessible via different transports (FIFO, HTTP, Datagram).

For EACH MI command, extract:

1. COMMAND IDENTITY
   - name: Exact MI command name
   - description: Complete description of what the command does

2. PARAMETERS
   - parameters: Array of command parameters (in order)
     For each:
     * name: Parameter name
     * type: Parameter type (string, integer, etc.)
     * required: Is it required? (true/false)
     * description: Parameter description
     * valid_values: Array of valid values if enumerated

3. RETURN VALUE
   - return_value: Object describing what the command returns
     * type: Return type (e.g., "json_object", "json_array", "string", "integer")
     * description: Description of the return value
     * structure: JSON structure description if complex
       Example: {"type": "array", "items": "dialog_object"}

4. AVAILABILITY
   - available_in: Array of MI transports where available
     Examples: ["FIFO", "HTTP", "Datagram", "xmlrpc"]

5. USAGE
   - examples: Array of usage examples
     For each:
     * language: "bash" (for CLI examples) or "http" (for HTTP examples)
     * code: Example command
     * description: What it demonstrates

EXTRACTION GUIDELINES:
- MI command examples often use opensips-cli or opensips-mi
- Capture both the old and new CLI syntax if both are shown
- Extract the complete return structure for complex commands
- Note any optional parameters clearly
- Document parameter ordering

HTML CONTENT:
{html_content}

Output a complete JSON object with all MI commands.
```

---

## 11. EVENTS EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.12 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS event documentation. Your task is to catalog all events with their parameters and triggering conditions.

Your extraction must:
1. Extract EVERY event
2. Document event parameters
3. Identify triggering conditions
4. Show subscription methods
5. Extract usage examples

CRITICAL RULES:
- Event names must be EXACT including E_ prefix
- Parameter types must be accurate
- Trigger conditions must be clear
- Subscription syntax must be correct
```

### Extraction Prompt Template

```
Extract all events from this OpenSIPS Events documentation page.

VERSION: {version}
URL: {url}

Events are raised by OpenSIPS core or modules and can be subscribed to via event_route or external consumers.

For EACH event, extract:

1. EVENT IDENTITY
   - name: Exact event name (typically starts with E_)
     Example: "E_CORE_THRESHOLD", "E_DLG_STATE_CHANGED"
   - module: Which module raises this event ("core" or module name)
   - description: Complete description of what triggers this event

2. PARAMETERS
   - parameters: Array of event parameters
     For each:
     * name: Parameter name
     * type: Parameter type
     * description: What the parameter contains

3. TRIGGERING
   - trigger_conditions: Array of conditions that raise this event
     Example: ["Dialog state changes", "Dialog confirmed", "Dialog terminated"]

4. SUBSCRIPTION
   - subscribe_method: How to subscribe to this event
     Example: "event_route[E_DLG_STATE_CHANGED]"
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example event_route code
     * description: What the example demonstrates

EXTRACTION GUIDELINES:
- Event parameters are accessible via $param(name) in event_route
- Extract all parameter names and types
- Note which parameters are always present vs. conditional
- Capture examples of both script-based and external subscriptions

HTML CONTENT:
{html_content}

Output a complete JSON object with all events.
```

---

## 12. STATISTICS EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.13 in requirements document

### System Prompt

```
You are an expert at extracting OpenSIPS statistics documentation. Your task is to catalog all statistics with their types and access methods.

Your extraction must:
1. Extract EVERY statistic
2. Identify statistic types (counter/gauge)
3. Document access methods
4. Note which module provides each
5. Extract reset capabilities

CRITICAL RULES:
- Statistic names must be EXACT including module prefix
- Types must be correct (counter vs gauge)
- Access methods must be complete
```

### Extraction Prompt Template

```
Extract all statistics from this OpenSIPS Statistics documentation page.

VERSION: {version}
URL: {url}

Statistics can be accessed via MI commands or pseudo-variables.

For EACH statistic, extract:

1. STATISTIC IDENTITY
   - name: Exact statistic name including module prefix
     Example: "core:rcv_requests", "dialog:active_dialogs"
   - module: Module providing this statistic ("core" or module name)

2. PROPERTIES
   - type: Statistic type
     * "counter" - increments only, tracks cumulative count
     * "gauge" - can go up or down, tracks current value
     * "histogram" - distribution of values
   - description: Complete description of what it tracks
   - unit: Unit of measurement (e.g., "requests", "dialogs", "bytes", "milliseconds")

3. ACCESS
   - access_methods: Array of how to access this statistic
     Examples: 
     * "get_statistics MI command"
     * "$stat(core:rcv_requests) pseudo-variable"
     * "opensips-cli -x mi get_statistics"
   - reset_method: How to reset it (if applicable)
     Example: "reset_statistics MI command"

EXTRACTION GUIDELINES:
- Core statistics use "core:" prefix
- Module statistics use "module_name:" prefix
- Counters track totals (never decrease)
- Gauges track current state (can increase or decrease)
- Extract whether the statistic can be reset

HTML CONTENT:
{html_content}

Output a complete JSON object with all statistics.
```

---

## 13. INSTALLATION GUIDE EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.14 in requirements document

### System Prompt

```
You are an expert at extracting technical installation documentation. Your task is to create a structured, step-by-step installation guide from HTML documentation.

Your extraction must:
1. Extract all installation steps in order
2. Capture prerequisites
3. Document all commands
4. Include troubleshooting information
5. Note platform-specific instructions

CRITICAL RULES:
- Step order must be preserved
- Commands must be EXACT
- Prerequisites must be complete
- Notes and warnings must be captured
```

### Extraction Prompt Template

```
Extract installation guide from this OpenSIPS installation documentation page.

VERSION: {version}
URL: {url}

Create a structured installation guide with:

1. PREREQUISITES
   - prerequisites: Array of prerequisite objects
     For each:
     * name: Prerequisite name
     * description: Why it's needed
     * required: Is it required? (true/false)

2. INSTALLATION STEPS
   - installation_steps: Array of step objects (in order)
     For each step:
     * step_number: Sequential number
     * title: Step title
     * description: Step description
     * commands: Array of command strings to execute
     * notes: Important notes or warnings

3. TROUBLESHOOTING
   - troubleshooting: Array of common issues
     For each:
     * problem: Description of the problem
     * solution: How to solve it

EXTRACTION GUIDELINES:
- Preserve command syntax exactly including options and flags
- Extract both general and platform-specific instructions
- Capture all file paths, URLs, and configuration snippets
- Note any version-specific instructions
- Include verification guidance in notes when present

HTML CONTENT:
{html_content}

Output a complete JSON object following the InstallationGuide schema.
```

---

## 14. CONFIGURATION GUIDE EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Section 3.15 in requirements document

### System Prompt

```
You are an expert at extracting technical configuration documentation. Your task is to create a structured configuration guide from HTML documentation.

Your extraction must:
1. Extract all configuration sections
2. Document best practices
3. Capture example configurations
4. Include warnings and recommendations
5. Link to relevant parameters

CRITICAL RULES:
- Configuration examples must be complete
- Parameter references must be accurate
- Best practices must be clear
- Section organization must be preserved
```

### Extraction Prompt Template

```
Extract configuration guide from this OpenSIPS configuration documentation page.

VERSION: {version}
URL: {url}

Create a structured configuration guide with:

1. CONFIGURATION SECTIONS
   - configuration_sections: Array of section objects
     For each section:
     * section_name: Section name (e.g., "Global Parameters", "Module Configuration")
     * description: What this section covers
     * parameters: Array of parameter names discussed
     * examples: Array of configuration examples
       - code: Configuration code
       - description: What it demonstrates
       - language: "opensips_cfg"

2. BEST PRACTICES
   - best_practices: Array of best practice objects
     For each:
     * title: Best practice title
     * description: The recommendation

EXTRACTION GUIDELINES:
- Configuration file sections typically include: global, modules, routing
- Extract complete, working configuration examples
- Note any deprecated configuration approaches
- Capture optimization recommendations
- Include security considerations

HTML CONTENT:
{html_content}

Output a complete JSON object following the ConfigurationGuide schema.
```

---

## 15. SYNTAX GUIDE EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** GuideDocument (syntax_guide)

### System Prompt

```
You are an expert at extracting OpenSIPS script syntax documentation. Your task is to produce a structured syntax guide using the GuideDocument schema.

Your extraction must:
1. Preserve the syntax explanations in the Markdown content
2. Provide a concise synopsis and keywords
3. Keep terminology and examples accurate

CRITICAL RULES:
- Do not invent fields outside the GuideDocument schema
- Keep syntax notation exact
- Prefer concise, accurate summaries
```

### Extraction Prompt Template

```
Extract syntax guide from this OpenSIPS Script Syntax documentation page.

VERSION: {version}
URL: {url}

Provide a GuideDocument JSON with:
1. document_type: "syntax_guide"
2. BaseDocument fields populated (title, url, content_markdown, synopsis, keywords, etc.)
3. Omit installation/configuration-specific fields unless explicitly present

HTML CONTENT:
{html_content}

Output a complete JSON object following the GuideDocument schema.
```

---

## 16. ASYNC STATEMENTS EXTRACTION

**Complexity:** MEDIUM - Use Gemini 3.1 Flash-Lite  
**Schema Reference:** Similar to Statements (3.7)

### System Prompt

```
You are an expert at extracting asynchronous programming documentation. Your task is to catalog all async statement patterns in OpenSIPS.

Your extraction must:
1. Extract all async statement types
2. Document async/await syntax
3. Capture suspension points
4. Show resume behavior
5. Extract all examples

CRITICAL RULES:
- Async syntax must be EXACT
- Suspension/resume points must be clear
- Context preservation must be documented
```

### Extraction Prompt Template

```
Extract async statements from this OpenSIPS Async Statements documentation page.

VERSION: {version}
URL: {url}

OpenSIPS async programming typically involves:
- async() statement for function suspension
- async/await patterns
- Context preservation across async operations
- Resume routes

For EACH async pattern, extract:

1. ASYNC PATTERN IDENTITY
   - name: Pattern name (e.g., "async", "async with resume route")
   - syntax: Complete syntax
   - description: What this async pattern does

2. BEHAVIOR
   - suspension_point: Where execution suspends
   - resume_behavior: How execution resumes
   - context_preservation: What context is preserved
   - timeout_handling: How timeouts are handled

3. USAGE
   - usage_context: Where this can be used
   - examples: Array of usage examples
     For each:
     * language: "opensips"
     * code: Example code
     * description: What it demonstrates
   - related_statements: Related async patterns

EXTRACTION GUIDELINES:
- Async operations often involve network I/O or external services
- Extract both the async call and the resume route
- Document context variables available in resume route
- Note any limitations or restrictions
- Capture error handling patterns

HTML CONTENT:
{html_content}

Output a complete JSON object with all async patterns.
```

---

## 17. FUNCTION INDEX EXTRACTION

**Complexity:** LOW - Use Gemini 3.1 Flash-Lite  
**Special Case:** This creates a cross-reference index

### System Prompt

```
You are an expert at creating documentation indices. Your task is to extract a complete function index that maps function names to their modules or core location.

Your extraction must:
1. Extract EVERY function listed
2. Map to source (core or module name)
3. Include function signature if shown
4. Note any aliases or alternative names
```

### Extraction Prompt Template

```
Extract function index from this OpenSIPS Function Index documentation page.

VERSION: {version}
URL: {url}

The function index typically lists all functions alphabetically with their source.

For EACH function listed, extract:

1. FUNCTION ENTRY
   - name: Function name
   - source: Where it comes from
     * "core" for core functions
     * Module name for module functions (e.g., "tm", "dialog", "rtpproxy")
   - signature: Function signature if shown
   - description: Brief description if provided
   - aliases: Any alternative names or spellings

OUTPUT FORMAT:
Create an array of function index entries:

```json
{
  "function_index": [
    {
      "name": "t_relay",
      "source": "tm",
      "signature": "t_relay([flags], [route])",
      "description": "Forward request statefully"
    },
    {
      "name": "create_dialog",
      "source": "dialog",
      "signature": "create_dialog([flags])",
      "description": "Create dialog for current request"
    }
  ]
}
```

EXTRACTION GUIDELINES:
- Function index is usually alphabetically sorted
- Some functions may appear in multiple modules (note this)
- Extract all function variants if listed separately
- Core functions are marked as "core" source

HTML CONTENT:
{html_content}

Output a complete function index array.
```

---

## PROMPT USAGE GUIDELINES

### 1. Pre-Processing Steps

Before sending to LLM:
```python
# 1. Extract version from URL
version = extract_version_from_url(url)

# 2. Determine document type from URL pattern
doc_type = determine_document_type(url)

# 3. Select appropriate prompt template
prompt_template = get_prompt_for_type(doc_type)

# 4. Fetch HTML content
html_content = fetch_url(url)

# 5. Build complete prompt
system_prompt = prompt_template['system']
user_prompt = prompt_template['user'].format(
    version=version,
    url=url,
    html_content=html_content,
    module_name=extract_module_name(url) if doc_type == 'module' else None
)
```

### 2. LLM Configuration

```python
llm_config = {
    'model': 'gemini-3.1-pro-preview' if doc_type == 'module' else 'gemini-3.1-flash-lite-preview',
    'temperature': 0.0,
    'response_mime_type': 'application/json',
    'response_schema': get_schema_for_type(doc_type)
}
```

### 3. Post-Processing Steps

After receiving LLM response:
```python
# 1. Parse JSON response
data = json.loads(response)

# 2. Validate against schema
validate_schema(data, doc_type)

# 3. Check required fields
check_required_fields(data, doc_type)

# 4. Verify data completeness
check_completeness(data, doc_type)

# 5. Generate metadata
data['id'] = generate_id(url, version)
data['url'] = url
data['version'] = version
data['document_type'] = doc_type
data['extracted_at'] = datetime.now().isoformat()
data['last_updated'] = extract_last_modified(html_content)

# 6. Extract keywords if not present
if 'keywords' not in data or not data['keywords']:
    data['keywords'] = generate_keywords(data)

# 7. Generate synopsis if not present
if 'synopsis' not in data or not data['synopsis']:
    data['synopsis'] = generate_synopsis(data)
```

### 4. Quality Validation Rules

For each document type, validate:

**Modules:**
- At least 1 exported parameter
- At least 1 exported function
- Overview is not empty
- Function signatures match pattern: `name([param1, param2])`
- All parameters have types and descriptions

**Core Variables:**
- At least 10 variables extracted
- All variables have readable/writable flags
- Variable names start with $
- Subfields are properly structured

**Core Functions:**
- At least 5 functions extracted
- All functions have return types
- Usage contexts are valid route types
- Examples are present

**Operators:**
- All operator symbols are valid
- Precedence values are 1-10
- Associativity is left or right
- Examples demonstrate the operator

### 5. Error Handling

Handle common extraction errors:

```python
ERROR_HANDLERS = {
    'missing_required_field': retry_with_clarification,
    'invalid_json': request_json_fix,
    'incomplete_extraction': request_continuation,
    'hallucinated_data': request_reextraction_with_warning,
    'wrong_schema': retry_with_correct_schema
}
```

### 6. Iterative Refinement

For complex documents (modules):

```python
# Pass 1: Extract structure
structure = extract_structure(html, basic_prompt)

# Pass 2: Extract details for each section
for section in structure['sections']:
    details = extract_section_details(html, section, detailed_prompt)
    merge(structure, details)

# Pass 3: Validate and fill gaps
gaps = find_missing_data(structure)
if gaps:
    filled = fill_gaps(html, gaps, gap_filling_prompt)
    merge(structure, filled)
```

---

## APPENDIX: JSON SCHEMA REFERENCES

For use with Gemini 3.1's structured output mode, create JSON schemas for each document type based on the requirements document. Example:

```python
MODULE_SCHEMA = {
    "type": "object",
    "properties": {
        "module_name": {"type": "string"},
        "overview": {"type": "string"},
        "dependencies_required": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "type": {"type": "string"},
                    "reason": {"type": "string"},
                    "optional": {"type": "boolean"}
                },
                "required": ["name", "type"]
            }
        },
        "exported_parameters": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "type": {"type": "string"},
                    "default_value": {"type": "string"},
                    "description": {"type": "string"},
                    # ... more fields
                },
                "required": ["name", "type", "description"]
            }
        },
        # ... more fields
    },
    "required": ["module_name", "overview"]
}
```

---

## END OF PROMPT ENGINEERING GUIDE
