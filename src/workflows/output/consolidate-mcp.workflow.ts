import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { loadAllJsonTool } from '../../tools/load-all-json.tool.js';
import { consolidateTool } from '../../tools/consolidate.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';

const loadStep = createStep({
  id: 'consolidate-load',
  inputSchema: z.object({ version: z.string() }),
  outputSchema: z.object({ modules: z.array(z.any()), core: z.record(z.string(), z.any()), guides: z.record(z.string(), z.any()), version: z.string() }),
  execute: async ({ inputData }) => {
    const res = await loadAllJsonTool.execute!({ version: inputData.version }, {} as any) as any;
    return { ...res, version: inputData.version } as any;
  },
}) as any;

const consolidateStep = createStep({
  id: 'consolidate-process',
  inputSchema: z.object({ modules: z.array(z.any()), core: z.record(z.string(), z.any()), guides: z.record(z.string(), z.any()), version: z.string() }),
  outputSchema: z.object({ filePath: z.string() }),
  execute: async ({ inputData }) => {
    const res = await consolidateTool.execute!({
      version: inputData.version,
      modules: inputData.modules,
      core: inputData.core,
      guides: inputData.guides,
    }, {} as any) as any;
    return { filePath: res.filePath } as any;
  },
}) as any;

const updateStateStep = createStep({
  id: 'consolidate-update-state',
  inputSchema: z.object({ filePath: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ inputData }) => {
    await updateStateTool.execute!({
      phase: 'consolidation',
      action: 'markCompleted',
      itemKey: 'all',
      filePath: inputData.filePath,
    }, {} as any) as any;
    return { success: true } as any;
  },
}) as any;

export const consolidateMcpWorkflow = createWorkflow({
  id: 'consolidate-mcp',
  inputSchema: z.object({
    version: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
  }),
}) as any;

consolidateMcpWorkflow
  .then(loadStep)
  .then(consolidateStep)
  .then(updateStateStep)
  .commit() as any;
