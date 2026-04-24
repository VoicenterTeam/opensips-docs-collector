import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { fileService } from '../services/index.js';
import * as schemas from '../schemas/index.js';

export const writeJsonTool = createTool({
  id: 'write-json',
  description: 'Writes validated JSON data to the file system',
  inputSchema: z.object({
    version: z.string(),
    category: z.enum(['modules', 'core', 'guides']),
    filename: z.string(),
    data: z.any(),
    schemaType: z.string().describe('Name of the exported schema in src/schemas/index.ts'),
  }),
  outputSchema: z.object({
    filePath: z.string(),
  }),
  execute: async (context) => {
    console.info('[tool:write-json] start', {
      version: context.version,
      category: context.category,
      filename: context.filename,
      schemaType: context.schemaType,
    });
    // Dynamically get the schema
    const schema = (schemas as any)[context.schemaType];
    if (!schema) {
      throw new Error(`Schema ${context.schemaType} not found`);
    }

    const filePath = await fileService.writeDocumentJson(
      context.version,
      context.category,
      context.filename,
      context.data,
      schema
    );

    console.info('[tool:write-json] done', { filePath });
    return { filePath };
  },
});
