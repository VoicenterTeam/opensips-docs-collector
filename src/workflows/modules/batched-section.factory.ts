import { z, type ZodSchema } from 'zod';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { PROMPT_TEMPLATES, type PromptKey } from '../../config/promts.config.js';
import { StateService } from '../../services/state.service.js';

/**
 * @description Default batch size for extraction.
 * 5 items per batch is the sweet spot for quality vs speed.
 */
const DEFAULT_BATCH_SIZE = 5;

/**
 * @description Configuration for a batched section extractor.
 * Defines the prompts, schemas, and field names for extraction.
 */
export interface BatchedSectionConfig {
  /** Section name (e.g., 'parameters', 'functions') */
  sectionName: string;
  /** Prompt key for discovery phase */
  discoveryPromptKey: PromptKey;
  /** Schema type for discovery phase */
  discoverySchemaType: string;
  /** Field name in discovery result containing item names */
  discoveryFieldName: string;
  /** Prompt key for batch extraction */
  batchPromptKey: PromptKey;
  /** Schema type for batch extraction */
  batchSchemaType: string;
  /** Field name in batch result containing items */
  batchFieldName: string;
  /** Placeholder name in prompt for item names (e.g., 'parameter_names') */
  batchPlaceholder: string;
  /** Default batch size */
  batchSize?: number;
  /** Threshold to trigger batched extraction (default: 10) */
  batchThreshold?: number;
}

/**
 * @description Result from batched extraction.
 */
export interface BatchedExtractionResult<T> {
  sectionName: string;
  data: Record<string, T[]>;
  success: boolean;
  error?: string;
  stats: {
    totalItems: number;
    totalBatches: number;
    completedBatches: number;
    failedBatches: number;
    cachedBatches: number;
  };
}

/**
 * @description Creates a batched section extractor for a given configuration.
 * This is the factory that spawns specialized extraction machines.
 * @param {BatchedSectionConfig} config - Configuration for the extractor.
 * @returns {object} Extractor with discover, extractBatch, and extractAll methods.
 */
export function createBatchedSectionExtractor<T>(config: BatchedSectionConfig) {
  const {
    sectionName,
    discoveryPromptKey,
    discoverySchemaType,
    discoveryFieldName,
    batchPromptKey,
    batchSchemaType,
    batchFieldName,
    batchPlaceholder,
    batchSize = DEFAULT_BATCH_SIZE,
    batchThreshold = 10,
  } = config;

  /**
   * @description Discovers item names from documentation.
   * @param {string} html - HTML content.
   * @param {string} moduleName - Module name.
   * @returns {Promise<string[]>} Discovered item names.
   */
  async function discover(html: string, moduleName: string): Promise<string[]> {
    console.info(`[batched:${sectionName}:discovery] start`, { moduleName });

    const template = PROMPT_TEMPLATES[discoveryPromptKey];

    const result = await extractWithLlmTool.execute!(
      {
        html,
        schemaType: discoverySchemaType,
        promptTemplate: template.user,
        promptContext: {
          module_name: moduleName,
        },
        systemPrompt: template.system,
      },
      {} as any
    ) as { data: Record<string, string[]> };

    const names = result.data?.[discoveryFieldName] ?? [];

    console.info(`[batched:${sectionName}:discovery] done`, {
      moduleName,
      itemCount: names.length,
    });

    return names;
  }

  /**
   * @description Extracts a batch of items.
   * @param {string} html - HTML content.
   * @param {string} moduleName - Module name.
   * @param {string} version - OpenSIPS version.
   * @param {string} url - Documentation URL.
   * @param {string[]} itemNames - Names to extract in this batch.
   * @returns {Promise<T[]>} Extracted items.
   */
  async function extractBatch(
    html: string,
    moduleName: string,
    version: string,
    url: string,
    itemNames: string[]
  ): Promise<T[]> {
    console.info(`[batched:${sectionName}:batch] start`, {
      moduleName,
      batchSize: itemNames.length,
    });

    const template = PROMPT_TEMPLATES[batchPromptKey];

    const promptContext: Record<string, string> = {
      version,
      url,
      module_name: moduleName,
      [batchPlaceholder]: itemNames.join(', '),
    };

    const result = await extractWithLlmTool.execute!(
      {
        html,
        schemaType: batchSchemaType,
        promptTemplate: template.user,
        promptContext,
        systemPrompt: template.system,
      },
      {} as any
    ) as { data: Record<string, T[]> };

    // Validate
    const validateResult = await validateSchemaTool.execute!(
      {
        data: result.data,
        schemaType: batchSchemaType,
      },
      {} as any
    ) as { valid: boolean; errors?: unknown[] };

    if (!validateResult.valid) {
      throw new Error(`Batch validation failed: ${JSON.stringify(validateResult.errors)}`);
    }

    const items = result.data?.[batchFieldName] ?? [];

    console.info(`[batched:${sectionName}:batch] done`, {
      moduleName,
      extractedCount: items.length,
    });

    return items;
  }

  /**
   * @description Creates batches from item names.
   * @param {string[]} items - All item names.
   * @param {number} size - Batch size.
   * @returns {string[][]} Array of batches.
   */
  function createBatches(items: string[], size: number = batchSize): string[][] {
    const batches: string[][] = [];
    for (let i = 0; i < items.length; i += size) {
      batches.push(items.slice(i, i + size));
    }
    return batches;
  }

  /**
   * @description Extracts all items using batched extraction with caching.
   * @param {string} html - HTML content.
   * @param {string} version - OpenSIPS version.
   * @param {string} moduleName - Module name.
   * @param {string} url - Documentation URL.
   * @param {StateService} stateService - State service for caching.
   * @returns {Promise<BatchedExtractionResult<T>>} Complete result.
   */
  async function extractAll(
    html: string,
    version: string,
    moduleName: string,
    url: string,
    stateService: StateService
  ): Promise<BatchedExtractionResult<T>> {
    console.info(`[batched:${sectionName}] start`, { moduleName, version });

    const stats = {
      totalItems: 0,
      totalBatches: 0,
      completedBatches: 0,
      failedBatches: 0,
      cachedBatches: 0,
    };

    try {
      // Check existing state
      const sectionState = stateService.getModuleSectionState(moduleName, sectionName);

      let itemNames: string[];

      // Discovery phase
      if (sectionState?.discoveredItems && sectionState.discoveredItems.length > 0) {
        itemNames = sectionState.discoveredItems;
        console.info(`[batched:${sectionName}] discovery:cached`, {
          moduleName,
          itemCount: itemNames.length,
        });
      } else {
        itemNames = await discover(html, moduleName);
        await stateService.updateSectionDiscovery(moduleName, sectionName, itemNames, batchSize);
      }

      stats.totalItems = itemNames.length;

      // Empty case
      if (itemNames.length === 0) {
        return {
          sectionName,
          data: { [batchFieldName]: [] },
          success: true,
          stats,
        };
      }

      // Get batches
      const batches = createBatches(itemNames);
      stats.totalBatches = batches.length;

      // Load cached results
      const completedResults = stateService.getCompletedBatchResults(moduleName, sectionName);
      const allItems: T[] = [];

      for (const cached of completedResults) {
        const cachedItems = (cached.data as T[]) ?? [];
        allItems.push(...cachedItems);
        stats.cachedBatches++;
      }
      stats.completedBatches = completedResults.length;

      // Process remaining batches
      const refreshedState = stateService.getModuleSectionState(moduleName, sectionName);
      const batchStatuses = refreshedState?.batches ?? [];

      for (let i = 0; i < batches.length; i++) {
        const batchStatus = batchStatuses[i];

        if (batchStatus?.status === 'completed' && batchStatus.data) {
          continue;
        }

        const batchNames = batches[i];

        try {
          await stateService.markBatchInProgress(moduleName, sectionName, i);
          const batchResult = await extractBatch(html, moduleName, version, url, batchNames);
          await stateService.updateBatchResult(moduleName, sectionName, i, batchResult);

          allItems.push(...batchResult);
          stats.completedBatches++;

          console.info(`[batched:${sectionName}] batch:done`, {
            moduleName,
            batchIndex: i,
            progress: `${stats.completedBatches}/${stats.totalBatches}`,
          });
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          await stateService.markBatchFailed(moduleName, sectionName, i, errorMsg);
          stats.failedBatches++;

          console.error(`[batched:${sectionName}] batch:failed`, {
            moduleName,
            batchIndex: i,
            error: errorMsg,
          });
        }
      }

      const hasFailures = stats.failedBatches > 0;

      return {
        sectionName,
        data: { [batchFieldName]: allItems },
        success: !hasFailures,
        error: hasFailures ? `${stats.failedBatches} batches failed` : undefined,
        stats,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);

      return {
        sectionName,
        data: { [batchFieldName]: [] },
        success: false,
        error: errorMsg,
        stats,
      };
    }
  }

  /**
   * @description Checks if batched extraction should be used.
   * @param {string} html - HTML content.
   * @param {string} moduleName - Module name.
   * @returns {Promise<{ useBatched: boolean; estimatedCount: number }>} Recommendation.
   */
  async function shouldUseBatched(
    html: string,
    moduleName: string
  ): Promise<{ useBatched: boolean; estimatedCount: number }> {
    try {
      const names = await discover(html, moduleName);
      return {
        useBatched: names.length >= batchThreshold,
        estimatedCount: names.length,
      };
    } catch {
      return {
        useBatched: true,
        estimatedCount: -1,
      };
    }
  }

  return {
    discover,
    extractBatch,
    extractAll,
    createBatches,
    shouldUseBatched,
    config,
  };
}

// ============================================================================
// Pre-configured Extractors
// ============================================================================

/**
 * @description Pre-configured batched extractor for module parameters.
 */
export const batchedParametersExtractor = createBatchedSectionExtractor({
  sectionName: 'parameters',
  discoveryPromptKey: 'module_parameters_discovery',
  discoverySchemaType: 'ParameterNamesDiscoverySchema',
  discoveryFieldName: 'parameter_names',
  batchPromptKey: 'module_parameters_batch',
  batchSchemaType: 'ModuleParametersBatchSchema',
  batchFieldName: 'exported_parameters',
  batchPlaceholder: 'parameter_names',
  batchSize: 5,
  batchThreshold: 10,
});

/**
 * @description Pre-configured batched extractor for module functions.
 * Can be used for modules with many exported functions.
 */
export const batchedFunctionsExtractor = createBatchedSectionExtractor({
  sectionName: 'functions',
  discoveryPromptKey: 'module_functions_discovery',
  discoverySchemaType: 'FunctionNamesDiscoverySchema',
  discoveryFieldName: 'function_names',
  batchPromptKey: 'module_functions_batch',
  batchSchemaType: 'ModuleFunctionsBatchSchema',
  batchFieldName: 'exported_functions',
  batchPlaceholder: 'function_names',
  batchSize: 5,
  batchThreshold: 10,
});

