import { z } from 'zod';
import { extractWithLlmTool } from '../../tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../tools/validate-schema.tool.js';
import { PROMPT_TEMPLATES, renderPrompt } from '../../config/promts.config.js';
import { StateService } from '../../services/state.service.js';
import type { ModuleParameter } from '../../schemas/module-sections.schema.js';

/**
 * @description Default batch size for parameter extraction.
 * 5 parameters per batch balances LLM quality with processing speed.
 */
const DEFAULT_BATCH_SIZE = 5;

/**
 * @description Result type for batched section extraction.
 */
export interface BatchedSectionResult {
  sectionName: string;
  data: { exported_parameters: ModuleParameter[] };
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
 * @description Discovers parameter names from module documentation.
 * This is the lightweight first phase that only extracts names, not details.
 * Like a recon mission before the full extraction assault.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module being processed.
 * @returns {Promise<string[]>} Array of discovered parameter names.
 */
export async function discoverParameterNames(
  html: string,
  moduleName: string
): Promise<string[]> {
  console.info('[batched:parameters:discovery] start', { moduleName });

  const template = PROMPT_TEMPLATES.module_parameters_discovery;
  
  const result = await extractWithLlmTool.execute!(
    {
      html,
      schemaType: 'ParameterNamesDiscoverySchema',
      promptTemplate: template.user,
      promptContext: {
        module_name: moduleName,
      },
      systemPrompt: template.system,
    },
    {} as any
  ) as { data: { parameter_names: string[] } };

  const names = result.data?.parameter_names ?? [];
  
  console.info('[batched:parameters:discovery] done', {
    moduleName,
    parameterCount: names.length,
    parameters: names.slice(0, 10).join(', ') + (names.length > 10 ? '...' : ''),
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
export function createBatches(items: string[], batchSize: number = DEFAULT_BATCH_SIZE): string[][] {
  const batches: string[][] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }
  return batches;
}

/**
 * @description Extracts a batch of parameters from module documentation.
 * Focuses the LLM on just the specified parameters for better quality.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module.
 * @param {string} version - OpenSIPS version.
 * @param {string} url - Documentation URL.
 * @param {string[]} parameterNames - Names of parameters to extract in this batch.
 * @returns {Promise<ModuleParameter[]>} Extracted parameter objects.
 */
export async function extractParameterBatch(
  html: string,
  moduleName: string,
  version: string,
  url: string,
  parameterNames: string[]
): Promise<ModuleParameter[]> {
  console.info('[batched:parameters:batch] extract:start', {
    moduleName,
    batchSize: parameterNames.length,
    parameters: parameterNames.join(', '),
  });

  const template = PROMPT_TEMPLATES.module_parameters_batch;

  const result = await extractWithLlmTool.execute!(
    {
      html,
      schemaType: 'ModuleParametersBatchSchema',
      promptTemplate: template.user,
      promptContext: {
        version,
        url,
        module_name: moduleName,
        parameter_names: parameterNames.join(', '),
      },
      systemPrompt: template.system,
    },
    {} as any
  ) as { data: { exported_parameters: ModuleParameter[] } };

  // Validate the batch result
  const validateResult = await validateSchemaTool.execute!(
    {
      data: result.data,
      schemaType: 'ModuleParametersBatchSchema',
    },
    {} as any
  ) as { valid: boolean; errors?: unknown[] };

  if (!validateResult.valid) {
    console.warn('[batched:parameters:batch] validation:failed', {
      moduleName,
      parameters: parameterNames,
      errors: validateResult.errors,
    });
    throw new Error(`Batch validation failed: ${JSON.stringify(validateResult.errors)}`);
  }

  const parameters = result.data?.exported_parameters ?? [];

  console.info('[batched:parameters:batch] extract:done', {
    moduleName,
    requestedCount: parameterNames.length,
    extractedCount: parameters.length,
  });

  return parameters;
}

/**
 * @description Extracts all parameters using batched extraction with caching.
 * Resumes from cached state if available, processes remaining batches.
 * The main workhorse that orchestrates the whole batched extraction dance.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} version - OpenSIPS version.
 * @param {string} moduleName - Name of the module.
 * @param {string} url - Documentation URL.
 * @param {StateService} stateService - State service instance for caching.
 * @param {number} batchSize - Number of parameters per batch (default: 5).
 * @returns {Promise<BatchedSectionResult>} Complete extraction result with stats.
 */
export async function extractParametersBatched(
  html: string,
  version: string,
  moduleName: string,
  url: string,
  stateService: StateService,
  batchSize: number = DEFAULT_BATCH_SIZE
): Promise<BatchedSectionResult> {
  console.info('[batched:parameters] start', { moduleName, version, batchSize });

  const stats = {
    totalItems: 0,
    totalBatches: 0,
    completedBatches: 0,
    failedBatches: 0,
    cachedBatches: 0,
  };

  try {
    // Step 1: Check for existing state
    const sectionState = stateService.getModuleSectionState(moduleName, 'parameters');

    let parameterNames: string[];

    // Step 2: Discovery phase (or use cached)
    if (sectionState?.discoveredItems && sectionState.discoveredItems.length > 0) {
      parameterNames = sectionState.discoveredItems;
      console.info('[batched:parameters] discovery:cached', {
        moduleName,
        parameterCount: parameterNames.length,
      });
    } else {
      parameterNames = await discoverParameterNames(html, moduleName);
      
      // Store discovery result in state
      await stateService.updateSectionDiscovery(
        moduleName,
        'parameters',
        parameterNames,
        batchSize
      );
      
      console.info('[batched:parameters] discovery:stored', {
        moduleName,
        parameterCount: parameterNames.length,
      });
    }

    stats.totalItems = parameterNames.length;

    // Handle edge case: no parameters found
    if (parameterNames.length === 0) {
      console.info('[batched:parameters] no:parameters', { moduleName });
      return {
        sectionName: 'parameters',
        data: { exported_parameters: [] },
        success: true,
        stats,
      };
    }

    // Step 3: Get batch progress from state
    const batchProgress = stateService.getBatchProgress(moduleName, 'parameters');
    const batches = createBatches(parameterNames, batchSize);
    stats.totalBatches = batches.length;

    console.info('[batched:parameters] batches:planned', {
      moduleName,
      totalBatches: batches.length,
      completedBatches: batchProgress.completed,
      itemsPerBatch: batchSize,
    });

    // Step 4: Collect results from completed batches
    const completedResults = stateService.getCompletedBatchResults(moduleName, 'parameters');
    const allParameters: ModuleParameter[] = [];

    // Add cached results
    for (const cached of completedResults) {
      const cachedParams = (cached.data as ModuleParameter[]) ?? [];
      allParameters.push(...cachedParams);
      stats.cachedBatches++;
    }

    stats.completedBatches = completedResults.length;

    console.info('[batched:parameters] cache:loaded', {
      moduleName,
      cachedBatches: stats.cachedBatches,
      cachedParameters: allParameters.length,
    });

    // Step 5: Process remaining batches
    const refreshedState = stateService.getModuleSectionState(moduleName, 'parameters');
    const batchStatuses = refreshedState?.batches ?? [];

    for (let i = 0; i < batches.length; i++) {
      const batchStatus = batchStatuses[i];
      
      // Skip completed batches
      if (batchStatus?.status === 'completed' && batchStatus.data) {
        continue;
      }

      const batchNames = batches[i];
      console.info('[batched:parameters] batch:process', {
        moduleName,
        batchIndex: i,
        batchSize: batchNames.length,
        totalBatches: batches.length,
      });

      try {
        // Mark batch as in progress
        await stateService.markBatchInProgress(moduleName, 'parameters', i);

        // Extract batch
        const batchResult = await extractParameterBatch(
          html,
          moduleName,
          version,
          url,
          batchNames
        );

        // Store batch result
        await stateService.updateBatchResult(moduleName, 'parameters', i, batchResult);

        allParameters.push(...batchResult);
        stats.completedBatches++;

        console.info('[batched:parameters] batch:done', {
          moduleName,
          batchIndex: i,
          extractedCount: batchResult.length,
          totalProgress: `${stats.completedBatches}/${stats.totalBatches}`,
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        
        // Mark batch as failed
        await stateService.markBatchFailed(moduleName, 'parameters', i, errorMsg);
        stats.failedBatches++;

        console.error('[batched:parameters] batch:failed', {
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
      console.warn('[batched:parameters] partial:success', {
        moduleName,
        completedBatches: stats.completedBatches,
        failedBatches: stats.failedBatches,
        extractedParameters: allParameters.length,
      });
    } else {
      console.info('[batched:parameters] complete', {
        moduleName,
        totalParameters: allParameters.length,
        totalBatches: stats.totalBatches,
      });
    }

    return {
      sectionName: 'parameters',
      data: { exported_parameters: allParameters },
      success: !hasFailures,
      error: hasFailures ? `${stats.failedBatches} batches failed` : undefined,
      stats,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    
    console.error('[batched:parameters] error', {
      moduleName,
      error: errorMsg,
    });

    return {
      sectionName: 'parameters',
      data: { exported_parameters: [] },
      success: false,
      error: errorMsg,
      stats,
    };
  }
}

/**
 * @description Checks if batched extraction should be used for a module.
 * Uses batched extraction if parameter count exceeds threshold.
 * @param {string} html - HTML content of the module documentation.
 * @param {string} moduleName - Name of the module.
 * @param {number} threshold - Minimum parameters to trigger batched extraction (default: 10).
 * @returns {Promise<{ useBatched: boolean; estimatedCount: number }>} Recommendation.
 */
export async function shouldUseBatchedExtraction(
  html: string,
  moduleName: string,
  threshold: number = 10
): Promise<{ useBatched: boolean; estimatedCount: number }> {
  try {
    const names = await discoverParameterNames(html, moduleName);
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
