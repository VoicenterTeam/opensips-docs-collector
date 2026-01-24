import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

export class ConverterService {
  private turndown: TurndownService;

  constructor() {
    this.turndown = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      hr: '---',
    });

    // Custom rules for OpenSIPS specific HTML artifacts could be added here
    this.turndown.addRule('remove-scripts', {
      filter: ['script', 'style', 'iframe', 'head', 'footer', 'nav'],
      replacement: () => '',
    });
  }

  convert(html: string): string {
    const $ = cheerio.load(html);

    // Remove clutter before conversion
    $('script').remove();
    $('style').remove();
    $('nav').remove();
    $('footer').remove();
    $('.header').remove(); // Assuming class='header' exists, adjust as needed based on actual HTML

    // Target main content if possible
    const content = $('#content').length ? $('#content').html() : $('body').html();

    if (!content) return '';

    return this.turndown.turndown(content);
  }
}
