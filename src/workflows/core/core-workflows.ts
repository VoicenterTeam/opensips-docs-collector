import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { fetchHtmlTool } from '../../tools/fetch-html.tool.js';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { writeJsonTool } from '../../tools/write-json.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';
import { PROMPT_TEMPLATES, type PromptKey } from '../../config/promts.config.js';

// Base Core Workflow Factory
export function createCoreWorkflow(
  id: string,
  schemaType: string,
  docType: string,
  promptKey: PromptKey,
  filename: string
) {
  const fetchWithVersion = createStep({
    id: `${id}-fetch-v`,
    inputSchema: z.object({ url: z.string(), version: z.string() }),
    outputSchema: z.object({ html: z.string(), version: z.string(), url: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[core:${docType}] fetch:start`, {
        url: inputData.url,
        version: inputData.version,
      });
      const res = await fetchHtmlTool.execute!({ url: inputData.url }, {} as any) as any;
      console.info(`[core:${docType}] fetch:done`, {
        htmlLength: res?.html?.length ?? 0,
      });
      return { html: res.html, version: inputData.version, url: inputData.url } as any;
    },
  }) as any;

  const extractWithVersion = createStep({
    id: `${id}-extract-v`,
    inputSchema: z.object({ html: z.string(), version: z.string(), url: z.string() }),
    outputSchema: z.object({ data: z.any(), version: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[core:${docType}] extract:start`, {
        version: inputData.version,
        url: inputData.url,
        htmlLength: inputData.html.length,
      });
      const template = PROMPT_TEMPLATES[promptKey];
      const res = await extractWithLlmTool.execute!({
        html: inputData.html,
        schemaType,
        promptTemplate: template.user,
        promptContext: {
          version: inputData.version,
          url: inputData.url,
        },
        systemPrompt: template.system,
      }, {} as any) as any;
      console.info(`[core:${docType}] extract:done`);
      return { data: res.data, version: inputData.version } as any;
    },
  }) as any;

  const validateAndPass = createStep({
    id: `${id}-validate-pass`,
    inputSchema: z.object({ data: z.any(), version: z.string() }),
    outputSchema: z.object({ data: z.any(), version: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[core:${docType}] validate:start`);
      const res = await validateSchemaTool.execute!({
        data: inputData.data,
        schemaType,
      }, {} as any) as any;
      if (!res.valid) {
        throw new Error(`Validation failed for ${docType}: ${JSON.stringify(res.errors)}`) as any;
      }
      console.info(`[core:${docType}] validate:done`);
      return { data: inputData.data, version: inputData.version } as any;
    },
  }) as any;

  const writeStep = createStep({
    id: `${id}-write`,
    inputSchema: z.object({ data: z.any(), version: z.string() }),
    outputSchema: z.object({ filePath: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[core:${docType}] write:start`);
      const res = await writeJsonTool.execute!({
        version: inputData.version,
        category: 'core',
        filename,
        data: inputData.data,
        schemaType,
      }, {} as any) as any;
      console.info(`[core:${docType}] write:done`, { filePath: res.filePath });
      return { filePath: res.filePath } as any;
    },
  }) as any;

  const updateStateStep = createStep({
    id: `${id}-update-state`,
    inputSchema: z.object({ filePath: z.string() }),
    outputSchema: z.object({ success: z.boolean() }),
    execute: async ({ inputData }) => {
      console.info(`[core:${docType}] state:update:start`, { filePath: inputData.filePath });
      await updateStateTool.execute!({
        phase: 'core',
        action: 'markCompleted',
        itemKey: docType,
        filePath: inputData.filePath,
      }, {} as any) as any;
      console.info(`[core:${docType}] state:update:done`);
      return { success: true } as any;
    },
  }) as any;

  const workflow = createWorkflow({
    id,
    inputSchema: z.object({
      version: z.string(),
      url: z.string().url(),
    }),
    outputSchema: z.object({
      success: z.boolean(),
    }),
  }) as any;

  workflow
    .then(fetchWithVersion)
    .then(extractWithVersion)
    .then(validateAndPass)
    .then(writeStep)
    .then(updateStateStep)
  .commit() as any;

  return workflow as any;
}

// 1. Core Variables
export const extractCoreVariablesWorkflow = createCoreWorkflow(
  'extract-core-variables',
  'CoreVariableDocumentSchema',
  'core_variable',
  'core_variable',
  'variables'
) as any;

// 2. Core Functions
export const extractCoreFunctionsWorkflow = createCoreWorkflow(
  'extract-core-functions',
  'CoreFunctionDocumentSchema',
  'core_function',
  'core_function',
  'functions'
) as any;

// 3. Core Parameters
export const extractCoreParametersWorkflow = createCoreWorkflow(
  'extract-core-parameters',
  'CoreParameterDocumentSchema',
  'core_parameter',
  'core_parameter',
  'parameters'
) as any;

// 4. Operators
export const extractOperatorsWorkflow = createCoreWorkflow(
  'extract-operators',
  'OperatorDocumentSchema',
  'operator',
  'operator',
  'operators'
) as any;

// 5. Statements
export const extractStatementsWorkflow = createCoreWorkflow(
  'extract-statements',
  'StatementDocumentSchema',
  'statement',
  'statement',
  'statements'
) as any;

// 6. Routes
export const extractRoutesWorkflow = createCoreWorkflow(
  'extract-routes',
  'RouteDocumentSchema',
  'route_type',
  'route_type',
  'routes'
) as any;

// 7. Flags
export const extractFlagsWorkflow = createCoreWorkflow(
  'extract-flags',
  'FlagDocumentSchema',
  'flag',
  'flag',
  'flags'
) as any;

// 8. Transformations
export const extractTransformationsWorkflow = createCoreWorkflow(
  'extract-transformations',
  'TransformationDocumentSchema',
  'transformation',
  'transformation',
  'transformations'
) as any;

// 9. Async
export const extractAsyncWorkflow = createCoreWorkflow(
  'extract-async',
  'AsyncDocumentSchema',
  'async_statement',
  'async_statement',
  'async'
) as any;

// 10. MI Commands
export const extractMICommandsWorkflow = createCoreWorkflow(
  'extract-mi-commands',
  'MICommandDocumentSchema',
  'mi_command',
  'mi_command',
  'mi-commands'
) as any;

// 11. Events
export const extractEventsWorkflow = createCoreWorkflow(
  'extract-events',
  'EventDocumentSchema',
  'event',
  'event',
  'events'
) as any;

// 12. Statistics
export const extractStatisticsWorkflow = createCoreWorkflow(
  'extract-statistics',
  'StatisticDocumentSchema',
  'statistic',
  'statistic',
  'statistics'
) as any;
