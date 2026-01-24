import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import * as cheerio from 'cheerio';

export const parseModuleListTool = createTool({
  id: 'parse-module-list',
  description: 'Parses the module index page to extract module names',
  inputSchema: z.object({
    html: z.string(),
  }),
  outputSchema: z.object({
    modules: z.array(z.string()),
  }),
  execute: async (context) => {
    const $ = cheerio.load(context.html);
    const modules: string[] = [];

    // This logic needs to be robust based on actual page structure
    // Typically looking for links in a specific table or list
    $('a').each((_, element) => {
      const href = $(element).attr('href');
      if (href && href.includes('modules/')) {
        // Extract module name from URL or text
        // Example: docs/modules/3.6.x/dialog.html -> dialog
        const match = href.match(/\/([^/]+)\.html$/);
        if (match) {
          modules.push(match[1]);
        }
      }
    });

    // De-duplicate
    const uniqueModules = [...new Set(modules)];
    return { modules: uniqueModules };
  },
});
