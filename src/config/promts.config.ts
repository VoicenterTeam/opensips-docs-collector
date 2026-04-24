export type PromptContext = Record<string, string>;

export type PromptTemplate = {
  system: string;
  user: string;
};

export const BASE_SYSTEM_PROMPT = `You are an expert OpenSIPS documentation parser. Your task is to extract structured information from the provided Markdown documentation with maximum precision.

Key Rules:
1. Extract ALL content. Do not summarize unless asked.
2. Preserve code examples exactly as they appear, including whitespace.
3. If a field is missing in the source, leave it null/undefined. Do not hallucinate.
4. For "valid_values", look for explicit lists or ranges in the text.
5. Identify types (integer, string) based on context if not explicitly stated.`;

export const PROMPT_TEMPLATES = {
  module: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract module documentation from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

Focus on:
- Overview and synopsis
- Exported parameters
- Exported functions
- MI commands
- Statistics
- Events
- Pseudo-variables
- Configuration examples

CONTENT:
{content_markdown}`,
  },

  // ============================================================================
  // Module Section Prompts (for section-based extraction)
  // ============================================================================

  module_overview: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the overview and dependencies from this OpenSIPS module page.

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
{content_markdown}`,
  },

  module_parameters: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the exported parameters from this OpenSIPS module page.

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
{content_markdown}`,
  },

  module_functions: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the exported functions from this OpenSIPS module page.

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
{content_markdown}`,
  },

  module_mi: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the MI (Management Interface) commands from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each MI command extract:
- Name (command name)
- Parameters (name, type, required, description)
- Return value (type, description, structure if complex)
- Description (full text)
- Examples (language, code, description)

If no MI commands are documented, return an empty array for exported_mi_functions.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}`,
  },

  module_statistics: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the statistics from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each statistic extract:
- Name (statistic name)
- Type (counter, gauge, histogram, or other)
- Description (what it measures)
- Access methods (how to read it)
- Reset method (how to reset it, if applicable)

If no statistics are documented, return an empty array for exported_statistics.

IGNORE all other sections (overview, parameters, functions, MI commands, etc.).

CONTENT:
{content_markdown}`,
  },

  module_events: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the events from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each event extract:
- Name (event name)
- Description (when it's triggered)
- Parameters (name, type, description for each event parameter)
- Subscribe method (how to subscribe to this event)
- Examples (if provided)

If no events are documented, return an empty array for exported_events.

IGNORE all other sections (overview, parameters, functions, MI commands, etc.).

CONTENT:
{content_markdown}`,
  },

  module_pvars: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the pseudo-variables from this OpenSIPS module page.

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

If no pseudo-variables are documented, return an empty array for exported_pseudo_variables.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}`,
  },

  module_examples: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the configuration examples from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

For each configuration example extract:
- Title (example name/title)
- Description (what the example demonstrates)
- Code (the full configuration code, preserved exactly)
- Explanation (any explanation provided after the code)

Look for sections titled "Example", "Configuration Example", "Sample Configuration", or similar.

If no configuration examples are documented, return an empty array for configuration_examples.

IGNORE all other sections (overview, parameters, functions, etc.).

CONTENT:
{content_markdown}`,
  },

  // ============================================================================
  // Batched Extraction Prompts (for large sections)
  // ============================================================================

  module_parameters_discovery: {
    system: `You are an expert OpenSIPS documentation parser. Your task is to identify and list ALL parameter names from the documentation.

Key Rules:
1. Extract ONLY parameter names, not their details.
2. Return names in the order they appear in the documentation.
3. Parameter names are typically found under "Exported Parameters" section.
4. Each parameter usually has its own subsection heading.
5. Do not include descriptions, types, or any other details.`,
    user: `List ALL parameter names from this OpenSIPS module documentation.

MODULE NAME: {module_name}

Return ONLY an array of parameter name strings, in the order they appear.
Do NOT extract parameter details - just the names.

Look for the "Exported Parameters" section and list each parameter name.

CONTENT:
{content_markdown}`,
  },

  module_parameters_batch: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the following specific parameters from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

IMPORTANT: Extract ONLY these parameters: {parameter_names}
Ignore ALL other parameters in the documentation.

For each of the listed parameters, extract:
- Name (exact parameter name)
- Type (integer, string, etc.)
- Default value (if specified)
- Description (full text)
- Possible values (if enumerated)
- Valid range (min/max if specified)
- Scope (global, per-dialog, etc.)
- Example value and example code (modparam usage)
- Notes (any additional information)

Return ONLY the parameters listed above. Do not include any other parameters.

CONTENT:
{content_markdown}`,
  },

  module_functions_discovery: {
    system: `You are an expert OpenSIPS documentation parser. Your task is to identify and list ALL function names from the documentation.

Key Rules:
1. Extract ONLY function names, not their details.
2. Return names in the order they appear in the documentation.
3. Function names are typically found under "Exported Functions" section.
4. Each function usually has its own subsection heading.
5. Do not include signatures, parameters, or any other details.`,
    user: `List ALL function names from this OpenSIPS module documentation.

MODULE NAME: {module_name}

Return ONLY an array of function name strings, in the order they appear.
Do NOT extract function details - just the names.

Look for the "Exported Functions" section and list each function name.

CONTENT:
{content_markdown}`,
  },

  module_functions_batch: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract ONLY the following specific functions from this OpenSIPS module page.

VERSION: {version}
URL: {url}
MODULE NAME: {module_name}

IMPORTANT: Extract ONLY these functions: {function_names}
Ignore ALL other functions in the documentation.

For each of the listed functions, extract:
- Name (function name)
- Signature (full signature with parameters)
- Parameters (name, type, required, default, description, valid_values)
- Return type and return values (value and condition pairs)
- Description (full text)
- Usage context (which routes: REQUEST_ROUTE, FAILURE_ROUTE, etc.)
- Examples (language, code, description, context)
- Related functions (if mentioned)
- Deprecated flag (if marked as deprecated)

Return ONLY the functions listed above. Do not include any other functions.

CONTENT:
{content_markdown}`,
  },

  core_variable: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all core variables (pseudo-variables) from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Read/write availability
- Context (request/reply/both)
- Subfields and indexed access
- Examples

CONTENT:
{content_markdown}`,
  },
  core_function: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all core script functions from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Function signatures and parameters
- Return types
- Usage context
- Examples

CONTENT:
{content_markdown}`,
  },
  core_parameter: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all core parameters from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Parameter name, type, and default
- Syntax and examples
- Multiple allowed flags

CONTENT:
{content_markdown}`,
  },
  operator: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all script operators from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Symbol, name, and category
- Operand type
- Precedence and associativity
- Examples

CONTENT:
{content_markdown}`,
  },
  statement: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all script statements from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Statement name and syntax
- Parameters
- Usage context
- Examples

CONTENT:
{content_markdown}`,
  },
  route_type: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all route types from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Route name and syntax
- Trigger conditions
- Examples

CONTENT:
{content_markdown}`,
  },
  flag: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all flag types from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Flag type name
- Functions and signatures
- Examples

CONTENT:
{content_markdown}`,
  },
  transformation: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all transformations from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Transformation class and syntax
- Parameters and types
- Examples

CONTENT:
{content_markdown}`,
  },
  async_statement: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all async statements from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Syntax
- Parameters
- Usage context
- Examples

CONTENT:
{content_markdown}`,
  },
  mi_command: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all MI commands from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Command name and description
- Parameters
- Return values
- Examples

CONTENT:
{content_markdown}`,
  },
  event: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all events from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Event name and module
- Parameters
- Subscription method
- Examples

CONTENT:
{content_markdown}`,
  },
  statistic: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract all statistics from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Statistic name and module
- Type and description
- Access and reset methods

CONTENT:
{content_markdown}`,
  },
  installation_guide: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract the Installation Guide.

VERSION: {version}
URL: {url}

Focus on:
- Prerequisites
- Installation steps
- Troubleshooting

CONTENT:
{content_markdown}`,
  },
  configuration_guide: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract the Configuration Guide.

VERSION: {version}
URL: {url}

Focus on:
- Configuration sections
- Best practices

CONTENT:
{content_markdown}`,
  },
  syntax_guide: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract the Script Syntax Guide.

VERSION: {version}
URL: {url}

Focus on:
- Syntax rules
- Examples

CONTENT:
{content_markdown}`,
  },
  function_index: {
    system: BASE_SYSTEM_PROMPT,
    user: `Extract function index entries from this documentation page.

VERSION: {version}
URL: {url}

Focus on:
- Function name
- Source (core or module)
- Signature and description if present

CONTENT:
{content_markdown}`,
  },
} as const satisfies Record<string, PromptTemplate>;

export type PromptKey = keyof typeof PROMPT_TEMPLATES;

/**
 * @description Replaces {placeholders} in a prompt template using provided context.
 * @param {string} template - Prompt template containing {placeholders}.
 * @param {PromptContext} context - Values to inject into the template.
 * @returns {string} Rendered prompt with placeholders replaced.
 */
export function renderPrompt(template: string, context: PromptContext): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(context, key) ? context[key] : match;
  });
}
