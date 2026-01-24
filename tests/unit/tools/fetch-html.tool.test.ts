import { fetchHtmlTool } from '../../../src/tools/fetch-html.tool';
import { fetcherService } from '../../../src/services/index';

jest.mock('../../../src/services/index');

describe('fetchHtmlTool', () => {
  it('should fetch HTML from a URL', async () => {
    (fetcherService.fetchText as jest.Mock).mockResolvedValue('<html></html>');
    
    const result = await fetchHtmlTool.execute!({ url: 'https://example.com' }, {} as any);
    
    expect(fetcherService.fetchText).toHaveBeenCalledWith('https://example.com');
    expect(result).toEqual({ html: '<html></html>' });
  });
});
