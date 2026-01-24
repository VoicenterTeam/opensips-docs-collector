# URL Patterns

## Variable Substitution
- `{VERSION}`: Major.Minor (e.g., "3.6")
- `{VERSION_DASH}`: Major-Minor (e.g., "3-6")

## Patterns

### Modules
- **List**: `https://www.opensips.org/Documentation/Modules-{VERSION_DASH}`
- **Page**: `https://opensips.org/html/docs/modules/{VERSION}.x/{MODULE_NAME}.html`

### Core Documentation
| Type | URL Pattern |
|------|-------------|
| Variables | `Documentation/Script-CoreVar-{VERSION_DASH}` |
| Functions | `Documentation/Script-CoreFunctions-{VERSION_DASH}` |
| Parameters | `Documentation/Script-CoreParameters-{VERSION_DASH}` |
| Operators | `Documentation/Script-Operators-{VERSION_DASH}` |
| Statements | `Documentation/Script-Statements-{VERSION_DASH}` |
| Routes | `Documentation/Script-Routes-{VERSION_DASH}` |
| Flags | `Documentation/Script-Flags-{VERSION_DASH}` |
| Transformations | `Documentation/Script-Tran-{VERSION_DASH}` |
| Async | `Documentation/Script-Async-{VERSION_DASH}` |
| MI Commands | `Documentation/Interface-CoreMI-{VERSION_DASH}` |
| Events | `Documentation/Interface-CoreEvents-{VERSION_DASH}` |
| Statistics | `Documentation/Interface-CoreStatistics-{VERSION_DASH}` |

### Guides
| Type | URL Pattern |
|------|-------------|
| Install | `Documentation/Install-CompileAndInstall-{VERSION_DASH}` |
| Config | `Documentation/Configure-File-{VERSION_DASH}` |
| Syntax | `Documentation/Script-Syntax-{VERSION_DASH}` |
