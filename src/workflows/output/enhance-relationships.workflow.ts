import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { loadAllJsonTool } from '../../tools/load-all-json.tool.js';
import { enhanceDataTool } from '../../tools/enhance-data.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';

const loadStep = createStep({
  id: 'enhance-load',
  inputSchema: z.object({ version: z.string() }),
  outputSchema: z.object({ modules: z.array(z.any()), core: z.record(z.string(), z.any()), guides: z.record(z.string(), z.any()) }),
  execute: async ({ inputData }) => {
    return await loadAllJsonTool.execute!({ version: inputData.version }, {} as any) as any;
  },
}) as any;

const enhanceStep = createStep({
  id: 'enhance-process',
  inputSchema: z.object({ modules: z.array(z.any()), core: z.record(z.string(), z.any()), guides: z.record(z.string(), z.any()) }),
  outputSchema: z.object({ enhancedData: z.any() }),
  execute: async ({ inputData }) => {
    return await enhanceDataTool.execute!({ data: inputData.modules }, {} as any) as any;
  },
}) as any;

const updateStateStep = createStep({
  id: 'enhance-update-state',
  inputSchema: z.object({ enhancedData: z.any() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async () => {
    await updateStateTool.execute!({
      phase: 'enhancement',
      action: 'markCompleted',
      itemKey: 'all',
    }, {} as any) as any;
    return { success: true } as any;
  },
}) as any;

export const enhanceRelationshipsWorkflow = createWorkflow({
  id: 'enhance-relationships',
  inputSchema: z.object({
    version: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
  }),
}) as any;

enhanceRelationshipsWorkflow
  .then(loadStep)
  .then(enhanceStep)
  .then(updateStateStep)
  .commit() as any;
