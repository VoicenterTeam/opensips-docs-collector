import { CoreVariableDocumentSchema } from '../dist/schemas/core/variables.schema.js';
import { CoreFunctionDocumentSchema } from '../dist/schemas/core/functions.schema.js';
import { CoreParameterDocumentSchema } from '../dist/schemas/core/parameters.schema.js';
import { OperatorDocumentSchema } from '../dist/schemas/core/operators.schema.js';
import { StatementDocumentSchema } from '../dist/schemas/core/statements.schema.js';
import { RouteDocumentSchema } from '../dist/schemas/core/routes.schema.js';
import { FlagDocumentSchema } from '../dist/schemas/core/flags.schema.js';
import { TransformationDocumentSchema } from '../dist/schemas/core/transformations.schema.js';
import { AsyncDocumentSchema } from '../dist/schemas/core/async.schema.js';
import { MICommandDocumentSchema } from '../dist/schemas/core/mi-commands.schema.js';
import { EventDocumentSchema } from '../dist/schemas/core/events.schema.js';
import { StatisticDocumentSchema } from '../dist/schemas/core/statistics.schema.js';

const base = {
  id: 'core-dummy-3.6',
  version: '3.6',
  title: 'Dummy Core Doc',
  url: 'https://example.com',
  content_markdown: '# Dummy',
  category: 'Core',
  extracted_at: new Date().toISOString(),
};

const documents = [
  {
    name: 'core_variable',
    schema: CoreVariableDocumentSchema,
    value: {
      ...base,
      document_type: 'core_variable',
      variables: [
        {
          name: '$si',
          description: 'Source IP',
          type: 'string',
          readable: true,
          writable: false,
          scope: 'message_context',
          context: 'both',
          examples: [{ language: 'opensips', code: '$var(x)=$si;', description: 'Use $si' }],
          indexed: false,
          multi_value: false,
        },
      ],
    },
  },
  {
    name: 'core_function',
    schema: CoreFunctionDocumentSchema,
    value: {
      ...base,
      document_type: 'core_function',
      functions: [
        {
          name: 't_relay',
          signature: 't_relay()',
          parameters: [
            { name: 'flags', type: 'string', required: false, description: 'Flags' },
          ],
          return_type: 'bool',
          description: 'Relay request',
          usage_context: ['REQUEST_ROUTE'],
          examples: [{ language: 'opensips', code: 't_relay();', description: 'Relay' }],
        },
      ],
    },
  },
  {
    name: 'core_parameter',
    schema: CoreParameterDocumentSchema,
    value: {
      ...base,
      document_type: 'core_parameter',
      parameters: [
        {
          name: 'listen',
          type: 'string',
          default_value: 'udp:127.0.0.1:5060',
          description: 'Listen address',
          multiple_allowed: true,
          examples: [{ language: 'opensips', code: 'listen=udp:127.0.0.1:5060', description: 'Listen' }],
        },
      ],
    },
  },
  {
    name: 'operator',
    schema: OperatorDocumentSchema,
    value: {
      ...base,
      document_type: 'operator',
      operator_categories: ['Arithmetic'],
      operators: [
        {
          symbol: '+',
          name: 'Addition',
          category: 'Arithmetic',
          operand_type: 'binary',
          description: 'Adds values',
          applicable_to: ['integer', 'string'],
          precedence: 4,
          associativity: 'left',
          examples: [{ language: 'opensips', code: '$var(x)=1+1;', description: 'Add' }],
        },
      ],
    },
  },
  {
    name: 'statement',
    schema: StatementDocumentSchema,
    value: {
      ...base,
      document_type: 'statement',
      statements: [
        {
          name: 'if',
          syntax: 'if (condition) { ... }',
          description: 'Conditional execution',
          parameters: [
            { name: 'condition', type: 'expression', required: true, description: 'Condition' },
          ],
          usage_context: ['ALL_ROUTES'],
          examples: [{ language: 'opensips', code: 'if ($si) { xlog("ok"); }', description: 'If' }],
        },
      ],
    },
  },
  {
    name: 'route_type',
    schema: RouteDocumentSchema,
    value: {
      ...base,
      document_type: 'route_type',
      route_types: [
        {
          name: 'request_route',
          syntax: 'route { ... }',
          description: 'Main route',
          trigger_condition: 'On request',
          can_call_routes: true,
          examples: [{ language: 'opensips', code: 'route { xlog("ok"); }', description: 'Route' }],
        },
      ],
    },
  },
  {
    name: 'flag',
    schema: FlagDocumentSchema,
    value: {
      ...base,
      document_type: 'flag',
      flag_types: [
        {
          type_name: 'Message Flags',
          description: 'Flags on message',
          max_flags: 32,
          persistence: 'transaction',
          functions: [
            { name: 'setflag', purpose: 'Set flag', signature: 'setflag(flag)' },
          ],
          examples: [{ language: 'opensips', code: 'setflag(1);', description: 'Flag' }],
        },
      ],
    },
  },
  {
    name: 'transformation',
    schema: TransformationDocumentSchema,
    value: {
      ...base,
      document_type: 'transformation',
      transformations: [
        {
          name: 's.len',
          class: 'string',
          description: 'Length',
          syntax: '{s.len}',
          parameters: [],
          input_type: 'string',
          output_type: 'integer',
          examples: [{ language: 'opensips', code: '$var(l)=$var(x){s.len};', description: 'Len' }],
          chainable: true,
        },
      ],
    },
  },
  {
    name: 'async_statement',
    schema: AsyncDocumentSchema,
    value: {
      ...base,
      document_type: 'async_statement',
      statements: [
        {
          name: 'async',
          syntax: 'async()',
          description: 'Async call',
          parameters: [
            { name: 'route', type: 'string', required: true, description: 'Resume route' },
          ],
          usage_context: ['REQUEST_ROUTE'],
          examples: [{ language: 'opensips', code: 'async(route);', description: 'Async' }],
        },
      ],
    },
  },
  {
    name: 'mi_command',
    schema: MICommandDocumentSchema,
    value: {
      ...base,
      document_type: 'mi_command',
      mi_commands: [
        {
          name: 'uptime',
          description: 'Show uptime',
          parameters: [],
          return_value: { type: 'string', description: 'Uptime' },
          examples: [{ language: 'bash', code: 'opensips-cli -x mi uptime', description: 'Uptime' }],
        },
      ],
    },
  },
  {
    name: 'event',
    schema: EventDocumentSchema,
    value: {
      ...base,
      document_type: 'event',
      events: [
        {
          name: 'E_CORE_THRESHOLD',
          module: 'core',
          description: 'Threshold event',
          parameters: [],
          subscribe_method: 'event_route[E_CORE_THRESHOLD]',
          examples: [{ language: 'opensips', code: 'event_route[E_CORE_THRESHOLD] {}', description: 'Event' }],
        },
      ],
    },
  },
  {
    name: 'statistic',
    schema: StatisticDocumentSchema,
    value: {
      ...base,
      document_type: 'statistic',
      statistics: [
        {
          name: 'core:rcv_requests',
          module: 'core',
          type: 'counter',
          description: 'Requests',
          access_methods: ['get_statistics'],
        },
      ],
    },
  },
];

for (const { name, schema, value } of documents) {
  schema.parse(value);
  console.log(`Validated ${name}`);
}
