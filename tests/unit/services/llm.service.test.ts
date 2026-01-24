import { z } from 'zod';
import { generateObject } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { LLMProvider } from '../../../src/services/llm.service.js';

jest.mock('ai', () => ({
  generateObject: jest.fn(),
}));

jest.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: jest.fn(),
}));

jest.mock('@ai-sdk/openai', () => ({
  createOpenAI: jest.fn(),
}));

jest.mock('@ai-sdk/anthropic', () => ({
  createAnthropic: jest.fn(),
}));

const mockedGenerateObject = generateObject as unknown as jest.Mock;
const mockedCreateGoogle = createGoogleGenerativeAI as unknown as jest.Mock;

/**
 * @description Sets up a minimal Google provider factory for tests.
 * @returns {void} Updates the createGoogleGenerativeAI mock.
 */
function setupGoogleProviderMock(): void {
  mockedCreateGoogle.mockReturnValue(() => ({ provider: 'google' }));
}

/**
 * @description Resets mocked dependencies between tests.
 * @returns {void} Clears mocks for deterministic results.
 */
function resetMocks(): void {
  mockedGenerateObject.mockReset();
  mockedCreateGoogle.mockReset();
}

/**
 * @description Ensures generate returns parsed output on success.
 * @returns {Promise<void>} Resolves after assertions pass.
 */
async function shouldReturnParsedObject(): Promise<void> {
  setupGoogleProviderMock();
  mockedGenerateObject.mockResolvedValue({ object: { name: 'ok' } });

  const provider = new LLMProvider('google');
  const schema = z.object({ name: z.string() });

  const result = await provider.generate('prompt', schema);

  expect(result).toEqual({ name: 'ok' });
  expect(mockedGenerateObject).toHaveBeenCalledTimes(1);
}

/**
 * @description Ensures generate retries once after a failure.
 * @returns {Promise<void>} Resolves after assertions pass.
 */
async function shouldRetryOnFailure(): Promise<void> {
  setupGoogleProviderMock();
  mockedGenerateObject
    .mockRejectedValueOnce(new Error('first failure'))
    .mockResolvedValueOnce({ object: { name: 'ok' } });

  const provider = new LLMProvider('google', 0.0, 1);
  const schema = z.object({ name: z.string() });

  const result = await provider.generate('prompt', schema);

  expect(result).toEqual({ name: 'ok' });
  expect(mockedGenerateObject).toHaveBeenCalledTimes(2);
}

/**
 * @description Registers the LLMProvider test suite.
 * @returns {void} Hooks are registered for Jest.
 */
function registerLlmProviderSuite(): void {
  beforeEach(resetMocks);

  it('should return parsed output', shouldReturnParsedObject);
  it('should retry once after a failure', shouldRetryOnFailure);
}

describe('LLMProvider', registerLlmProviderSuite);
