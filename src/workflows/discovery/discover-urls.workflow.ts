import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { fetchHtmlTool } from '../../tools/fetch-html.tool.js';
import { parseModuleListTool } from '../../tools/parse-module-list.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';

type StepContext<TInput> = {
  inputData: TInput;
};

const BuildUrlInputSchema = z.object({ version: z.string() });
const BuildUrlOutputSchema = z.object({ url: z.string() });

const FetchInputSchema = z.object({ url: z.string() });
const FetchOutputSchema = z.object({ html: z.string() });

const ParseInputSchema = z.object({ html: z.string() });
const ParseOutputSchema = z.object({ modules: z.array(z.string()) });

const UpdateStateInputSchema = z.object({ modules: z.array(z.string()) });
const UpdateStateOutputSchema = z.object({ success: z.boolean() });

const WorkflowInputSchema = z.object({ version: z.string() });
const WorkflowOutputSchema = z.object({ success: z.boolean() });

type BuildUrlInput = z.infer<typeof BuildUrlInputSchema>;
type BuildUrlOutput = z.infer<typeof BuildUrlOutputSchema>;
type FetchInput = z.infer<typeof FetchInputSchema>;
type FetchOutput = z.infer<typeof FetchOutputSchema>;
type ParseInput = z.infer<typeof ParseInputSchema>;
type ParseOutput = z.infer<typeof ParseOutputSchema>;
type UpdateStateInput = z.infer<typeof UpdateStateInputSchema>;
type UpdateStateOutput = z.infer<typeof UpdateStateOutputSchema>;

/**
 * @description Validates tool output against a schema and throws on failure.
 * It's the bouncer at the door: no schema match, no entry.
 * @template TOutput
 * @param {z.ZodType<TOutput>} schema - Schema to validate against.
 * @param {unknown} result - Raw tool output to validate.
 * @param {string} errorMessage - Context to include on failure.
 * @returns {TOutput} Parsed and validated output.
 */
function parseToolResult<TOutput>(
  schema: z.ZodType<TOutput>,
  result: unknown,
  errorMessage: string,
): TOutput {
  const parsed = schema.safeParse(result);
  if (!parsed.success) {
    throw new Error(`${errorMessage}: ${parsed.error.message}`);
  }
  return parsed.data;
}

/**
 * @description Builds the OpenSIPS modules list URL for a given version.
 * It swaps dots for dashes so the docs site stays happy.
 * @param {StepContext<BuildUrlInput>} context - Version input payload.
 * @returns {Promise<BuildUrlOutput>} The fully constructed modules list URL.
 */
async function executeBuildUrlStep(
  { inputData }: StepContext<BuildUrlInput>,
): Promise<BuildUrlOutput> {
  console.info('[discovery] build-url:start', { version: inputData.version });
  const versionDash = inputData.version.replace('.', '-');
  console.info('[discovery] build-url:done', { versionDash });
  return {
    url: `https://www.opensips.org/Documentation/Modules-${versionDash}`,
  };
}

/**
 * @description Fetches the raw HTML for the modules listing page.
 * @param {StepContext<FetchInput>} context - URL input payload.
 * @returns {Promise<FetchOutput>} The fetched HTML content.
 */
async function executeFetchStep(
  { inputData }: StepContext<FetchInput>,
): Promise<FetchOutput> {
  console.info('[discovery] fetch:start', { url: inputData.url });
  const result = await fetchHtmlTool.execute?.({ url: inputData.url }, {});
  if (!result) {
    throw new Error('fetchHtmlTool returned no result');
  }
  const parsed = parseToolResult(FetchOutputSchema, result, 'fetchHtmlTool result invalid');
  console.info('[discovery] fetch:done', { htmlLength: parsed.html.length });
  return parsed;
}

/**
 * @description Parses module names out of the fetched HTML page.
 * @param {StepContext<ParseInput>} context - HTML input payload.
 * @returns {Promise<ParseOutput>} Parsed module name list.
 */
async function executeParseStep(
  { inputData }: StepContext<ParseInput>,
): Promise<ParseOutput> {
  console.info('[discovery] parse:start', { htmlLength: inputData.html.length });
  const result = await parseModuleListTool.execute?.({ html: inputData.html }, {});
  if (!result) {
    throw new Error('parseModuleListTool returned no result');
  }
  const parsed = parseToolResult(ParseOutputSchema, result, 'parseModuleListTool result invalid');
  console.info('[discovery] parse:done', { modulesCount: parsed.modules.length });
  return parsed;
}

/**
 * @description Stores discovery results in the state file.
 * @param {StepContext<UpdateStateInput>} context - Modules list payload.
 * @returns {Promise<UpdateStateOutput>} Success flag.
 */
async function executeUpdateStateStep(
  { inputData }: StepContext<UpdateStateInput>,
): Promise<UpdateStateOutput> {
  console.info('[discovery] state:update:start', { modulesCount: inputData.modules.length });
  const result = {
    totalModules: inputData.modules.length,
    totalCoreDocs: 12,
    totalGuides: 3,
    modules: inputData.modules,
  };
  
  const updateResult = await updateStateTool.execute?.({
    phase: 'discovery',
    action: 'updateDiscovery',
    result,
  }, {});

  if (!updateResult) {
    throw new Error('updateStateTool returned no result');
  }

  console.info('[discovery] state:update:done');
  return parseToolResult(UpdateStateOutputSchema, updateResult, 'updateStateTool result invalid');
}

const buildUrlStep = createStep({
  id: 'build-url',
  inputSchema: BuildUrlInputSchema,
  outputSchema: BuildUrlOutputSchema,
  execute: executeBuildUrlStep,
});

const fetchStep = createStep({
  id: 'fetch-modules-page',
  inputSchema: FetchInputSchema,
  outputSchema: FetchOutputSchema,
  execute: executeFetchStep,
});

const parseStep = createStep({
  id: 'parse-modules',
  inputSchema: ParseInputSchema,
  outputSchema: ParseOutputSchema,
  execute: executeParseStep,
});

const updateStateStep = createStep({
  id: 'update-discovery-state',
  inputSchema: UpdateStateInputSchema,
  outputSchema: UpdateStateOutputSchema,
  execute: executeUpdateStateStep,
});

export const discoverUrlsWorkflow = createWorkflow({
  id: 'discover-urls',
  description: 'Discovers all documentation URLs for a specific version',
  inputSchema: WorkflowInputSchema,
  outputSchema: WorkflowOutputSchema,
});

discoverUrlsWorkflow
  .then(buildUrlStep)
  .then(fetchStep)
  .then(parseStep)
  .then(updateStateStep)
  .commit();
