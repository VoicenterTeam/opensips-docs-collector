// Note: dotenv should be configured in the entry point (index.ts) before importing this module
import { StateService } from './state.service.js';
import { FileService } from './file.service.js';
import { FetcherService } from './fetcher.service.js';
import { ConverterService } from './converter.service.js';
import { LLMProvider, type LLMProviderType } from './llm.service.js';

// Singleton instances
export const stateService = new StateService();
export const fileService = new FileService();
export const fetcherService = new FetcherService();
export const converterService = new ConverterService();

// Initialize LLM provider with explicit type from environment
// Default to anthropic since google's API has been unreliable
const providerType = (process.env.LLM_PROVIDER as LLMProviderType) || 'anthropic';
export const llmProvider = new LLMProvider(providerType);
