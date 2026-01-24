import { APP_CONFIG } from '../config/app.config.js';

export class FetcherService {
  private lastRequestTime: number = 0;
  private delay: number = APP_CONFIG.rateLimitDelay;

  /**
   * @description Enforces a polite pause between HTTP requests so we don't get rate-limited into oblivion.
   * @returns {Promise<void>} Resolves after the required delay. Patience is a virtue; servers agree.
   */
  private async rateLimit() {
    const now = Date.now();
    const timeSinceLast = now - this.lastRequestTime;
    
    if (timeSinceLast < this.delay) {
      await new Promise(resolve => setTimeout(resolve, this.delay - timeSinceLast));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * @description Fetches a URL as text with retry and exponential backoff.
   * It tries hard, but not "wake-me-at-3am" hard.
   * @param {string} url - The target URL to fetch.
   * @param {number} retries - How many retries to attempt before giving up.
   * @returns {Promise<string>} The response body as text.
   */
  async fetchText(url: string, retries = 3): Promise<string> {
    await this.rateLimit();

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'OpenSIPS-Docs-Collector/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      }

      return await response.text();
    } catch (error) {
      if (retries > 0) {
        // Exponential backoff
        const waitTime = Math.pow(2, 4 - retries) * 1000;
        await new Promise(resolve => setTimeout(resolve, waitTime));
        return this.fetchText(url, retries - 1);
      }
      throw error;
    }
  }
}
