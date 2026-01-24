import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { fileService } from '../services/index.js';
import * as path from 'path';

type JsonValue = Record<string, unknown>;

/**
 * @description Reads all JSON files in a directory and parses their contents.
 * @param {string} dirPath - Directory containing JSON files.
 * @returns {Promise<Record<string, JsonValue>>} Map of filename (sans .json) to parsed JSON.
 */
async function readJsonMap(dirPath: string): Promise<Record<string, JsonValue>> {
  const files = await fileService.listFiles(dirPath);
  const jsonFiles = files.filter((file) => file.endsWith('.json'));
  const entries = await Promise.all(
    jsonFiles.map(async (file) => {
      const filePath = path.join(dirPath, file);
      const data = await fileService.readDocumentJson(filePath);
      const key = file.replace(/\.json$/, '');
      return [key, data as JsonValue] as const;
    }),
  );

  return Object.fromEntries(entries) as Record<string, JsonValue>;
}

/**
 * @description Reads all JSON files in a directory into an array.
 * @param {string} dirPath - Directory containing JSON files.
 * @returns {Promise<JsonValue[]>} Parsed JSON array.
 */
async function readJsonArray(dirPath: string): Promise<JsonValue[]> {
  const files = await fileService.listFiles(dirPath);
  const jsonFiles = files.filter((file) => file.endsWith('.json'));
  const entries = await Promise.all(
    jsonFiles.map(async (file) => {
      const filePath = path.join(dirPath, file);
      return fileService.readDocumentJson(filePath);
    }),
  );

  return entries as JsonValue[];
}

export const loadAllJsonTool = createTool({
  id: 'load-all-json',
  description: 'Loads all extracted JSON files for processing',
  inputSchema: z.object({
    version: z.string(),
  }),
  outputSchema: z.object({
    modules: z.array(z.any()),
    core: z.record(z.string(), z.any()),
    guides: z.record(z.string(), z.any()),
  }),
  execute: async (context) => {
    const baseDir = path.join('./data/processed', context.version);
    const modulesDir = path.join(baseDir, 'modules');
    const coreDir = path.join(baseDir, 'core');
    const guidesDir = path.join(baseDir, 'guides');

    const [modules, core, guides] = await Promise.all([
      readJsonArray(modulesDir),
      readJsonMap(coreDir),
      readJsonMap(guidesDir),
    ]);

    return { modules, core, guides };
  },
});
