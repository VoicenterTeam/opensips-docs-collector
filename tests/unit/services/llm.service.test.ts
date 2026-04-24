import { z } from 'zod';
import { generateObject, generateText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createCerebras } from '@ai-sdk/cerebras';
import { LLMProvider } from '../../../src/services/llm.service.js';

jest.mock('ai', () => ({
  generateObject: jest.fn(),
  generateText: jest.fn(),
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

jest.mock('@ai-sdk/cerebras', () => ({
  createCerebras: jest.fn(),
}));

jest.mock('zod-to-json-schema', () => ({
  zodToJsonSchema: jest.fn().mockReturnValue({ type: 'object', properties: {} }),
}));

process.env.GOOGLE_API_KEY = 'test-google-key';
process.env.CEREBRAS_API_KEY = 'test-cerebras-key';

const mockedGenerateObject = generateObject as unknown as jest.Mock;
const mockedGenerateText = generateText as unknown as jest.Mock;
const mockedCreateGoogle = createGoogleGenerativeAI as unknown as jest.Mock;
const mockedCreateCerebras = createCerebras as unknown as jest.Mock;

function setupGoogleProviderMock(): void {
  mockedCreateGoogle.mockReturnValue(() => ({ provider: 'google' }));
}

function setupCerebrasProviderMock(): void {
  mockedCreateCerebras.mockReturnValue(() => ({ provider: 'cerebras' }));
}

function resetMocks(): void {
  mockedGenerateObject.mockReset();
  mockedGenerateText.mockReset();
  mockedCreateGoogle.mockReset();
  mockedCreateCerebras.mockReset();
}

describe('LLMProvider', () => {
  beforeEach(resetMocks);

  it('should return parsed output via generateObject for Google', async () => {
    const savedCerebras = process.env.CEREBRAS_API_KEY;
    delete process.env.CEREBRAS_API_KEY;

    setupGoogleProviderMock();
    mockedGenerateObject.mockResolvedValue({ object: { name: 'ok' } });

    const provider = new LLMProvider('google');
    const schema = z.object({ name: z.string() });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'ok' });
    expect(mockedGenerateObject).toHaveBeenCalledTimes(1);
    expect(mockedGenerateText).not.toHaveBeenCalled();

    process.env.CEREBRAS_API_KEY = savedCerebras;
  });

  it('should use generateText for Cerebras and parse JSON', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    mockedGenerateText.mockResolvedValue({ text: '{"name":"cerebras-ok"}' });

    const provider = new LLMProvider('cerebras');
    const schema = z.object({ name: z.string() });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'cerebras-ok' });
    expect(mockedGenerateText).toHaveBeenCalled();
    expect(mockedGenerateObject).not.toHaveBeenCalled();
  });

  it('should strip nulls from Cerebras output before validation', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    mockedGenerateText.mockResolvedValue({
      text: '{"name":"test","optional_field":null}',
    });

    const provider = new LLMProvider('cerebras');
    const schema = z.object({
      name: z.string(),
      optional_field: z.string().optional(),
    });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'test' });
  });

  it('should patch missing required fields in Cerebras output', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    mockedGenerateText.mockResolvedValue({
      text: '{"name":"test"}',
    });

    const provider = new LLMProvider('cerebras');
    const schema = z.object({
      name: z.string(),
      return_type: z.string(),
    });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'test', return_type: '' });
  });

  it('should retry on failure then succeed', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    mockedGenerateText
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValueOnce({ text: '{"name":"recovered"}' });

    const provider = new LLMProvider('cerebras', 0.0, 2);
    const schema = z.object({ name: z.string() });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'recovered' });
    expect(mockedGenerateText).toHaveBeenCalledTimes(2);
  });

  it('should failover from Cerebras to Google on fatal error', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    const timeoutError = new Error('LLM request timed out after 60000ms');
    mockedGenerateText.mockRejectedValue(timeoutError);
    mockedGenerateObject.mockResolvedValue({ object: { name: 'google-ok' } });

    const provider = new LLMProvider('cerebras');
    const schema = z.object({ name: z.string() });
    const result = await provider.generate('prompt', schema);

    expect(result).toEqual({ name: 'google-ok' });
    expect(mockedGenerateText).toHaveBeenCalled();
    expect(mockedGenerateObject).toHaveBeenCalled();
  });

  it('should coerce datetime strings from Cerebras output', async () => {
    setupCerebrasProviderMock();
    setupGoogleProviderMock();
    mockedGenerateText.mockResolvedValue({
      text: '{"name":"test","extracted_at":"2024-06-15"}',
    });

    const provider = new LLMProvider('cerebras');
    const schema = z.object({
      name: z.string(),
      extracted_at: z.string().datetime(),
    });
    const result = await provider.generate('prompt', schema);

    expect(result.name).toBe('test');
    expect(result.extracted_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
