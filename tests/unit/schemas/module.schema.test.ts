import { ModuleDocumentSchema } from '../../../src/schemas/modules.schema';

describe('ModuleDocumentSchema', () => {
  it('should validate a correct module document', () => {
    const validModule = {
      id: 'module-dialog-3.6',
      document_type: 'module',
      version: '3.6',
      title: 'Dialog Module',
      url: 'https://example.com',
      content_markdown: '# Dialog',
      category: 'Modules',
      extracted_at: new Date().toISOString(),
      module_name: 'dialog',
      overview: 'Overview text',
      exported_parameters: [],
      exported_functions: [],
    };

    const result = ModuleDocumentSchema.safeParse(validModule);
    expect(result.success).toBe(true);
  });

  it('should fail on missing required fields', () => {
    const invalid = {
      module_name: 'dialog',
      // Missing extracted_at, etc.
    };
    
    const result = ModuleDocumentSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
