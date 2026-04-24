import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { PROMPT_TEMPLATES, type PromptKey } from '../../config/promts.config.js';

/**
 * Module Section Workflows
 * 
 * These workflows extract individual sections from module documentation.
 * They are designed to be called by the orchestrator workflow with pre-fetched HTML.
 * 
 * Each workflow:
 * 1. Extracts using section-specific prompt
 * 2. Validates against partial schema
 * 3. Returns section data (or throws on failure)
 */

// ============================================================================
// Common Input/Output Schemas
// ============================================================================

const SectionInputSchema = z.object({
  html: z.string().describe('Pre-fetched HTML content'),
  version: z.string(),
  moduleName: z.string(),
  url: z.string(),
});

const SectionOutputSchema = z.object({
  data: z.any(),
  sectionName: z.string(),
});

// ============================================================================
// Factory for Creating Section Workflows
// ============================================================================

interface SectionWorkflowConfig {
  id: string;
  sectionName: string;
  schemaType: string;
  promptKey: PromptKey;
}

/**
 * @description Creates a workflow for extracting a single module section.
 * The workflow fetches nothing; it expects HTML to be passed in.
 * @param {SectionWorkflowConfig} config - Section workflow configuration.
 * @returns {ReturnType<typeof createWorkflow>} Configured workflow.
 */
function createSectionWorkflow(config: SectionWorkflowConfig) {
  const { id, sectionName, schemaType, promptKey } = config;

  const extractStep = createStep({
    id: `${id}-extract`,
    inputSchema: SectionInputSchema,
    outputSchema: z.object({
      data: z.any(),
      version: z.string(),
      moduleName: z.string(),
    }),
    execute: async ({ inputData }) => {
      const { html, version, moduleName, url } = inputData;

      console.info(`[module:${sectionName}] extract:start`, {
        moduleName,
        version,
        htmlLength: html.length,
      });

      const template = PROMPT_TEMPLATES[promptKey];
      const result = await extractWithLlmTool.execute!(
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

      console.info(`[module:${sectionName}] extract:done`, { moduleName });

      return {
        data: result.data,
        version,
        moduleName,
      } as any;
    },
  }) as any;

  const validateStep = createStep({
    id: `${id}-validate`,
    inputSchema: z.object({
      data: z.any(),
      version: z.string(),
      moduleName: z.string(),
    }),
    outputSchema: SectionOutputSchema,
    execute: async ({ inputData }) => {
      const { data, moduleName } = inputData;

      console.info(`[module:${sectionName}] validate:start`, { moduleName });

      const result = await validateSchemaTool.execute!(
        {
          data,
          schemaType,
        },
        {} as any
      ) as any;

      if (!result.valid) {
        console.error(`[module:${sectionName}] validate:failed`, {
          moduleName,
          errors: result.errors,
        });
        throw new Error(
          `Validation failed for ${sectionName} section of ${moduleName}: ${JSON.stringify(result.errors)}`
        );
      }

      console.info(`[module:${sectionName}] validate:done`, { moduleName });

      return {
        data,
        sectionName,
      } as any;
    },
  }) as any;

  const workflow = createWorkflow({
    id,
    description: `Extracts ${sectionName} section from module documentation`,
    inputSchema: SectionInputSchema,
    outputSchema: SectionOutputSchema,
  }) as any;

  workflow.then(extractStep).then(validateStep).commit();

  return workflow;
}

// ============================================================================
// Section Workflows
// ============================================================================

/**
 * @description Extracts overview section: module_name, overview, how_it_works, dependencies
 */
export const moduleOverviewWorkflow = createSectionWorkflow({
  id: 'module-section-overview',
  sectionName: 'overview',
  schemaType: 'ModuleOverviewSectionSchema',
  promptKey: 'module_overview',
});

/**
 * @description Extracts parameters section: exported_parameters array
 */
export const moduleParametersWorkflow = createSectionWorkflow({
  id: 'module-section-parameters',
  sectionName: 'parameters',
  schemaType: 'ModuleParametersSectionSchema',
  promptKey: 'module_parameters',
});

/**
 * @description Extracts functions section: exported_functions array
 */
export const moduleFunctionsWorkflow = createSectionWorkflow({
  id: 'module-section-functions',
  sectionName: 'functions',
  schemaType: 'ModuleFunctionsSectionSchema',
  promptKey: 'module_functions',
});

/**
 * @description Extracts MI commands section: exported_mi_functions array
 */
export const moduleMIWorkflow = createSectionWorkflow({
  id: 'module-section-mi',
  sectionName: 'mi',
  schemaType: 'ModuleMISectionSchema',
  promptKey: 'module_mi',
});

/**
 * @description Extracts statistics section: exported_statistics array
 */
export const moduleStatisticsWorkflow = createSectionWorkflow({
  id: 'module-section-statistics',
  sectionName: 'statistics',
  schemaType: 'ModuleStatisticsSectionSchema',
  promptKey: 'module_statistics',
});

/**
 * @description Extracts events section: exported_events array
 */
export const moduleEventsWorkflow = createSectionWorkflow({
  id: 'module-section-events',
  sectionName: 'events',
  schemaType: 'ModuleEventsSectionSchema',
  promptKey: 'module_events',
});

/**
 * @description Extracts pseudo-variables section: exported_pseudo_variables array
 */
export const modulePVarsWorkflow = createSectionWorkflow({
  id: 'module-section-pvars',
  sectionName: 'pvars',
  schemaType: 'ModulePVarsSectionSchema',
  promptKey: 'module_pvars',
});

/**
 * @description Extracts configuration examples section: configuration_examples array
 */
export const moduleExamplesWorkflow = createSectionWorkflow({
  id: 'module-section-examples',
  sectionName: 'examples',
  schemaType: 'ModuleExamplesSectionSchema',
  promptKey: 'module_examples',
});

// ============================================================================
// Workflow Map for Orchestrator
// ============================================================================

/**
 * @description Map of section name to workflow for easy lookup.
 */
export const moduleSectionWorkflows = {
  overview: moduleOverviewWorkflow,
  parameters: moduleParametersWorkflow,
  functions: moduleFunctionsWorkflow,
  mi: moduleMIWorkflow,
  statistics: moduleStatisticsWorkflow,
  events: moduleEventsWorkflow,
  pvars: modulePVarsWorkflow,
  examples: moduleExamplesWorkflow,
} as const;

export type ModuleSectionName = keyof typeof moduleSectionWorkflows;
