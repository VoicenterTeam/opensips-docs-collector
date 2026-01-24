import { StateService } from './state.service.js';
import { FileService } from './file.service.js';
import { FetcherService } from './fetcher.service.js';
import { ConverterService } from './converter.service.js';
import { LLMProvider } from './llm.service.js';

// Singleton instances
export const stateService = new StateService();
export const fileService = new FileService();
export const fetcherService = new FetcherService();
export const converterService = new ConverterService();
export const llmProvider = new LLMProvider();
