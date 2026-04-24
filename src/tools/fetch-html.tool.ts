import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { fetcherService } from '../services/index.js';

const FetchHtmlInputSchema = z.object({
  url: z.string().url(),
});

const FetchHtmlOutputSchema = z.object({
  html: z.string(),
});

type FetchHtmlInput = z.infer<typeof FetchHtmlInputSchema>;
type FetchHtmlOutput = z.infer<typeof FetchHtmlOutputSchema>;

/**
 * @description Fetches HTML text for a URL so downstream steps can play with it.
 * It brings home the raw page and tries not to spill it on the carpet.
 * @param {FetchHtmlInput} context - Tool input containing the target URL.
 * @returns {Promise<FetchHtmlOutput>} HTML payload for the workflow pipeline.
 */
async function executeFetchHtml(context: FetchHtmlInput): Promise<FetchHtmlOutput> {
  console.info('[tool:fetch-html] start', { url: context.url });
  const html = await fetcherService.fetchText(context.url);
  console.info('[tool:fetch-html] done', { htmlLength: html.length });
  return { html };
}

export const fetchHtmlTool = createTool({
  id: 'fetch-html',
  description: 'Fetches raw HTML content from a URL',
  inputSchema: FetchHtmlInputSchema,
  outputSchema: FetchHtmlOutputSchema,
  execute: executeFetchHtml,
});
