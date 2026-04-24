import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { fetchHtmlTool } from '../../tools/fetch-html.tool.js';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { writeJsonTool } from '../../tools/write-json.tool.js';
import { updateStateTool } from '../../tools/update-state.tool.js';
import { PROMPT_TEMPLATES } from '../../config/promts.config.js';
import { stateService } from '../../services/index.js';
import {
  MODULE_SECTION_CONFIGS,
  getModuleSectionNames,
  getRequiredSectionNames,
  findSectionHtml,
} from './module-section.factory.js';
import { converterService } from '../../services/index.js';
import { extractParametersBatched, shouldUseBatchedExtraction } from './batched-parameters.workflow.js';
import { extractFunctionsBatched, shouldUseBatchedFunctionsExtraction } from './batched-functions.workflow.js';

/**
 * @description Threshold for using batched extraction.
 * Modules with more parameters/functions than this will use batched extraction.
 */
const BATCH_EXTRACTION_THRESHOLD = 10;

/**
 * Module Extraction Orchestrator Workflow
 *
 * This workflow coordinates section-based module extraction:
 * 1. Fetches HTML once
 * 2. Initializes section tracking in state
 * 3. Extracts each section sequentially (to avoid rate limits)
 * 4. Merges all section results
 * 5. Validates the merged document
 * 6. Writes the final JSON file
 * 7. Updates state to mark module as completed
 */

// ============================================================================
// Step 1: Fetch HTML
// ============================================================================

const fetchHtmlStep = createStep({
  id: 'orchestrator-fetch',
  inputSchema: z.object({
    url: z.string(),
    version: z.string(),
    moduleName: z.string(),
  }),
  outputSchema: z.object({
    html: z.string(),
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
  }),
  execute: async ({ inputData }) => {
    const { url, version, moduleName } = inputData;

    console.info('[module:orchestrator] fetch:start', { moduleName, url });

    const result = await fetchHtmlTool.execute!({ url }, {} as any) as any;

    console.info('[module:orchestrator] fetch:done', {
      moduleName,
      htmlLength: result?.html?.length ?? 0,
    });

    return {
      html: result.html,
      version,
      moduleName,
      url,
    } as any;
  },
}) as any;

// ============================================================================
// Step 2: Initialize Section State
// ============================================================================

const initSectionsStep = createStep({
  id: 'orchestrator-init-sections',
  inputSchema: z.object({
    html: z.string(),
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
  }),
  outputSchema: z.object({
    html: z.string(),
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
  }),
  execute: async ({ inputData }) => {
    const { moduleName } = inputData;

    console.info('[module:orchestrator] init-sections:start', { moduleName });

    // Initialize section tracking in state
    await updateStateTool.execute!(
      {
        phase: 'modules',
        action: 'initModuleSections',
        itemKey: moduleName,
        sectionNames: getModuleSectionNames(),
      },
      {} as any
    );

    console.info('[module:orchestrator] init-sections:done', {
      moduleName,
      sections: getModuleSectionNames(),
    });

    return inputData as any;
  },
}) as any;

// ============================================================================
// Step 3: Extract All Sections
// ============================================================================

/**
 * @description Extracts parameters using batched extraction for large modules.
 * Falls back to single-pass extraction if batched extraction fails.
 * @param {string} html - HTML content.
 * @param {string} version - OpenSIPS version.
 * @param {string} moduleName - Module name.
 * @param {string} url - Documentation URL.
 * @returns {Promise<{ sectionName: string; data: any; success: boolean; error?: string }>} Result.
 */
async function extractParametersSectionBatched(
  html: string,
  version: string,
  moduleName: string,
  url: string
): Promise<{ sectionName: string; data: any; success: boolean; error?: string }> {
  console.info('[module:section:parameters] batched:start', { moduleName });

  try {
    const result = await extractParametersBatched(
      html,
      version,
      moduleName,
      url,
      stateService,
      5 // batch size
    );

    if (result.success) {
      console.info('[module:section:parameters] batched:done', {
        moduleName,
        parameterCount: result.data.exported_parameters.length,
        stats: result.stats,
      });

      // Mark section completed
      await updateStateTool.execute!(
        {
          phase: 'modules',
          action: 'markSectionCompleted',
          itemKey: moduleName,
          sectionName: 'parameters',
        },
        {} as any
      );

      return {
        sectionName: 'parameters',
        data: result.data,
        success: true,
      };
    } else {
      console.warn('[module:section:parameters] batched:partial', {
        moduleName,
        error: result.error,
        stats: result.stats,
      });

      // Even with failures, return what we have if any parameters were extracted
      if (result.data.exported_parameters.length > 0) {
        await updateStateTool.execute!(
          {
            phase: 'modules',
            action: 'markSectionCompleted',
            itemKey: moduleName,
            sectionName: 'parameters',
          },
          {} as any
        );

        return {
          sectionName: 'parameters',
          data: result.data,
          success: true, // Partial success is still success
        };
      }

      await updateStateTool.execute!(
        {
          phase: 'modules',
          action: 'markSectionFailed',
          itemKey: moduleName,
          sectionName: 'parameters',
          error: result.error,
        },
        {} as any
      );

      return {
        sectionName: 'parameters',
        data: null,
        success: false,
        error: result.error,
      };
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[module:section:parameters] batched:error', {
      moduleName,
      error: errorMsg,
    });

    await updateStateTool.execute!(
      {
        phase: 'modules',
        action: 'markSectionFailed',
        itemKey: moduleName,
        sectionName: 'parameters',
        error: errorMsg,
      },
      {} as any
    );

    return {
      sectionName: 'parameters',
      data: null,
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * @description Extracts functions using batched extraction for large modules.
 * Falls back to single-pass extraction if batched extraction fails.
 * @param {string} html - HTML content.
 * @param {string} version - OpenSIPS version.
 * @param {string} moduleName - Module name.
 * @param {string} url - Documentation URL.
 * @returns {Promise<{ sectionName: string; data: any; success: boolean; error?: string }>} Result.
 */
async function extractFunctionsSectionBatched(
  html: string,
  version: string,
  moduleName: string,
  url: string
): Promise<{ sectionName: string; data: any; success: boolean; error?: string }> {
  console.info('[module:section:functions] batched:start', { moduleName });

  try {
    const result = await extractFunctionsBatched(
      html,
      version,
      moduleName,
      url,
      stateService,
      5 // batch size
    );

    if (result.success) {
      console.info('[module:section:functions] batched:done', {
        moduleName,
        functionCount: result.data.exported_functions.length,
        stats: result.stats,
      });

      // Mark section completed
      await updateStateTool.execute!(
        {
          phase: 'modules',
          action: 'markSectionCompleted',
          itemKey: moduleName,
          sectionName: 'functions',
        },
        {} as any
      );

      return {
        sectionName: 'functions',
        data: result.data,
        success: true,
      };
    } else {
      console.warn('[module:section:functions] batched:partial', {
        moduleName,
        error: result.error,
        stats: result.stats,
      });

      // Even with failures, return what we have if any functions were extracted
      if (result.data.exported_functions.length > 0) {
        await updateStateTool.execute!(
          {
            phase: 'modules',
            action: 'markSectionCompleted',
            itemKey: moduleName,
            sectionName: 'functions',
          },
          {} as any
        );

        return {
          sectionName: 'functions',
          data: result.data,
          success: true, // Partial success is still success
        };
      }

      await updateStateTool.execute!(
        {
          phase: 'modules',
          action: 'markSectionFailed',
          itemKey: moduleName,
          sectionName: 'functions',
          error: result.error,
        },
        {} as any
      );

      return {
        sectionName: 'functions',
        data: null,
        success: false,
        error: result.error,
      };
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[module:section:functions] batched:error', {
      moduleName,
      error: errorMsg,
    });

    await updateStateTool.execute!(
      {
        phase: 'modules',
        action: 'markSectionFailed',
        itemKey: moduleName,
        sectionName: 'functions',
        error: errorMsg,
      },
      {} as any
    );

    return {
      sectionName: 'functions',
      data: null,
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * @description Extracts a single section, handling errors gracefully.
 * Returns null on failure instead of throwing.
 */
async function extractSection(
  sectionConfig: typeof MODULE_SECTION_CONFIGS[number],
  html: string,
  version: string,
  moduleName: string,
  url: string
): Promise<{ sectionName: string; data: any; success: boolean; error?: string }> {
  const { sectionName, schemaType, promptKey } = sectionConfig;

  // NOTE: We always re-extract sections to ensure we have fresh data for merge.
  // Section completion tracking is used for error recovery, not for skipping.
  // TODO: In the future, implement section data caching to avoid re-extraction.

  try {
    console.info(`[module:section:${sectionName}] extract:start`, { moduleName });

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

    // Validate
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

      return { sectionName, data: null, success: false, error: errorMsg };
    }

    console.info(`[module:section:${sectionName}] validate:done`, { moduleName });

    // Mark section completed
    await updateStateTool.execute!(
      {
        phase: 'modules',
        action: 'markSectionCompleted',
        itemKey: moduleName,
        sectionName,
      },
      {} as any
    );

    return { sectionName, data: extractResult.data, success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[module:section:${sectionName}] extract:error`, {
      moduleName,
      error: errorMsg,
    });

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

    return { sectionName, data: null, success: false, error: errorMsg };
  }
}

const extractAllSectionsStep = createStep({
  id: 'orchestrator-extract-sections',
  inputSchema: z.object({
    html: z.string(),
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
  }),
  outputSchema: z.object({
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
    sections: z.record(z.string(), z.any()),
    failedSections: z.array(z.string()),
  }),
  execute: async ({ inputData }) => {
    const { html, version, moduleName, url } = inputData;

    console.info('[module:orchestrator] extract-sections:start', {
      moduleName,
      sectionCount: MODULE_SECTION_CONFIGS.length,
    });

    // Split HTML into sections by <h2> headings for focused extraction
    const headingMap = converterService.splitByHeadings(html);
    console.info('[module:orchestrator] html:split', {
      moduleName,
      headingCount: headingMap.size,
      headings: [...headingMap.keys()],
      fullHtmlLength: html.length,
    });

    const sections: Record<string, any> = {};
    const failedSections: string[] = [];

    // Check if batched extraction should be used for parameters
    let useBatchedParameters = false;
    try {
      const batchCheck = await shouldUseBatchedExtraction(html, moduleName, BATCH_EXTRACTION_THRESHOLD);
      useBatchedParameters = batchCheck.useBatched;
      console.info('[module:orchestrator] batched-check:parameters', {
        moduleName,
        useBatched: useBatchedParameters,
        estimatedParameterCount: batchCheck.estimatedCount,
        threshold: BATCH_EXTRACTION_THRESHOLD,
      });
    } catch (error) {
      // On error, default to batched extraction as safer option for large modules
      useBatchedParameters = true;
      console.warn('[module:orchestrator] batched-check:parameters:failed', {
        moduleName,
        error: error instanceof Error ? error.message : String(error),
        defaultingTo: 'batched',
      });
    }

    // Check if batched extraction should be used for functions
    let useBatchedFunctions = false;
    try {
      const funcCheck = await shouldUseBatchedFunctionsExtraction(html, moduleName, BATCH_EXTRACTION_THRESHOLD);
      useBatchedFunctions = funcCheck.useBatched;
      console.info('[module:orchestrator] batched-check:functions', {
        moduleName,
        useBatched: useBatchedFunctions,
        estimatedFunctionCount: funcCheck.estimatedCount,
        threshold: BATCH_EXTRACTION_THRESHOLD,
      });
    } catch (error) {
      // On error, default to batched extraction as safer option for large modules
      useBatchedFunctions = true;
      console.warn('[module:orchestrator] batched-check:functions:failed', {
        moduleName,
        error: error instanceof Error ? error.message : String(error),
        defaultingTo: 'batched',
      });
    }

    // Extract sections sequentially to avoid rate limits
    for (const sectionConfig of MODULE_SECTION_CONFIGS) {
      // Resolve section-specific HTML (falls back to full HTML if no heading match)
      const { html: sectionHtml, matched } = findSectionHtml(headingMap, sectionConfig, html);
      if (matched) {
        console.info(`[module:orchestrator] section:matched`, {
          section: sectionConfig.sectionName,
          headingKey: matched,
          sectionHtmlLength: sectionHtml.length,
          reduction: `${Math.round((1 - sectionHtml.length / html.length) * 100)}%`,
        });
      }

      // Use batched extraction for parameters if threshold exceeded
      if (sectionConfig.sectionName === 'parameters' && useBatchedParameters) {
        const result = await extractParametersSectionBatched(sectionHtml, version, moduleName, url);

        if (result.success && result.data) {
          sections[result.sectionName] = result.data;
        } else if (!result.success) {
          failedSections.push(result.sectionName);
        }
        continue;
      }

      // Use batched extraction for functions if threshold exceeded
      if (sectionConfig.sectionName === 'functions' && useBatchedFunctions) {
        const result = await extractFunctionsSectionBatched(sectionHtml, version, moduleName, url);

        if (result.success && result.data) {
          sections[result.sectionName] = result.data;
        } else if (!result.success) {
          failedSections.push(result.sectionName);
        }
        continue;
      }

      // Standard single-pass extraction for other sections
      const result = await extractSection(sectionConfig, sectionHtml, version, moduleName, url);

      if (result.success && result.data) {
        sections[result.sectionName] = result.data;
      } else if (!result.success) {
        failedSections.push(result.sectionName);
      }
    }

    console.info('[module:orchestrator] extract-sections:done', {
      moduleName,
      successCount: Object.keys(sections).length,
      failedCount: failedSections.length,
      failedSections,
      usedBatchedParameters: useBatchedParameters,
      usedBatchedFunctions: useBatchedFunctions,
    });

    return {
      version,
      moduleName,
      url,
      sections,
      failedSections,
    } as any;
  },
}) as any;

// ============================================================================
// Step 4: Merge Sections
// ============================================================================

const mergeSectionsStep = createStep({
  id: 'orchestrator-merge',
  inputSchema: z.object({
    version: z.string(),
    moduleName: z.string(),
    url: z.string(),
    sections: z.record(z.string(), z.any()),
    failedSections: z.array(z.string()),
  }),
  outputSchema: z.object({
    data: z.any(),
    version: z.string(),
    moduleName: z.string(),
    failedSections: z.array(z.string()),
  }),
  execute: async ({ inputData }) => {
    const { version, moduleName, url, sections, failedSections } = inputData;

    console.info('[module:orchestrator] merge:start', {
      moduleName,
      availableSections: Object.keys(sections),
      failedSections,
    });

    // Check if required sections failed
    const requiredSections = getRequiredSectionNames();
    const missingRequired = requiredSections.filter(
      (s) => failedSections.includes(s) && !sections[s]
    );

    if (missingRequired.length > 0) {
      throw new Error(
        `Required sections failed for ${moduleName}: ${missingRequired.join(', ')}`
      );
    }

    // Build merged document
    const overview = sections.overview || {};
    const parameters = sections.parameters || {};
    const functions = sections.functions || {};
    const mi = sections.mi || {};
    const statistics = sections.statistics || {};
    const events = sections.events || {};
    const pvars = sections.pvars || {};
    const examples = sections.examples || {};

    // Helper to convert null to undefined (LLM may return null for empty optional fields)
    const nullToUndefined = <T>(value: T | null | undefined): T | undefined =>
      value === null ? undefined : value;

    // Helper to normalize arrays (ensure we have an array, not null/undefined)
    // This handles the fact that JSON serialization between steps converts undefined to null
    // We keep empty arrays instead of undefined to avoid JSON serialization issues
    const normalizeArray = <T>(value: T[] | null | undefined): T[] => {
      if (value === null || value === undefined) return [];
      if (!Array.isArray(value)) return [];
      return value;
    };

    // Generate document ID
    const docId = `module-${moduleName}-${version}`;

    const mergedData = {
      // Base document fields (required by BaseDocumentSchema)
      id: docId,
      document_type: 'module',
      version,
      title: `${overview.module_name || moduleName} Module`,
      url,
      content_markdown: overview.overview || '',
      category: 'Modules',
      extracted_at: new Date().toISOString(),

      // Module-specific fields from overview section
      module_name: overview.module_name || moduleName,
      overview: overview.overview || '',
      how_it_works: nullToUndefined(overview.how_it_works),
      dependencies_required: nullToUndefined(overview.dependencies_required),
      dependencies_optional: nullToUndefined(overview.dependencies_optional),

      // Required sections
      exported_parameters: parameters.exported_parameters || [],
      exported_functions: functions.exported_functions || [],

      // Optional sections - use normalizeArray to ensure we have arrays (not null/undefined)
      // This avoids JSON serialization issues where undefined becomes null between steps
      exported_mi_functions: normalizeArray(mi.exported_mi_functions),
      exported_statistics: normalizeArray(statistics.exported_statistics),
      exported_events: normalizeArray(events.exported_events),
      exported_pseudo_variables: normalizeArray(pvars.exported_pseudo_variables),
      configuration_examples: normalizeArray(examples.configuration_examples),
    };

    console.info('[module:orchestrator] merge:done', { moduleName });

    return {
      data: mergedData,
      version,
      moduleName,
      failedSections,
    } as any;
  },
}) as any;

// ============================================================================
// Step 5: Validate Merged Document
// ============================================================================

const validateMergedStep = createStep({
  id: 'orchestrator-validate',
  inputSchema: z.object({
    data: z.any(),
    version: z.string(),
    moduleName: z.string(),
    failedSections: z.array(z.string()),
  }),
  outputSchema: z.object({
    data: z.any(),
    version: z.string(),
    moduleName: z.string(),
  }),
  execute: async ({ inputData }) => {
    const { data, moduleName } = inputData;

    console.info('[module:orchestrator] validate:start', { moduleName });

    const result = await validateSchemaTool.execute!(
      {
        data,
        schemaType: 'ModuleDocumentSchema',
      },
      {} as any
    ) as any;

    if (!result.valid) {
      console.error('[module:orchestrator] validate:failed', {
        moduleName,
        errors: result.errors,
      });
      throw new Error(
        `Final validation failed for ${moduleName}: ${JSON.stringify(result.errors)}`
      );
    }

    console.info('[module:orchestrator] validate:done', { moduleName });

    return {
      data,
      version: inputData.version,
      moduleName,
    } as any;
  },
}) as any;

// ============================================================================
// Step 6: Write JSON File
// ============================================================================

const writeJsonStep = createStep({
  id: 'orchestrator-write',
  inputSchema: z.object({
    data: z.any(),
    version: z.string(),
    moduleName: z.string(),
  }),
  outputSchema: z.object({
    filePath: z.string(),
    moduleName: z.string(),
  }),
  execute: async ({ inputData }) => {
    const { data, version, moduleName } = inputData;

    console.info('[module:orchestrator] write:start', { moduleName });

    const result = await writeJsonTool.execute!(
      {
        version,
        category: 'modules',
        filename: moduleName,
        data,
        schemaType: 'ModuleDocumentSchema',
      },
      {} as any
    ) as any;

    console.info('[module:orchestrator] write:done', {
      moduleName,
      filePath: result.filePath,
    });

    return {
      filePath: result.filePath,
      moduleName,
    } as any;
  },
}) as any;

// ============================================================================
// Step 7: Update Final State
// ============================================================================

const updateFinalStateStep = createStep({
  id: 'orchestrator-update-state',
  inputSchema: z.object({
    filePath: z.string(),
    moduleName: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
  }),
  execute: async ({ inputData }) => {
    const { filePath, moduleName } = inputData;

    console.info('[module:orchestrator] state:update:start', { moduleName, filePath });

    await updateStateTool.execute!(
      {
        phase: 'modules',
        action: 'markCompleted',
        itemKey: moduleName,
        filePath,
      },
      {} as any
    );

    console.info('[module:orchestrator] state:update:done', { moduleName });

    return { success: true } as any;
  },
}) as any;

// ============================================================================
// Orchestrator Workflow
// ============================================================================

export const extractModuleOrchestratorWorkflow = createWorkflow({
  id: 'extract-module-orchestrator',
  description: 'Extracts module documentation using section-based extraction',
  inputSchema: z.object({
    version: z.string(),
    moduleName: z.string(),
    url: z.string().url(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
  }),
}) as any;

extractModuleOrchestratorWorkflow
  .then(fetchHtmlStep)
  .then(initSectionsStep)
  .then(extractAllSectionsStep)
  .then(mergeSectionsStep)
  .then(validateMergedStep)
  .then(writeJsonStep)
  .then(updateFinalStateStep)
  .commit();
