import { z } from 'zod';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { PROMPT_TEMPLATES, renderPrompt } from '../../config/promts.config.js';
import { StateService } from '../../services/state.service.js';
import type { ModuleFunction } from '../../schemas/module-sections.schema.js';

/**
 * @description Default batch size for function extraction.
 * 5 functions per batch balances LLM quality with processing speed.
 */
const DEFAULT_BATCH_SIZE = 5;

/**
 * @description Result type for batched functions extraction.
 */
export interface BatchedFunctionsResult {
  sectionName: string;
  data: { exported_functions: ModuleFunction[] };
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
 * @description Discovers function names from module documentation.
 * This is the lightweight first phase that only extracts names, not details.
 * Like a recon mission before the full extraction assault.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module being processed.
 * @returns {Promise<string[]>} Array of discovered function names.
 */
export async function discoverFunctionNames(
  html: string,
  moduleName: string
): Promise<string[]> {
  console.info('[batched:functions:discovery] start', { moduleName });

  const template = PROMPT_TEMPLATES.module_functions_discovery;
  
  const result = await extractWithLlmTool.execute!(
    {
      html,
      schemaType: 'FunctionNamesDiscoverySchema',
      promptTemplate: template.user,
      promptContext: {
        module_name: moduleName,
      },
      systemPrompt: template.system,
    },
    {} as any
  ) as { data: { function_names: string[] } };

  const names = result.data?.function_names ?? [];
  
  console.info('[batched:functions:discovery] done', {
    moduleName,
    functionCount: names.length,
    functions: names.slice(0, 10).join(', ') + (names.length > 10 ? '...' : ''),
  });

  return names;
}

/**
 * @description Creates batches of items with specified size.
 * Slices the array into manageable chunks for the LLM.
 * @param {string[]} items - Array of item names to batch.
 * @param {number} batchSize - Number of items per batch.
 * @returns {string[][]} Array of batches, each containing up to batchSize items.
 */
export function createFunctionBatches(items: string[], batchSize: number = DEFAULT_BATCH_SIZE): string[][] {
  const batches: string[][] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }
  return batches;
}

/**
 * @description Extracts a batch of functions from module documentation.
 * Focuses the LLM on just the specified functions for better quality.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module.
 * @param {string} version - OpenSIPS version.
 * @param {string} url - Documentation URL.
 * @param {string[]} functionNames - Names of functions to extract in this batch.
 * @returns {Promise<ModuleFunction[]>} Extracted function objects.
 */
export async function extractFunctionBatch(
  html: string,
  moduleName: string,
  version: string,
  url: string,
  functionNames: string[]
): Promise<ModuleFunction[]> {
  console.info('[batched:functions:batch] extract:start', {
    moduleName,
    batchSize: functionNames.length,
    functions: functionNames.join(', '),
  });

  const template = PROMPT_TEMPLATES.module_functions_batch;

  const result = await extractWithLlmTool.execute!(
    {
      html,
      schemaType: 'ModuleFunctionsBatchSchema',
      promptTemplate: template.user,
      promptContext: {
        version,
        url,
        module_name: moduleName,
        function_names: functionNames.join(', '),
      },
      systemPrompt: template.system,
    },
    {} as any
  ) as { data: { exported_functions: ModuleFunction[] } };

  // Validate the batch result
  const validateResult = await validateSchemaTool.execute!(
    {
      data: result.data,
      schemaType: 'ModuleFunctionsBatchSchema',
    },
    {} as any
  ) as { valid: boolean; errors?: unknown[] };

  if (!validateResult.valid) {
    console.warn('[batched:functions:batch] validation:failed', {
      moduleName,
      functions: functionNames,
      errors: validateResult.errors,
    });
    throw new Error(`Batch validation failed: ${JSON.stringify(validateResult.errors)}`);
  }

  const functions = result.data?.exported_functions ?? [];

  console.info('[batched:functions:batch] extract:done', {
    moduleName,
    requestedCount: functionNames.length,
    extractedCount: functions.length,
  });

  return functions;
}

/**
 * @description Extracts all functions using batched extraction with caching.
 * Resumes from cached state if available, processes remaining batches.
 * The main workhorse that orchestrates the whole batched extraction dance.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} version - OpenSIPS version.
 * @param {string} moduleName - Name of the module.
 * @param {string} url - Documentation URL.
 * @param {StateService} stateService - State service instance for caching.
 * @param {number} batchSize - Number of functions per batch (default: 5).
 * @returns {Promise<BatchedFunctionsResult>} Complete extraction result with stats.
 */
export async function extractFunctionsBatched(
  html: string,
  version: string,
  moduleName: string,
  url: string,
  stateService: StateService,
  batchSize: number = DEFAULT_BATCH_SIZE
): Promise<BatchedFunctionsResult> {
  console.info('[batched:functions] start', { moduleName, version, batchSize });

  const stats = {
    totalItems: 0,
    totalBatches: 0,
    completedBatches: 0,
    failedBatches: 0,
    cachedBatches: 0,
  };

  try {
    // Step 1: Check for existing state
    const sectionState = stateService.getModuleSectionState(moduleName, 'functions');

    let functionNames: string[];

    // Step 2: Discovery phase (or use cached)
    if (sectionState?.discoveredItems && sectionState.discoveredItems.length > 0) {
      functionNames = sectionState.discoveredItems;
      console.info('[batched:functions] discovery:cached', {
        moduleName,
        functionCount: functionNames.length,
      });
    } else {
      functionNames = await discoverFunctionNames(html, moduleName);
      
      // Store discovery result in state
      await stateService.updateSectionDiscovery(
        moduleName,
        'functions',
        functionNames,
        batchSize
      );
      
      console.info('[batched:functions] discovery:stored', {
        moduleName,
        functionCount: functionNames.length,
      });
    }

    stats.totalItems = functionNames.length;

    // Handle edge case: no functions found
    if (functionNames.length === 0) {
      console.info('[batched:functions] no:functions', { moduleName });
      return {
        sectionName: 'functions',
        data: { exported_functions: [] },
        success: true,
        stats,
      };
    }

    // Step 3: Get batch progress from state
    const batchProgress = stateService.getBatchProgress(moduleName, 'functions');
    const batches = createFunctionBatches(functionNames, batchSize);
    stats.totalBatches = batches.length;

    console.info('[batched:functions] batches:planned', {
      moduleName,
      totalBatches: batches.length,
      completedBatches: batchProgress.completed,
      itemsPerBatch: batchSize,
    });

    // Step 4: Collect results from completed batches
    const completedResults = stateService.getCompletedBatchResults(moduleName, 'functions');
    const allFunctions: ModuleFunction[] = [];

    // Add cached results
    for (const cached of completedResults) {
      const cachedFuncs = (cached.data as ModuleFunction[]) ?? [];
      allFunctions.push(...cachedFuncs);
      stats.cachedBatches++;
    }

    stats.completedBatches = completedResults.length;

    console.info('[batched:functions] cache:loaded', {
      moduleName,
      cachedBatches: stats.cachedBatches,
      cachedFunctions: allFunctions.length,
    });

    // Step 5: Process remaining batches
    const refreshedState = stateService.getModuleSectionState(moduleName, 'functions');
    const batchStatuses = refreshedState?.batches ?? [];

    for (let i = 0; i < batches.length; i++) {
      const batchStatus = batchStatuses[i];
      
      // Skip completed batches
      if (batchStatus?.status === 'completed' && batchStatus.data) {
        continue;
      }

      const batchNames = batches[i];
      console.info('[batched:functions] batch:process', {
        moduleName,
        batchIndex: i,
        batchSize: batchNames.length,
        totalBatches: batches.length,
      });

      try {
        // Mark batch as in progress
        await stateService.markBatchInProgress(moduleName, 'functions', i);

        // Extract batch
        const batchResult = await extractFunctionBatch(
          html,
          moduleName,
          version,
          url,
          batchNames
        );

        // Store batch result
        await stateService.updateBatchResult(moduleName, 'functions', i, batchResult);

        allFunctions.push(...batchResult);
        stats.completedBatches++;

        console.info('[batched:functions] batch:done', {
          moduleName,
          batchIndex: i,
          extractedCount: batchResult.length,
          totalProgress: `${stats.completedBatches}/${stats.totalBatches}`,
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        
        // Mark batch as failed
        await stateService.markBatchFailed(moduleName, 'functions', i, errorMsg);
        stats.failedBatches++;

        console.error('[batched:functions] batch:failed', {
          moduleName,
          batchIndex: i,
          error: errorMsg,
        });

        // Continue with other batches instead of failing entirely
      }
    }

    // Step 6: Check for overall success
    const hasFailures = stats.failedBatches > 0;

    if (hasFailures) {
      console.warn('[batched:functions] partial:success', {
        moduleName,
        completedBatches: stats.completedBatches,
        failedBatches: stats.failedBatches,
        extractedFunctions: allFunctions.length,
      });
    } else {
      console.info('[batched:functions] complete', {
        moduleName,
        totalFunctions: allFunctions.length,
        totalBatches: stats.totalBatches,
      });
    }

    return {
      sectionName: 'functions',
      data: { exported_functions: allFunctions },
      success: !hasFailures,
      error: hasFailures ? `${stats.failedBatches} batches failed` : undefined,
      stats,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    
    console.error('[batched:functions] error', {
      moduleName,
      error: errorMsg,
    });

    return {
      sectionName: 'functions',
      data: { exported_functions: [] },
      success: false,
      error: errorMsg,
      stats,
    };
  }
}

/**
 * @description Checks if batched extraction should be used for functions.
 * Uses batched extraction if function count exceeds threshold.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module.
 * @param {number} threshold - Minimum functions to trigger batched extraction (default: 10).
 * @returns {Promise<{ useBatched: boolean; estimatedCount: number }>} Recommendation.
 */
export async function shouldUseBatchedFunctionsExtraction(
  html: string,
  moduleName: string,
  threshold: number = 10
): Promise<{ useBatched: boolean; estimatedCount: number }> {
  try {
    const names = await discoverFunctionNames(html, moduleName);
    return {
      useBatched: names.length >= threshold,
      estimatedCount: names.length,
    };
  } catch {
    // On discovery failure, default to batched extraction as safer option
    return {
      useBatched: true,
      estimatedCount: -1,
    };
  }
}
