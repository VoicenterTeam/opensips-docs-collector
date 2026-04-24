import { createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';
import { PROMPT_TEMPLATES, type PromptKey } from '../../config/promts.config.js';

/**
 * @description Configuration for creating a module section extraction step.
 */
export interface ModuleSectionConfig {
  sectionName: string;
  schemaType: string;
  promptKey: PromptKey;
  required: boolean;
  headingKeys: string[];
}

/**
 * @description Input schema for module section extraction steps.
 * HTML is pre-fetched and passed to all sections.
 */
export const ModuleSectionInputSchema = z.object({
  html: z.string().describe('Pre-fetched HTML content'),
  version: z.string(),
  moduleName: z.string(),
  url: z.string(),
});

/**
 * @description Output schema for module section extraction steps.
 */
export const ModuleSectionOutputSchema = z.object({
  sectionName: z.string(),
  data: z.any(),
  success: z.boolean(),
  error: z.string().optional(),
});

export type ModuleSectionInput = z.infer<typeof ModuleSectionInputSchema>;
export type ModuleSectionOutput = z.infer<typeof ModuleSectionOutputSchema>;

/**
 * @description Creates an extraction step for a specific module section.
 * This step extracts, validates, and updates state for a single section.
 * It does NOT throw on failure; instead it returns success: false with error.
 * @param {ModuleSectionConfig} config - Section configuration.
 * @returns {ReturnType<typeof createStep>} Mastra step for section extraction.
 */
export function createModuleSectionExtractStep(config: ModuleSectionConfig) {
  const { sectionName, schemaType, promptKey, required } = config;

  return createStep({
    id: `module-section-${sectionName}-extract`,
    inputSchema: ModuleSectionInputSchema,
    outputSchema: ModuleSectionOutputSchema,
    execute: async ({ inputData }) => {
      const { html, version, moduleName, url } = inputData;

      console.info(`[module:section:${sectionName}] extract:start`, {
        moduleName,
        version,
        url,
        htmlLength: html.length,
      });

      try {
        // Extract using section-specific prompt
        const template = PROMPT_TEMPLATES[promptKey];
        const extractResult = await extractWithLlmTool.execute!(
          {
            html,
            schemaType,
            promptTemplate: template.user,
            promptContext: {
              version,
              url,
              module_name: moduleName,
            },
            systemPrompt: template.system,
          },
          {} as any
        ) as any;

        console.info(`[module:section:${sectionName}] extract:done`, { moduleName });

        // Validate against partial schema
        console.info(`[module:section:${sectionName}] validate:start`, { moduleName });
        const validateResult = await validateSchemaTool.execute!(
          {
            data: extractResult.data,
            schemaType,
          },
          {} as any
        ) as any;

        if (!validateResult.valid) {
          const errorMsg = `Validation failed: ${JSON.stringify(validateResult.errors)}`;
          console.warn(`[module:section:${sectionName}] validate:failed`, {
            moduleName,
            errors: validateResult.errors,
          });

          // Update state to mark section as failed
          await updateStateTool.execute!(
            {
              phase: 'modules',
              action: 'markSectionFailed',
              itemKey: moduleName,
              sectionName,
              error: errorMsg,
            },
            {} as any
          );

          return {
            sectionName,
            data: null,
            success: false,
            error: errorMsg,
          } as any;
        }

        console.info(`[module:section:${sectionName}] validate:done`, { moduleName });

        // Update state to mark section as completed
        await updateStateTool.execute!(
          {
            phase: 'modules',
            action: 'markSectionCompleted',
            itemKey: moduleName,
            sectionName,
          },
          {} as any
        );

        console.info(`[module:section:${sectionName}] state:updated`, { moduleName });

        return {
          sectionName,
          data: extractResult.data,
          success: true,
        } as any;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`[module:section:${sectionName}] extract:error`, {
          moduleName,
          error: errorMsg,
        });

        // Update state to mark section as failed
        await updateStateTool.execute!(
          {
            phase: 'modules',
            action: 'markSectionFailed',
            itemKey: moduleName,
            sectionName,
            error: errorMsg,
          },
          {} as any
        );

        return {
          sectionName,
          data: null,
          success: false,
          error: errorMsg,
        } as any;
      }
    },
  }) as any;
}

/**
 * @description Section configurations for all module sections.
 * Used by the factory to create extraction steps.
 */
export const MODULE_SECTION_CONFIGS: ModuleSectionConfig[] = [
  {
    sectionName: 'overview',
    schemaType: 'ModuleOverviewSectionSchema',
    promptKey: 'module_overview',
    required: true,
    headingKeys: ['_preamble', 'overview', 'description'],
  },
  {
    sectionName: 'parameters',
    schemaType: 'ModuleParametersSectionSchema',
    promptKey: 'module_parameters',
    required: true,
    headingKeys: ['exported_parameters', 'parameters'],
  },
  {
    sectionName: 'functions',
    schemaType: 'ModuleFunctionsSectionSchema',
    promptKey: 'module_functions',
    required: true,
    headingKeys: ['exported_functions', 'functions'],
  },
  {
    sectionName: 'mi',
    schemaType: 'ModuleMISectionSchema',
    promptKey: 'module_mi',
    required: false,
    headingKeys: ['exported_mi_functions', 'mi_functions', 'mi_commands'],
  },
  {
    sectionName: 'statistics',
    schemaType: 'ModuleStatisticsSectionSchema',
    promptKey: 'module_statistics',
    required: false,
    headingKeys: ['exported_statistics', 'statistics'],
  },
  {
    sectionName: 'events',
    schemaType: 'ModuleEventsSectionSchema',
    promptKey: 'module_events',
    required: false,
    headingKeys: ['exported_events', 'events'],
  },
  {
    sectionName: 'pvars',
    schemaType: 'ModulePVarsSectionSchema',
    promptKey: 'module_pvars',
    required: false,
    headingKeys: ['exported_pseudovariables', 'exported_pseudo_variables', 'pseudo_variables', 'pvars'],
  },
  {
    sectionName: 'examples',
    schemaType: 'ModuleExamplesSectionSchema',
    promptKey: 'module_examples',
    required: false,
    headingKeys: ['configuration_examples', 'examples', 'example'],
  },
];

/**
 * @description Minimum HTML size (bytes) for a section fragment to be considered useful.
 * Fragments smaller than this are almost certainly just a bare heading tag with no content,
 * which indicates the splitByHeadings fallback is needed.
 */
const MIN_USEFUL_SECTION_HTML_LENGTH = 500;

/**
 * @description Finds the best matching HTML section for a given section config.
 * Tries each heading key in order, returning the first match that contains
 * substantive content (>= MIN_USEFUL_SECTION_HTML_LENGTH bytes).
 * Falls back to full HTML if no match is found or all matches are trivially small.
 * @param {Map<string, string>} headingMap - Map from splitByHeadings().
 * @param {ModuleSectionConfig} config - Section configuration with heading keys.
 * @param {string} fullHtml - Complete HTML to fall back to.
 * @returns {{ html: string; matched: string | null }} The HTML fragment and matched key.
 */
export function findSectionHtml(
  headingMap: Map<string, string>,
  config: ModuleSectionConfig,
  fullHtml: string
): { html: string; matched: string | null } {
  for (const key of config.headingKeys) {
    const html = headingMap.get(key);
    if (html && html.length >= MIN_USEFUL_SECTION_HTML_LENGTH) {
      return { html, matched: key };
    }
  }
  return { html: fullHtml, matched: null };
}

/**
 * @description Creates all module section extraction steps.
 * @returns {Map<string, ReturnType<typeof createStep>>} Map of section name to step.
 */
export function createAllModuleSectionSteps(): Map<string, ReturnType<typeof createStep>> {
  const steps = new Map<string, ReturnType<typeof createStep>>();

  for (const config of MODULE_SECTION_CONFIGS) {
    steps.set(config.sectionName, createModuleSectionExtractStep(config));
  }

  return steps;
}

/**
 * @description Returns the list of section names.
 * @returns {string[]} Array of section names.
 */
export function getModuleSectionNames(): string[] {
  return MODULE_SECTION_CONFIGS.map((config) => config.sectionName);
}

/**
 * @description Returns the list of required section names.
 * @returns {string[]} Array of required section names.
 */
export function getRequiredSectionNames(): string[] {
  return MODULE_SECTION_CONFIGS
    .filter((config) => config.required)
    .map((config) => config.sectionName);
}
