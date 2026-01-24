import { Agent } from '@mastra/core/agent';
import { z } from 'zod';
import { llmProvider } from '../services/index.js';
import * as schemas from '../schemas/index.js';
import { BASE_SYSTEM_PROMPT } from '../config/promts.config.js';

export const docExtractorAgent = new Agent({
  id: 'doc-extractor',
  name: 'OpenSIPS Documentation Extractor',
  instructions: BASE_SYSTEM_PROMPT,
  model: 'google/gemini-3-pro-preview',
});

/**
 * Helper to run the extraction logic using our abstracted LLM provider
 * This bypasses the Mastra Agent execution engine for direct control over the LLM loop
 */
/**
 * @description Runs schema-driven extraction with retry support.
 * It keeps poking the LLM until it behaves or runs out of retries.
 * @template T
 * @param {string} prompt - Fully rendered prompt content.
 * @param {string} schemaType - Schema key to validate against.
 * @param {string | undefined} content - Optional content if prompt does not include it.
 * @param {string | undefined} systemPrompt - Optional system prompt for the LLM.
 * @param {number} retries - How many retry attempts remain.
 * @returns {Promise<T>} Parsed, validated extraction result.
 */
export async function extractDocument<T>(
  prompt: string,
  schemaType: string,
  content?: string,
  systemPrompt?: string,
  retries = 2
): Promise<T> {
  const schema = (schemas as any)[schemaType];
  if (!schema) throw new Error(`Schema ${schemaType} not found`);

  // Pass 1: Raw Extraction
  const fullPrompt = content ? `${prompt}\n\nDOCUMENT CONTENT:\n${content}` : prompt;
  
  try {
    const result = await llmProvider.generate(fullPrompt, schema, systemPrompt);
    return result as T;
  } catch (error) {
    if (retries > 0) {
      console.warn(`Extraction failed for ${schemaType}, retrying... (${retries} attempts left)`);
      return extractDocument(prompt, schemaType, content, systemPrompt, retries - 1);
    }
    throw error;
  }
}
