import { Agent } from '@mastra/core/agent';
import { z } from 'zod';
import { llmProvider } from '../services/index.js';
import * as schemas from '../schemas/index.js';
import { BASE_SYSTEM_PROMPT } from '../config/promts.config.js';

export const docExtractorAgent = new Agent({
  id: 'doc-extractor',
  name: 'OpenSIPS Documentation Extractor',
  instructions: BASE_SYSTEM_PROMPT,
  model: 'google/gemini-3.1-pro-preview',
});

/**
 * @description Runs schema-driven extraction via the LLM failover chain.
 * Retries and model switching are handled inside llmProvider.generate(),
 * so this function is a thin pass-through with logging.
 * @template T
 * @param {string} prompt - Fully rendered prompt content.
 * @param {string} schemaType - Schema key to validate against.
 * @param {string | undefined} content - Optional content if prompt does not include it.
 * @param {string | undefined} systemPrompt - Optional system prompt for the LLM.
 * @returns {Promise<T>} Parsed, validated extraction result.
 */
export async function extractDocument<T>(
  prompt: string,
  schemaType: string,
  content?: string,
  systemPrompt?: string,
): Promise<T> {
  const schema = (schemas as any)[schemaType];
  if (!schema) throw new Error(`Schema ${schemaType} not found`);

  const fullPrompt = content ? `${prompt}\n\nDOCUMENT CONTENT:\n${content}` : prompt;
  console.info('[agent:doc-extractor] start', {
    schemaType,
    promptLength: fullPrompt.length,
    hasSystemPrompt: Boolean(systemPrompt),
  });

  const result = await llmProvider.generate(fullPrompt, schema, systemPrompt);
  console.info('[agent:doc-extractor] done', { schemaType });
  return result as T;
}
