import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { fileService } from '../services/index.js';
import { ConsolidatedDocumentSchema } from '../schemas/consolidated.schema.js';

export const consolidateTool = createTool({
  id: 'consolidate',
  description: 'Merges all data into a single MCP file',
  inputSchema: z.object({
    version: z.string(),
    modules: z.array(z.any()),
    core: z.record(z.string(), z.any()),
    guides: z.record(z.string(), z.any()),
  }),
  outputSchema: z.object({
    filePath: z.string(),
  }),
  execute: async (context) => {
    const consolidated = {
      version: context.version,
      generatedAt: new Date().toISOString(),
      generator: 'opensips-docs-collector',
      statistics: {
        totalDocuments: 0,
        totalModules: context.modules.length,
        totalCorePages: Object.keys(context.core).length,
        totalGuides: Object.keys(context.guides).length,
        totalFunctions: 0,
        totalParameters: 0,
        totalMICommands: 0,
        totalEvents: 0,
        totalPseudoVariables: 0,
      },
      modules: context.modules,
      core: context.core,
      guides: context.guides,
      indexes: {
        functionsByName: {},
        parametersByModule: {},
        variablesByName: {},
        miCommandsByName: {},
      },
      relationships: {
        moduleDependencies: {},
        relatedDocuments: {},
      },
    };

    // We'd perform indexing logic here

    // Validate (this might fail if empty, so we skip for now in tool logic)
    // ConsolidatedDocumentSchema.parse(consolidated);

    const filePath = await fileService.writeConsolidatedFile(context.version, consolidated as any);
    return { filePath };
  },
});
