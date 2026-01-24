import { APP_CONFIG } from '../../../src/config/app.config.js';
import { FetcherService } from '../../../src/services/fetcher.service.js';

let originalFetch: typeof fetch | undefined;

/**
 * @description Installs a mock fetch implementation for tests.
 * @returns {void} Sets global.fetch to a stable mock.
 */
function mockGlobalFetch(): void {
  originalFetch = global.fetch;
  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: 'OK',
    text: async () => 'ok',
  });

  global.fetch = fetchMock as unknown as typeof fetch;
}

/**
 * @description Restores the original fetch implementation after tests.
 * @returns {void} Restores global.fetch when available.
 */
function restoreGlobalFetch(): void {
  if (originalFetch) {
    global.fetch = originalFetch;
  }
}

/**
 * @description Verifies rate limiting delays consecutive requests.
 * @returns {Promise<void>} Resolves when assertions finish.
 */
async function shouldRespectRateLimitDelay(): Promise<void> {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));

  const fetcher = new FetcherService();

  await fetcher.fetchText('https://example.com/one');

  const secondPromise = fetcher.fetchText('https://example.com/two');
  let didResolve = false;
  secondPromise.then(() => {
    didResolve = true;
  });

  await Promise.resolve();
  expect(didResolve).toBe(false);

  await jest.advanceTimersByTimeAsync(APP_CONFIG.rateLimitDelay);
  await secondPromise;

  const fetchMock = global.fetch as unknown as jest.Mock;
  expect(fetchMock).toHaveBeenCalledTimes(2);

  jest.useRealTimers();
}

/**
 * @description Registers the FetcherService test suite.
 * @returns {void} Hooks are registered for Jest.
 */
function registerFetcherServiceSuite(): void {
  beforeAll(mockGlobalFetch);
  afterAll(restoreGlobalFetch);

  it('should respect the configured rate limit delay', shouldRespectRateLimitDelay);
}

describe('FetcherService', registerFetcherServiceSuite);
