import { writeJsonTool } from '../dist/tools/write-json.tool.js';

const version = '3.6';
const data = {
  id: 'core-variables-3.6',
  document_type: 'core_variable',
  version,
  title: 'Core Variables',
  url: 'https://example.com/core-variables',
  content_markdown: '# Core Variables',
  category: 'Scripting',
  extracted_at: new Date().toISOString(),
  variables: [
    {
      name: '$si',
      description: 'Source IP',
      type: 'string',
      readable: true,
      writable: false,
      scope: 'message_context',
      context: 'both',
      examples: [
        {
          language: 'opensips',
          code: '$var(x)=$si;',
          description: 'Use $si',
        },
      ],
      indexed: false,
      multi_value: false,
    },
  ],
};

const result = await writeJsonTool.execute(
  {
    version,
    category: 'core',
    filename: 'variables',
    data,
    schemaType: 'CoreVariableDocumentSchema',
  },
  {},
);

console.log(JSON.stringify(result));
