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
