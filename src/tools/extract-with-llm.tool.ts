import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { extractDocument } from '../agents/doc-extractor.agent.js';
import { converterService } from '../services/index.js';
import { renderPrompt } from '../config/promts.config.js';

export const extractWithLlmTool = createTool({
  id: 'extract-with-llm',
  description: 'Extracts structured data from HTML using LLM',
  inputSchema: z.object({
    html: z.string(),
    schemaType: z.string(),
    promptTemplate: z.string(),
    promptContext: z.record(z.string(), z.string()).optional(),
    systemPrompt: z.string().optional(),
  }),
  outputSchema: z.object({
    data: z.any(),
  }),
  execute: async (context) => {
    const markdown = converterService.convert(context.html);
    const prompt = renderPrompt(context.promptTemplate, {
      ...(context.promptContext ?? {}),
      content_markdown: markdown,
    });
    const data = await extractDocument(prompt, context.schemaType, undefined, context.systemPrompt);
    return { data };
  },
});
