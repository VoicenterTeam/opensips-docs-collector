# OpenSIPS Documentation Collector - Requirements Document

## Document Overview
This document defines the complete data structures, URL conventions, and extraction requirements for collecting OpenSIPS documentation across all versions.

---

## 1. VERSION STRUCTURE

### Supported Versions
```
Active Versions:
- 4.0 (devel)
- 3.6 (current stable)
- 3.5
- 3.4

Legacy Versions:
- 3.3, 3.2, 3.1, 3.0
- 2.4, 2.3, 2.2, 2.1
- 1.11, 1.10, 1.9, 1.8, 1.7, 1.6, 1.5, 1.4
```

### Version Identifier Pattern
```
Pattern: {MAJOR}.{MINOR}
Examples: "3-6", "4-0", "2-4"

In URLs: {MAJOR}-{MINOR}
In data: "{MAJOR}.{MINOR}"
```

---

## 2. URL PATTERNS AND DOCUMENT TYPES

### 2.1 Base URL Structure

**Manual Pages:**
```
Base: https://www.opensips.org/Documentation/{PAGE_ID}-{VERSION}
Example: https://www.opensips.org/Documentation/Script-CoreVar-3-6
```

**Module Pages:**
```
Base: https://www.opensips.org/html/docs/modules/{VERSION}.x/{MODULE_NAME}.html
Example: https://www.opensips.org/html/docs/modules/3.6.x/dialog.html

Alternative: https://opensips.org/docs/modules/{VERSION}.x/{MODULE_NAME}
Example: https://opensips.org/docs/modules/3.6.x/dialog
```

### 2.2 Complete Document Type Mapping

| Document Type | URL Pattern | Page ID Pattern | Example URL |
|--------------|-------------|-----------------|-------------|
| Core Variables | `Script-CoreVar-{VERSION}` | `Script-CoreVar-*` | `/Documentation/Script-CoreVar-3-6` |
| Core Functions | `Script-CoreFunctions-{VERSION}` | `Script-CoreFunctions-*` | `/Documentation/Script-CoreFunctions-3-6` |
| Core Parameters | `Script-CoreParameters-{VERSION}` | `Script-CoreParameters-*` | `/Documentation/Script-CoreParameters-3-6` |
| Script Operators | `Script-Operators-{VERSION}` | `Script-Operators-*` | `/Documentation/Script-Operators-3-6` |
| Script Statements | `Script-Statements-{VERSION}` | `Script-Statements-*` | `/Documentation/Script-Statements-3-6` |
| Script Routes | `Script-Routes-{VERSION}` | `Script-Routes-*` | `/Documentation/Script-Routes-3-6` |
| Script Flags | `Script-Flags-{VERSION}` | `Script-Flags-*` | `/Documentation/Script-Flags-3-6` |
| Transformations | `Script-Tran-{VERSION}` | `Script-Tran-*` | `/Documentation/Script-Tran-3-6` |
| Async Statements | `Script-Async-{VERSION}` | `Script-Async-*` | `/Documentation/Script-Async-3-6` |
| MI Commands (Core) | `Interface-CoreMI-{VERSION}` | `Interface-CoreMI-*` | `/Documentation/Interface-CoreMI-3-6` |
| MI Interface | `Interface-MI-{VERSION}` | `Interface-MI-*` | `/Documentation/Interface-MI-3-6` |
| Events (Core) | `Interface-CoreEvents-{VERSION}` | `Interface-CoreEvents-*` | `/Documentation/Interface-CoreEvents-3-6` |
| Events Interface | `Interface-Events-{VERSION}` | `Interface-Events-*` | `/Documentation/Interface-Events-3-6` |
| Statistics (Core) | `Interface-CoreStatistics-{VERSION}` | `Interface-CoreStatistics-*` | `/Documentation/Interface-CoreStatistics-3-6` |
| Statistics Interface | `Interface-Statistics-{VERSION}` | `Interface-Statistics-*` | `/Documentation/Interface-Statistics-3-6` |
| Status/Report Interface | `Interface-StatusReport-{VERSION}` | `Interface-StatusReport-*` | `/Documentation/Interface-StatusReport-3-6` |
| Binary Interface | `Interface-Binary-{VERSION}` | `Interface-Binary-*` | `/Documentation/Interface-Binary-3-6` |
| Modules (List) | `Modules-{VERSION}` | `Modules-*` | `/Documentation/Modules-3-6` |
| Modules (Individual) | `html/docs/modules/{VERSION}.x/{MODULE}.html` | N/A | `/html/docs/modules/3.6.x/dialog.html` |
| Install - Download | `Install-Download-{VERSION}` | `Install-Download-*` | `/Documentation/Install-Download-3-6` |
| Install - Compile | `Install-CompileAndInstall-{VERSION}` | `Install-CompileAndInstall-*` | `/Documentation/Install-CompileAndInstall-3-6` |
| Install - DB Deployment | `Install-DBDeployment-{VERSION}` | `Install-DBDeployment-*` | `/Documentation/Install-DBDeployment-3-6` |
| Install - DB Schema | `Install-DBSchema-{VERSION}` | `Install-DBSchema-*` | `/Documentation/Install-DBSchema-3-6` |
| Config File | `Configure-File-{VERSION}` | `Configure-File-*` | `/Documentation/Configure-File-3-6` |
| Generating Configs | `Generating-Configs-{VERSION}` | `Generating-Configs-*` | `/Documentation/Generating-Configs-3-6` |
| Templating Configs | `Templating-Config-Files-{VERSION}` | `Templating-Config-Files-*` | `/Documentation/Templating-Config-Files-3-6` |
| Script Syntax | `Script-Syntax-{VERSION}` | `Script-Syntax-*` | `/Documentation/Script-Syntax-3-6` |
| Function Index | `Function-Index-{VERSION}` | `Function-Index-*` | `/Documentation/Function-Index-3-6` |
| Conformance Tests | `Conformance-Tests-{VERSION}` | `Conformance-Tests-*` | `/Documentation/Conformance-Tests-3-6` |

---

## 3. DATA STRUCTURES

### 3.1 BASE DOCUMENT STRUCTURE

**Table: Base Document Fields**

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| id | string | Yes | Unique identifier (hash of url + version) | "module-dialog-3.6" |
| document_type | string | Yes | Type from DocType enum | "module" |
| version | string | Yes | OpenSIPS version | "3.6" |
| title | string | Yes | Document title | "Dialog Module" |
| url | string | Yes | Original documentation URL | "https://opensips.org/..." |
| content_markdown | string | Yes | Full content in Markdown format | "# Dialog Module\n\n..." |
| content_html | string | No | Original HTML (for reference) | "<html>..." |
| category | string | Yes | Main category | "Modules" |
| section | string | No | Sub-category | "Dialog Tracking" |
| synopsis | string | No | Brief description (2-3 sentences) | "Dialog tracking module..." |
| keywords | array[string] | No | Extracted keywords | ["dialog", "session", "tracking"] |
| related_documents | array[string] | No | Related document IDs | ["module-tm-3.6", ...] |
| last_updated | datetime | Yes | Last modification date | "2024-10-27T10:37:00Z" |
| extracted_at | datetime | Yes | When we extracted it | "2025-01-24T12:00:00Z" |

**DocType Enum Values:**
```
- module
- core_variable
- core_function
- core_parameter
- operator
- statement
- route_type
- flag
- transformation
- async_statement
- mi_command
- mi_interface_guide
- event
- event_interface_guide
- statistic
- statistics_interface_guide
- status_report_interface
- binary_interface
- installation_guide
- configuration_guide
- syntax_guide
- function_index
- conformance_test
```

---

### 3.2 MODULE DOCUMENT STRUCTURE

**Table: Module-Specific Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| module_name | string | Yes | Module identifier | "dialog" |
| overview | string | Yes | Module overview text | "The dialog module provides..." |
| how_it_works | string | No | How it works section | "To create the dialog..." |
| dependencies_required | array[Dependency] | No | Required modules | [{"name": "tm", "type": "module"}] |
| dependencies_optional | array[string] | No | Optional modules | ["rr"] |
| exported_parameters | array[ModuleParameter] | Yes | Configuration parameters | [{...}] |
| exported_functions | array[ModuleFunction] | Yes | Script functions | [{...}] |
| exported_mi_functions | array[MIFunction] | No | MI commands | [{...}] |
| exported_statistics | array[Statistic] | No | Statistics exported | [{...}] |
| exported_events | array[Event] | No | Events raised | [{...}] |
| exported_pseudo_variables | array[PseudoVariable] | No | Pseudo-variables | [{...}] |
| configuration_examples | array[ConfigExample] | No | Full config examples | [{...}] |

**Table: Dependency Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Module/library name | "tm" |
| type | string | "module" or "library" or "application" | "module" |
| reason | string | Why it's needed | "Transaction management" |
| optional | boolean | Is it optional | false |

**Table: ModuleParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "enable_stats" |
| type | string | Data type | "integer" |
| default_value | string | Default value | "1" |
| description | string | What it does | "If the statistics support..." |
| possible_values | array[string] | Valid values/ranges | ["0", "1"] |
| valid_range_min | number | Min value (if numeric) | 0 |
| valid_range_max | number | Max value (if numeric) | null |
| scope | string | Where it applies | "global" |
| example_value | string | Example setting | "0" |
| example_code | string | Usage example | "modparam('dialog', 'enable_stats', 0)" |
| notes | string | Important notes | "IMPORTANT: If dialogs' information..." |

**Table: ModuleFunction Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Function name | "create_dialog" |
| signature | string | Full function signature | "create_dialog([flags])" |
| parameters | array[FunctionParameter] | Function parameters | [{...}] |
| return_type | string | What it returns | "boolean" |
| return_values | array[ReturnValue] | Possible return values | [{...}] |
| description | string | What it does | "Creates dialog for current request" |
| usage_context | array[string] | Which routes can use it | ["REQUEST_ROUTE", "BRANCH_ROUTE"] |
| examples | array[CodeExample] | Usage examples | [{...}] |
| related_functions | array[string] | Related function names | ["match_dialog", "validate_dialog"] |
| version_introduced | string | Version first appeared | "1.0" |
| deprecated | boolean | Is deprecated | false |
| deprecation_note | string | Deprecation info | null |

**Table: FunctionParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "flags" |
| type | string | Parameter type | "string" |
| required | boolean | Is required | false |
| default | string | Default value | null |
| description | string | What it does | "Special behavior flags" |
| valid_values | array[string] | Possible values | ["B", "P", "p", "R", "r", "E"] |

**Table: ReturnValue Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| value | string | Return value | "true" |
| condition | string | When it returns this | "Dialog created successfully" |

**Table: MIFunction Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | MI command name | "dlg_list" |
| parameters | array[MIParameter] | Command parameters | [{...}] |
| return_value | MIReturnValue | What it returns | {...} |
| description | string | What it does | "Lists dialog descriptions" |
| examples | array[CodeExample] | Usage examples | [{...}] |

**Table: MIParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "callid" |
| type | string | Parameter type | "string" |
| required | boolean | Is required | false |
| description | string | What it is | "Call-ID of dialog to list" |

**Table: MIReturnValue Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| type | string | Return type | "json_array" |
| description | string | What it contains | "List of dialog objects" |
| structure | object | JSON structure description | {...} |

**Table: Statistic Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Statistic name | "active_dialogs" |
| type | string | counter/gauge/histogram | "gauge" |
| description | string | What it tracks | "Number of current active dialogs" |
| unit | string | Unit of measurement | "dialogs" |

**Table: Event Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Event name | "E_DLG_STATE_CHANGED" |
| description | string | What triggers it | "Raised when dialog state changes" |
| parameters | array[EventParameter] | Event parameters | [{...}] |
| trigger_conditions | array[string] | When it's raised | ["Dialog confirmed", "Dialog ended"] |
| examples | array[string] | Usage examples | ["event_route[E_DLG_STATE_CHANGED] {...}"] |

**Table: EventParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "id" |
| type | string | Parameter type | "string" |
| description | string | What it contains | "Hex representation of dialog id" |

**Table: PseudoVariable Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Variable name | "$DLG_status" |
| type | string | Data type returned | "integer" |
| readable | boolean | Can read | true |
| writable | boolean | Can write | false |
| scope | string | Where available | "dialog_context" |
| description | string | What it provides | "Status of current dialog" |
| possible_values | array[string] | Possible values | ["NULL", "1", "2", "3", "4", "5"] |
| value_meanings | object | Value explanations | {"1": "Dialog unconfirmed", ...} |
| examples | array[CodeExample] | Usage examples | [{...}] |

**Table: ConfigExample Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| title | string | Example title | "Basic Dialog Tracking" |
| description | string | What it demonstrates | "Shows how to create and track dialogs" |
| code | string | Configuration code | "route { ... }" |
| explanation | string | Code explanation | "This configuration..." |
| use_case | string | When to use it | "Simple call tracking" |

**Table: CodeExample Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| language | string | Code language | "opensips" |
| code | string | Code snippet | "create_dialog();" |
| description | string | What it shows | "Creates a dialog" |
| context | string | Where to use it | "REQUEST_ROUTE" |

---

### 3.3 CORE VARIABLES DOCUMENT STRUCTURE

**Table: CoreVariables Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| variables | array[CoreVariable] | Yes | List of all core variables | [{...}] |
| syntax_notes | string | No | Notes about syntax | "The complete syntax for..." |
| escape_sequences | array[EscapeSequence] | No | Escape sequences info | [{...}] |

**Table: CoreVariable Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Variable name/notation | "$si" |
| alternate_names | array[string] | Alternative names | [] |
| description | string | What it provides | "IP source address of the message" |
| type | string | Data type | "string" |
| readable | boolean | Can be read | true |
| writable | boolean | Can be written to | false |
| scope | string | Where available | "message_context" |
| context | string | Request/reply/both | "both" |
| related_variables | array[string] | Related vars | ["$sp", "$socket_in"] |
| examples | array[CodeExample] | Usage examples | [{...}] |
| notes | string | Additional notes | "Available in all routes" |
| subfields | array[VariableSubfield] | Subfield access | [{...}] |
| indexed | boolean | Supports index | false |
| multi_value | boolean | Can have multiple values | false |

**Table: VariableSubfield Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Subfield name | "ip" |
| access_syntax | string | How to access it | "$socket_in(ip)" |
| description | string | What it returns | "The IP part of the socket" |
| type | string | Data type | "string" |

**Table: EscapeSequence Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| sequence | string | Escape sequence | "$C(xy)" |
| description | string | What it does | "Reference to color escape sequence" |
| parameters | array[string] | Parameters | ["x: foreground", "y: background"] |
| values | object | Valid values | {"x": ["x", "s", "r", ...]} |
| examples | array[CodeExample] | Usage examples | [{...}] |

---

### 3.4 CORE FUNCTIONS DOCUMENT STRUCTURE

**Table: CoreFunctions Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| functions | array[CoreFunction] | Yes | List of all core functions | [{...}] |
| function_categories | array[string] | No | Categories of functions | ["SIP", "Routing", "Logging"] |

**Table: CoreFunction Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Function name | "exit" |
| signature | string | Full signature | "exit()" |
| parameters | array[FunctionParameter] | Parameters | [] |
| return_type | string | Return type | "void" |
| description | string | What it does | "Stops script execution" |
| usage_context | array[string] | Valid routes | ["REQUEST_ROUTE", "FAILURE_ROUTE"] |
| examples | array[CodeExample] | Usage examples | [{...}] |
| category | string | Function category | "Script Control" |
| related_functions | array[string] | Related functions | ["return", "drop"] |

---

### 3.5 CORE PARAMETERS DOCUMENT STRUCTURE

**Table: CoreParameters Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| parameters | array[CoreParameter] | Yes | List of all core parameters | [{...}] |
| parameter_categories | array[string] | No | Parameter groupings | ["Network", "Memory", "Logging"] |

**Table: CoreParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "listen" |
| type | string | Parameter type | "string" |
| default_value | string | Default value | "udp:*:5060" |
| description | string | What it configures | "Sets listening interfaces" |
| syntax | string | Configuration syntax | "listen=protocol:address:port" |
| multiple_allowed | boolean | Can use multiple times | true |
| valid_values | array[string] | Valid options | ["udp", "tcp", "tls", "ws", "wss"] |
| examples | array[CodeExample] | Usage examples | [{...}] |
| category | string | Parameter category | "Network" |
| notes | string | Important notes | "Can be set multiple times" |

---

### 3.6 OPERATORS DOCUMENT STRUCTURE

**Table: Operators Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| operators | array[Operator] | Yes | List of all operators | [{...}] |
| operator_categories | array[string] | Yes | Operator groupings | ["Assignment", "String", "Arithmetic", "Bitwise"] |

**Table: Operator Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| symbol | string | Operator symbol | "+" |
| name | string | Operator name | "Addition / Concatenation" |
| category | string | Operator category | "Arithmetic / String" |
| operand_type | string | unary/binary/ternary | "binary" |
| description | string | What it does | "Adds numbers or concatenates strings" |
| applicable_to | array[string] | Data types | ["integer", "string"] |
| precedence | number | Operator precedence | 4 |
| associativity | string | left/right | "left" |
| examples | array[CodeExample] | Usage examples | [{...}] |

---

### 3.7 STATEMENTS DOCUMENT STRUCTURE

**Table: Statements Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| statements | array[Statement] | Yes | List of all statements | [{...}] |

**Table: Statement Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Statement name | "if" |
| syntax | string | Statement syntax | "if (condition) { ... }" |
| description | string | What it does | "Conditional execution" |
| parameters | array[StatementParameter] | Parameters | [{...}] |
| usage_context | array[string] | Where can be used | ["ALL_ROUTES"] |
| examples | array[CodeExample] | Usage examples | [{...}] |
| related_statements | array[string] | Related statements | ["else", "switch"] |

**Table: StatementParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "condition" |
| type | string | Parameter type | "expression" |
| required | boolean | Is required | true |
| description | string | What it is | "Boolean expression to evaluate" |

---

### 3.8 ROUTE TYPES DOCUMENT STRUCTURE

**Table: RouteTypes Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| route_types | array[RouteType] | Yes | List of all route types | [{...}] |

**Table: RouteType Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Route type name | "request_route" |
| syntax | string | Declaration syntax | "route { ... }" or "route[NAME] { ... }" |
| description | string | What it's for | "Main routing logic for requests" |
| trigger_condition | string | When it's executed | "For each SIP request received" |
| available_variables | array[string] | Available vars | ["$ru", "$si", "$sp", ...] |
| available_functions | array[string] | Callable functions | ["t_relay", "forward", ...] |
| can_call_routes | boolean | Can call sub-routes | true |
| examples | array[CodeExample] | Usage examples | [{...}] |

---

### 3.9 FLAGS DOCUMENT STRUCTURE

**Table: Flags Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| flag_types | array[FlagType] | Yes | Types of flags | [{...}] |

**Table: FlagType Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| type_name | string | Flag type | "Message Flags" |
| description | string | What they're for | "Flags attached to SIP messages" |
| max_flags | number | Maximum number | 32 |
| persistence | string | How long they persist | "transaction" |
| functions | array[FlagFunction] | Related functions | [{...}] |
| examples | array[CodeExample] | Usage examples | [{...}] |

**Table: FlagFunction Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Function name | "setflag" |
| purpose | string | What it does | "Sets a flag" |
| signature | string | Function signature | "setflag(flag_name)" |

---

### 3.10 TRANSFORMATIONS DOCUMENT STRUCTURE

**Table: Transformations Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| transformations | array[Transformation] | Yes | List of all transformations | [{...}] |

**Table: Transformation Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Transformation name | "s.len" |
| class | string | Transformation class | "string" |
| description | string | What it does | "Returns string length" |
| syntax | string | Usage syntax | "{s.len}" |
| parameters | array[TransformationParameter] | Parameters | [] |
| input_type | string | Input data type | "string" |
| output_type | string | Output data type | "integer" |
| examples | array[CodeExample] | Usage examples | [{...}] |
| chainable | boolean | Can be chained | true |

**Table: TransformationParameter Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Parameter name | "separator" |
| type | string | Parameter type | "string" |
| required | boolean | Is required | true |
| description | string | What it does | "Character to split on" |

---

### 3.11 MI COMMANDS DOCUMENT STRUCTURE

**Table: MICommands Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| mi_commands | array[MICommand] | Yes | List of MI commands | [{...}] |
| mi_protocols | array[string] | No | Supported protocols | ["FIFO", "HTTP", "Datagram"] |

**Table: MICommand Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Command name | "uptime" |
| description | string | What it does | "Returns OpenSIPS uptime" |
| parameters | array[MIParameter] | Command parameters | [] |
| return_value | MIReturnValue | What it returns | {...} |
| examples | array[CodeExample] | Usage examples | [{...}] |
| available_in | array[string] | MI transports | ["FIFO", "HTTP"] |

---

### 3.12 EVENTS DOCUMENT STRUCTURE

**Table: Events Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| events | array[EventDefinition] | Yes | List of events | [{...}] |
| event_interface_types | array[string] | No | Event transport types | ["Datagram", "RabbitMQ", "Kafka"] |

**Table: EventDefinition Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Event name | "E_CORE_THRESHOLD" |
| module | string | Module that raises it | "core" |
| description | string | What triggers it | "Raised when threshold exceeded" |
| parameters | array[EventParameter] | Event parameters | [{...}] |
| subscribe_method | string | How to subscribe | "event_route[E_CORE_THRESHOLD]" |
| examples | array[CodeExample] | Usage examples | [{...}] |

---

### 3.13 STATISTICS DOCUMENT STRUCTURE

**Table: Statistics Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| statistics | array[StatisticDefinition] | Yes | List of statistics | [{...}] |
| statistic_access_methods | array[string] | No | How to access stats | ["MI", "Script Variables"] |

**Table: StatisticDefinition Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| name | string | Statistic name | "core:rcv_requests" |
| module | string | Module providing it | "core" |
| type | string | counter/gauge | "counter" |
| description | string | What it tracks | "Received SIP requests" |
| access_methods | array[string] | How to access it | ["get_statistics MI", "$stat(core:rcv_requests)"] |
| reset_method | string | How to reset it | "reset_statistics MI" |

---

### 3.14 INSTALLATION GUIDE STRUCTURE

**Table: InstallationGuide Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| installation_steps | array[InstallStep] | Yes | Installation steps | [{...}] |
| prerequisites | array[Prerequisite] | No | Requirements | [{...}] |
| troubleshooting | array[TroubleshootingItem] | No | Common issues | [{...}] |

**Table: InstallStep Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| step_number | number | Step order | 1 |
| title | string | Step title | "Download Sources" |
| description | string | Step description | "Clone the repository..." |
| commands | array[string] | Commands to run | ["git clone ..."] |
| notes | string | Important notes | "Requires git to be installed" |

---

### 3.15 CONFIGURATION GUIDE STRUCTURE

**Table: ConfigurationGuide Document Fields** (extends Base Document)

| Field | Type | Required | Description | Example Value |
|-------|------|----------|-------------|---------------|
| configuration_sections | array[ConfigSection] | Yes | Config sections | [{...}] |
| best_practices | array[BestPractice] | No | Recommendations | [{...}] |

**Table: ConfigSection Object**

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| section_name | string | Section name | "Global Parameters" |
| description | string | What it covers | "Core configuration parameters" |
| parameters | array[string] | Parameters covered | ["listen", "alias", ...] |
| examples | array[CodeExample] | Examples | [{...}] |

---

## 4. EXAMPLE DATA

### 4.1 Module Example (Dialog Module)

```json
{
  "id": "module-dialog-3.6",
  "document_type": "module",
  "version": "3.6",
  "title": "dialog Module",
  "url": "https://opensips.org/docs/modules/3.6.x/dialog",
  "category": "Modules",
  "section": "Dialog Management",
  "module_name": "dialog",
  "synopsis": "The dialog module provides dialog awareness to the OpenSIPS proxy, keeping track of current dialogs and offering information about them.",
  "overview": "The dialog module provides dialog awareness to the OpenSIPS proxy. Its functionality is to keep trace of the current dialogs, to offer information about them (like how many dialogs are active).",
  "dependencies_required": [
    {
      "name": "tm",
      "type": "module",
      "reason": "Transaction module",
      "optional": false
    }
  ],
  "dependencies_optional": ["rr", "clusterer"],
  "exported_parameters": [
    {
      "name": "enable_stats",
      "type": "integer",
      "default_value": "1",
      "description": "If the statistics support should be enabled or not. Via statistic variables, the module provide information about the dialog processing. Set it to zero to disable or to non-zero to enable it.",
      "possible_values": ["0", "1"],
      "valid_range_min": 0,
      "valid_range_max": 1,
      "scope": "global",
      "example_value": "0",
      "example_code": "modparam(\"dialog\", \"enable_stats\", 0)",
      "notes": "Default value is 1 (enabled)"
    },
    {
      "name": "hash_size",
      "type": "integer",
      "default_value": "4096",
      "description": "The size of the hash table internally used to keep the dialogs. A larger table is much faster but consumes more memory. The hash size must be a power of 2 number.",
      "valid_range_min": 1,
      "scope": "global",
      "example_code": "modparam(\"dialog\", \"hash_size\", 1024)",
      "notes": "IMPORTANT: If dialogs' information should be stored in a database, a constant hash_size should be used, otherwise the restored process will not take place."
    }
  ],
  "exported_functions": [
    {
      "name": "create_dialog",
      "signature": "create_dialog([flags])",
      "parameters": [
        {
          "name": "flags",
          "type": "string",
          "required": false,
          "description": "Special behavior flags",
          "valid_values": ["B", "P", "p", "R", "r", "E"]
        }
      ],
      "return_type": "boolean",
      "return_values": [
        {
          "value": "true",
          "condition": "Dialog created successfully or already exists"
        },
        {
          "value": "false",
          "condition": "Dialog creation failed"
        }
      ],
      "description": "Creates dialog for currently processed request. The request must be an initial request.",
      "usage_context": ["REQUEST_ROUTE"],
      "examples": [
        {
          "language": "opensips",
          "code": "create_dialog();",
          "description": "Basic dialog creation",
          "context": "REQUEST_ROUTE"
        },
        {
          "language": "opensips",
          "code": "create_dialog(\"B\");",
          "description": "Create dialog with BYE on timeout",
          "context": "REQUEST_ROUTE"
        }
      ],
      "related_functions": ["match_dialog", "validate_dialog"]
    }
  ],
  "exported_mi_functions": [
    {
      "name": "dlg_list",
      "parameters": [
        {
          "name": "callid",
          "type": "string",
          "required": false,
          "description": "Call-ID of dialog to list"
        },
        {
          "name": "from_tag",
          "type": "string",
          "required": false,
          "description": "From tag of dialog to list"
        }
      ],
      "return_value": {
        "type": "json_array",
        "description": "List of dialog objects",
        "structure": {
          "type": "array",
          "items": "dialog_object"
        }
      },
      "description": "Lists the description of dialogs. If no parameter is given, all dialogs will be listed.",
      "examples": [
        {
          "language": "bash",
          "code": "opensips-cli -x mi dlg_list",
          "description": "List all dialogs"
        }
      ]
    }
  ],
  "exported_statistics": [
    {
      "name": "active_dialogs",
      "type": "gauge",
      "description": "Returns the number of current active dialogs (may be confirmed or not)",
      "unit": "dialogs"
    }
  ],
  "exported_events": [
    {
      "name": "E_DLG_STATE_CHANGED",
      "description": "This event is raised when the dialog state is changed",
      "parameters": [
        {
          "name": "id",
          "type": "string",
          "description": "hex representation of the dialog id"
        },
        {
          "name": "callid",
          "type": "string",
          "description": "The Call-ID"
        },
        {
          "name": "from_tag",
          "type": "string",
          "description": "The From tag"
        },
        {
          "name": "old_state",
          "type": "integer",
          "description": "Old state of the dialog"
        },
        {
          "name": "new_state",
          "type": "integer",
          "description": "New state of the dialog"
        }
      ],
      "trigger_conditions": [
        "Dialog state changes"
      ],
      "examples": [
        "event_route[E_DLG_STATE_CHANGED] {\n  xlog(\"Dialog $param(id) changed state\\n\");\n}"
      ]
    }
  ],
  "exported_pseudo_variables": [
    {
      "name": "$DLG_status",
      "type": "integer",
      "readable": true,
      "writable": false,
      "scope": "dialog_context",
      "description": "Returns the status of the dialog corresponding to the processed sequential request",
      "possible_values": ["NULL", "1", "2", "3", "4", "5"],
      "value_meanings": {
        "NULL": "Dialog not found",
        "1": "Dialog unconfirmed",
        "2": "Dialog in early state",
        "3": "Confirmed but no ACK",
        "4": "Confirmed with ACK",
        "5": "Dialog ended"
      }
    }
  ]
}
```

### 4.2 Core Variables Example

```json
{
  "id": "core-variables-3.6",
  "document_type": "core_variable",
  "version": "3.6",
  "title": "Core Variables",
  "url": "https://www.opensips.org/Documentation/Script-CoreVar-3-6",
  "category": "Scripting",
  "section": "Core Variables",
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
      "examples": [
        {
          "language": "opensips",
          "code": "if ($si == \"192.168.1.1\") {\n  xlog(\"Request from trusted source\\n\");\n}",
          "description": "Check source IP"
        }
      ]
    },
    {
      "name": "$socket_in",
      "description": "Read-only variable to get the description (proto:ip:port format) of the inbound socket",
      "type": "string",
      "readable": true,
      "writable": false,
      "scope": "message_context",
      "subfields": [
        {
          "name": "ip",
          "access_syntax": "$socket_in(ip)",
          "description": "The IP part of the socket",
          "type": "string"
        },
        {
          "name": "port",
          "access_syntax": "$socket_in(port)",
          "description": "The port part of the socket",
          "type": "integer"
        },
        {
          "name": "proto",
          "access_syntax": "$socket_in(proto)",
          "description": "The protocol name (UDP, TCP, etc)",
          "type": "string"
        }
      ]
    }
  ]
}
```

### 4.3 Operators Example

```json
{
  "id": "operators-3.6",
  "document_type": "operator",
  "version": "3.6",
  "title": "Script Operators",
  "url": "https://www.opensips.org/Documentation/Script-Operators-3-6",
  "category": "Scripting",
  "operator_categories": ["Assignment", "String", "Arithmetic", "Bitwise"],
  "operators": [
    {
      "symbol": "+",
      "name": "Addition / Concatenation",
      "category": "Arithmetic / String",
      "operand_type": "binary",
      "description": "For numbers: addition. For strings: concatenation",
      "applicable_to": ["integer", "string"],
      "precedence": 4,
      "associativity": "left",
      "examples": [
        {
          "language": "opensips",
          "code": "$var(sum) = 4 + 5;",
          "description": "Numeric addition"
        },
        {
          "language": "opensips",
          "code": "$var(uri) = \"sip:\" + $au + \"@\" + $fd;",
          "description": "String concatenation"
        }
      ]
    },
    {
      "symbol": "&",
      "name": "Bitwise AND",
      "category": "Bitwise",
      "operand_type": "binary",
      "description": "Performs bitwise AND operation",
      "applicable_to": ["integer"],
      "precedence": 6,
      "associativity": "left",
      "examples": [
        {
          "language": "opensips",
          "code": "$var(result) = 7 & 3;  # result is 3",
          "description": "Bitwise AND operation"
        }
      ]
    }
  ]
}
```

---

## 5. COLLECTION WORKFLOW

### 5.1 Discovery Phase
1. For each version, fetch the main manual page
2. Extract all documentation URLs from the manual page
3. Identify document type from URL pattern
4. Create document index with metadata

### 5.2 Extraction Phase
1. For each URL, fetch HTML content
2. Determine document type from URL
3. Select appropriate extraction prompt and schema
4. Use LLM (Cerebras `zai-glm-4.7` primary, Gemini 3.1 Pro / Flash-Lite fallback) for extraction
5. Validate against JSON schema
6. Store extracted data

### 5.3 Enhancement Phase
1. Extract relationships between documents
2. Generate keywords
3. Create synopsis
4. Link related documents

### 5.4 Storage Phase
1. Store in structured format (JSON)
2. Index for search
3. Generate embeddings for semantic search

---

## 6. LLM EXTRACTION NOTES

### 6.1 Extraction Strategy
- Primary: Cerebras `zai-glm-4.7` (fast ~1000 tok/s) for all document types
- Fallback: Gemini 3.1 Pro for complex documents (modules, functions); Gemini 3.1 Flash-Lite for simple documents (guides, lists)
- Temperature: 0.0 for maximum precision
- Use structured output mode with JSON schemas

### 6.2 Validation
- Validate all extracted data against schemas
- Check for required fields
- Verify data type correctness
- Flag inconsistencies for review

### 6.3 Quality Control
- For critical documents (modules), perform multi-pass extraction
- Compare results and reconcile differences
- Manual review of flagged items

---

## 7. STORAGE FORMAT

### Output Directory Structure
```
/data/
  /processed/
    /3.6/
      /modules/
        dialog.json
        tm.json
      /core/
        variables.json
        functions.json
        parameters.json
      /scripting/
        operators.json
        statements.json
    /3.5/
      ...
```

### File Naming Convention
- Modules: `{module_name}.json`
- Core: `{type}.json` (e.g., `variables.json`)
- Guides: `{guide_type}.json` (e.g., `installation.json`)

---

## END OF REQUIREMENTS DOCUMENT
