import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { fetchHtmlTool } from '../../tools/fetch-html.tool.js';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { writeJsonTool } from '../../tools/write-json.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';
import { PROMPT_TEMPLATES, type PromptKey } from '../../config/promts.config.js';

function createGuideWorkflow(
  id: string,
  guideType: string,
  promptKey: PromptKey,
  filename: string
) {
  const fetchWithContext = createStep({
    id: `${id}-fetch`,
    inputSchema: z.object({ url: z.string(), version: z.string() }),
    outputSchema: z.object({ html: z.string(), version: z.string(), url: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[guide:${guideType}] fetch:start`, { url: inputData.url });
      const res = await fetchHtmlTool.execute!({ url: inputData.url }, {} as any) as any;
      console.info(`[guide:${guideType}] fetch:done`, { htmlLength: res?.html?.length ?? 0 });
      return { html: res.html, version: inputData.version, url: inputData.url } as any;
    },
  }) as any;

  const extractStep = createStep({
    id: `${id}-extract`,
    inputSchema: z.object({ html: z.string(), version: z.string(), url: z.string() }),
    outputSchema: z.object({ data: z.any(), version: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[guide:${guideType}] extract:start`, {
        version: inputData.version,
        url: inputData.url,
        htmlLength: inputData.html.length,
      });
      const template = PROMPT_TEMPLATES[promptKey];
      const res = await extractWithLlmTool.execute!({
        html: inputData.html,
        schemaType: 'GuideDocumentSchema',
        promptTemplate: template.user,
        promptContext: {
          version: inputData.version,
          url: inputData.url,
        },
        systemPrompt: template.system,
      }, {} as any) as any;
      console.info(`[guide:${guideType}] extract:done`);
      return { data: res.data, version: inputData.version } as any;
    },
  }) as any;

  const validateStep = createStep({
    id: `${id}-validate`,
    inputSchema: z.object({ data: z.any(), version: z.string() }),
    outputSchema: z.object({ data: z.any(), version: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[guide:${guideType}] validate:start`);
      const res = await validateSchemaTool.execute!({
        data: inputData.data,
        schemaType: 'GuideDocumentSchema',
      }, {} as any) as any;
      if (!res.valid) {
        throw new Error(`Validation failed for guide ${guideType}: ${JSON.stringify(res.errors)}`) as any;
      }
      console.info(`[guide:${guideType}] validate:done`);
      return { data: inputData.data, version: inputData.version } as any;
    },
  }) as any;

  const writeStep = createStep({
    id: `${id}-write`,
    inputSchema: z.object({ data: z.any(), version: z.string() }),
    outputSchema: z.object({ filePath: z.string() }),
    execute: async ({ inputData }) => {
      console.info(`[guide:${guideType}] write:start`);
      const res = await writeJsonTool.execute!({
        version: inputData.version,
        category: 'guides',
        filename,
        data: inputData.data,
        schemaType: 'GuideDocumentSchema',
      }, {} as any) as any;
      console.info(`[guide:${guideType}] write:done`, { filePath: res.filePath });
      return { filePath: res.filePath } as any;
    },
  }) as any;

  const updateStateStep = createStep({
    id: `${id}-update-state`,
    inputSchema: z.object({ filePath: z.string() }),
    outputSchema: z.object({ success: z.boolean() }),
    execute: async ({ inputData }) => {
      console.info(`[guide:${guideType}] state:update:start`, { filePath: inputData.filePath });
      await updateStateTool.execute!({
        phase: 'guides',
        action: 'markCompleted',
        itemKey: guideType,
        filePath: inputData.filePath,
      }, {} as any) as any;
      console.info(`[guide:${guideType}] state:update:done`);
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
    .then(fetchWithContext)
    .then(extractStep)
    .then(validateStep)
    .then(writeStep)
    .then(updateStateStep)
  .commit() as any;

  return workflow as any;
}

// 1. Install Guide
export const extractInstallGuideWorkflow = createGuideWorkflow(
  'extract-install-guide',
  'installation_guide',
  'installation_guide',
  'installation'
) as any;

// 2. Config Guide
export const extractConfigGuideWorkflow = createGuideWorkflow(
  'extract-config-guide',
  'configuration_guide',
  'configuration_guide',
  'configuration'
) as any;

// 3. Syntax Guide
export const extractSyntaxGuideWorkflow = createGuideWorkflow(
  'extract-syntax-guide',
  'syntax_guide',
  'syntax_guide',
  'syntax'
) as any;
