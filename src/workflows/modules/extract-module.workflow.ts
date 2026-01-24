import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { fetchHtmlTool } from '../../tools/fetch-html.tool.js';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { writeJsonTool } from '../../tools/write-json.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';
import { PROMPT_TEMPLATES } from '../../config/promts.config.js';

const fetchWithContext = createStep({
  id: 'module-fetch',
  inputSchema: z.object({ url: z.string(), version: z.string(), moduleName: z.string() }),
  outputSchema: z.object({ html: z.string(), version: z.string(), moduleName: z.string(), url: z.string() }),
  execute: async ({ inputData }) => {
    const res = await fetchHtmlTool.execute!({ url: inputData.url }, {} as any) as any;
    return { html: res.html, version: inputData.version, moduleName: inputData.moduleName, url: inputData.url } as any;
  },
}) as any;

const extractModuleStep = createStep({
  id: 'module-extract',
  inputSchema: z.object({ html: z.string(), version: z.string(), moduleName: z.string(), url: z.string() }),
  outputSchema: z.object({ data: z.any(), version: z.string(), moduleName: z.string() }),
  execute: async ({ inputData }) => {
    const template = PROMPT_TEMPLATES.module;
    const res = await extractWithLlmTool.execute!({
      html: inputData.html,
      schemaType: 'ModuleDocumentSchema',
      promptTemplate: template.user,
      promptContext: {
        version: inputData.version,
        url: inputData.url,
        module_name: inputData.moduleName,
      },
      systemPrompt: template.system,
    }, {} as any) as any;
    return { data: res.data, version: inputData.version, moduleName: inputData.moduleName } as any;
  },
}) as any;

const validateModuleStep = createStep({
  id: 'module-validate',
  inputSchema: z.object({ data: z.any(), version: z.string(), moduleName: z.string() }),
  outputSchema: z.object({ data: z.any(), version: z.string(), moduleName: z.string() }),
  execute: async ({ inputData }) => {
    const res = await validateSchemaTool.execute!({
      data: inputData.data,
      schemaType: 'ModuleDocumentSchema',
    }, {} as any) as any;
    if (!res.valid) {
      throw new Error(`Validation failed for module ${inputData.moduleName}: ${JSON.stringify(res.errors)}`) as any;
    }
    return { data: inputData.data, version: inputData.version, moduleName: inputData.moduleName } as any;
  },
}) as any;

const writeModuleStep = createStep({
  id: 'module-write',
  inputSchema: z.object({ data: z.any(), version: z.string(), moduleName: z.string() }),
  outputSchema: z.object({ filePath: z.string(), moduleName: z.string() }),
  execute: async ({ inputData }) => {
    const res = await writeJsonTool.execute!({
      version: inputData.version,
      category: 'modules',
      filename: inputData.moduleName,
      data: inputData.data,
      schemaType: 'ModuleDocumentSchema',
    }, {} as any) as any;
    return { filePath: res.filePath, moduleName: inputData.moduleName } as any;
  },
}) as any;

const updateStateModuleStep = createStep({
  id: 'module-update-state',
  inputSchema: z.object({ filePath: z.string(), moduleName: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ inputData }) => {
    await updateStateTool.execute!({
      phase: 'modules',
      action: 'markCompleted',
      itemKey: inputData.moduleName,
      filePath: inputData.filePath,
    }, {} as any) as any;
    return { success: true } as any;
  },
}) as any;

export const extractModuleWorkflow = createWorkflow({
  id: 'extract-module',
  description: 'Extracts documentation for a single OpenSIPS module',
  inputSchema: z.object({
    version: z.string(),
    moduleName: z.string(),
    url: z.string().url(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
  }),
}) as any;

extractModuleWorkflow
  .then(fetchWithContext)
  .then(extractModuleStep)
  .then(validateModuleStep)
  .then(writeModuleStep)
  .then(updateStateModuleStep)
  .commit() as any;
