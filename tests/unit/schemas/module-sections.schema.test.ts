import {
  ModuleOverviewSectionSchema,
  ModuleParametersSectionSchema,
  ModuleFunctionsSectionSchema,
  ModuleMISectionSchema,
  ModuleStatisticsSectionSchema,
  ModuleEventsSectionSchema,
  ModulePVarsSectionSchema,
  ModuleExamplesSectionSchema,
  MODULE_SECTIONS,
  DependencySchema,
  ModuleParameterSchema,
  ModuleFunctionSchema,
  CodeExampleSchema,
} from '../../../src/schemas/module-sections.schema';

describe('Module Section Schemas', () => {
  describe('ModuleOverviewSectionSchema', () => {
    it('should validate a correct overview section', () => {
      const validOverview = {
        module_name: 'dialog',
        overview: 'The dialog module provides dialog-aware features.',
        how_it_works: 'It tracks SIP dialogs using Call-ID and tags.',
        dependencies_required: [
          { name: 'tm', type: 'module', optional: false },
        ],
        dependencies_optional: ['rr'],
      };

      const result = ModuleOverviewSectionSchema.safeParse(validOverview);
      expect(result.success).toBe(true);
    });

    it('should validate with minimal required fields', () => {
      const minimal = {
        module_name: 'acc',
        overview: 'Accounting module.',
      };

      const result = ModuleOverviewSectionSchema.safeParse(minimal);
      expect(result.success).toBe(true);
    });

    it('should fail without module_name', () => {
      const invalid = {
        overview: 'Missing module_name',
      };

      const result = ModuleOverviewSectionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should fail without overview', () => {
      const invalid = {
        module_name: 'dialog',
      };

      const result = ModuleOverviewSectionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('ModuleParametersSectionSchema', () => {
    it('should validate a correct parameters section', () => {
      const validParams = {
        exported_parameters: [
          {
            name: 'db_url',
            type: 'string',
            default_value: 'mysql://localhost/opensips',
            description: 'Database connection URL',
            example_code: 'modparam("dialog", "db_url", "mysql://localhost/opensips")',
          },
          {
            name: 'timeout',
            type: 'integer',
            default_value: '60',
            description: 'Dialog timeout in seconds',
            valid_range_min: 1,
            valid_range_max: 86400,
          },
        ],
      };

      const result = ModuleParametersSectionSchema.safeParse(validParams);
      expect(result.success).toBe(true);
    });

    it('should validate with empty parameters array', () => {
      const empty = {
        exported_parameters: [],
      };

      const result = ModuleParametersSectionSchema.safeParse(empty);
      expect(result.success).toBe(true);
    });

    it('should fail without exported_parameters', () => {
      const invalid = {};

      const result = ModuleParametersSectionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('ModuleFunctionsSectionSchema', () => {
    it('should validate a correct functions section', () => {
      const validFunctions = {
        exported_functions: [
          {
            name: 'create_dialog',
            signature: 'create_dialog([flags])',
            parameters: [
              {
                name: 'flags',
                type: 'string',
                required: false,
                description: 'Optional dialog flags',
              },
            ],
            return_type: 'integer',
            return_values: [
              { value: '1', condition: 'success' },
              { value: '-1', condition: 'failure' },
            ],
            description: 'Creates a new dialog.',
            usage_context: ['REQUEST_ROUTE', 'FAILURE_ROUTE'],
            examples: [
              {
                language: 'opensips',
                code: 'create_dialog();',
                description: 'Basic dialog creation',
              },
            ],
          },
        ],
      };

      const result = ModuleFunctionsSectionSchema.safeParse(validFunctions);
      expect(result.success).toBe(true);
    });

    it('should validate with empty functions array', () => {
      const empty = {
        exported_functions: [],
      };

      const result = ModuleFunctionsSectionSchema.safeParse(empty);
      expect(result.success).toBe(true);
    });
  });

  describe('ModuleMISectionSchema', () => {
    it('should validate a correct MI section', () => {
      const validMI = {
        exported_mi_functions: [
          {
            name: 'dlg_list',
            parameters: [],
            return_value: {
              type: 'array',
              description: 'List of active dialogs',
            },
            description: 'Lists all active dialogs.',
            examples: [
              {
                language: 'bash',
                code: 'opensips-cli -x mi dlg_list',
                description: 'List all dialogs',
              },
            ],
          },
        ],
      };

      const result = ModuleMISectionSchema.safeParse(validMI);
      expect(result.success).toBe(true);
    });

    it('should validate with empty array (required but can be empty)', () => {
      // MI section now requires an array for Anthropic API compatibility
      // Empty array is valid when module has no MI commands
      const empty = { exported_mi_functions: [] };

      const result = ModuleMISectionSchema.safeParse(empty);
      expect(result.success).toBe(true);
    });

    it('should fail without exported_mi_functions', () => {
      const invalid = {};

      const result = ModuleMISectionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should validate with empty array', () => {
      const emptyArray = {
        exported_mi_functions: [],
      };

      const result = ModuleMISectionSchema.safeParse(emptyArray);
      expect(result.success).toBe(true);
    });
  });

  describe('ModuleStatisticsSectionSchema', () => {
    it('should validate a correct statistics section', () => {
      const validStats = {
        exported_statistics: [
          {
            name: 'active_dialogs',
            type: 'gauge',
            description: 'Number of active dialogs',
            access_methods: ['fifo', 'mi'],
            reset_method: 'reset_all_statistics',
          },
        ],
      };

      const result = ModuleStatisticsSectionSchema.safeParse(validStats);
      expect(result.success).toBe(true);
    });

    it('should validate with string type (flexible)', () => {
      const flexibleType = {
        exported_statistics: [
          {
            name: 'custom_stat',
            type: 'custom_type',
            description: 'A custom statistic',
          },
        ],
      };

      const result = ModuleStatisticsSectionSchema.safeParse(flexibleType);
      expect(result.success).toBe(true);
    });
  });

  describe('ModuleEventsSectionSchema', () => {
    it('should validate a correct events section', () => {
      const validEvents = {
        exported_events: [
          {
            name: 'E_DLG_STATE_CHANGED',
            description: 'Triggered when dialog state changes',
            parameters: [
              {
                name: 'callid',
                type: 'string',
                description: 'Dialog Call-ID',
              },
            ],
            subscribe_method: 'event_subscribe',
          },
        ],
      };

      const result = ModuleEventsSectionSchema.safeParse(validEvents);
      expect(result.success).toBe(true);
    });
  });

  describe('ModulePVarsSectionSchema', () => {
    it('should validate a correct pvars section', () => {
      const validPVars = {
        exported_pseudo_variables: [
          {
            name: '$DLG_status',
            type: 'integer',
            readable: true,
            writable: false,
            scope: 'dialog',
            description: 'Current dialog status',
            possible_values: ['1', '2', '3', '4', '5'],
          },
        ],
      };

      const result = ModulePVarsSectionSchema.safeParse(validPVars);
      expect(result.success).toBe(true);
    });
  });

  describe('ModuleExamplesSectionSchema', () => {
    it('should validate a correct examples section', () => {
      const validExamples = {
        configuration_examples: [
          {
            title: 'Basic Dialog Setup',
            description: 'Minimal configuration to enable dialog tracking',
            code: 'loadmodule "dialog.so"\nmodparam("dialog", "db_mode", 1)',
            explanation: 'This loads the dialog module with database persistence.',
          },
        ],
      };

      const result = ModuleExamplesSectionSchema.safeParse(validExamples);
      expect(result.success).toBe(true);
    });
  });

  describe('Nested Schemas', () => {
    describe('DependencySchema', () => {
      it('should validate module dependency', () => {
        const dep = { name: 'tm', type: 'module', optional: false };
        const result = DependencySchema.safeParse(dep);
        expect(result.success).toBe(true);
      });

      it('should validate library dependency', () => {
        const dep = { name: 'libcurl', type: 'library', reason: 'HTTP support', optional: true };
        const result = DependencySchema.safeParse(dep);
        expect(result.success).toBe(true);
      });

      it('should fail on invalid type', () => {
        const dep = { name: 'something', type: 'invalid', optional: false };
        const result = DependencySchema.safeParse(dep);
        expect(result.success).toBe(false);
      });
    });

    describe('ModuleParameterSchema', () => {
      it('should validate full parameter', () => {
        const param = {
          name: 'timeout',
          type: 'integer',
          default_value: '60',
          description: 'Timeout value',
          possible_values: ['30', '60', '120'],
          valid_range_min: 1,
          valid_range_max: 3600,
          scope: 'global',
          example_value: '120',
          example_code: 'modparam("module", "timeout", 120)',
          notes: 'Should be tuned for your network',
        };
        const result = ModuleParameterSchema.safeParse(param);
        expect(result.success).toBe(true);
      });

      it('should validate minimal parameter', () => {
        const param = {
          name: 'enabled',
          type: 'boolean',
          description: 'Enable feature',
        };
        const result = ModuleParameterSchema.safeParse(param);
        expect(result.success).toBe(true);
      });
    });

    describe('CodeExampleSchema', () => {
      it('should validate complete example', () => {
        const example = {
          language: 'opensips',
          code: 'if ($rU == "test") { ... }',
          description: 'Check request URI',
          context: 'REQUEST_ROUTE',
        };
        const result = CodeExampleSchema.safeParse(example);
        expect(result.success).toBe(true);
      });

      it('should validate minimal example', () => {
        const example = {
          language: 'bash',
          code: 'opensips -V',
          description: 'Show version',
        };
        const result = CodeExampleSchema.safeParse(example);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('MODULE_SECTIONS configuration', () => {
    it('should have 8 sections defined', () => {
      expect(MODULE_SECTIONS).toHaveLength(8);
    });

    it('should have correct section names', () => {
      const names = MODULE_SECTIONS.map((s) => s.name);
      expect(names).toContain('overview');
      expect(names).toContain('parameters');
      expect(names).toContain('functions');
      expect(names).toContain('mi');
      expect(names).toContain('statistics');
      expect(names).toContain('events');
      expect(names).toContain('pvars');
      expect(names).toContain('examples');
    });

    it('should have 3 required sections', () => {
      const required = MODULE_SECTIONS.filter((s) => s.required);
      expect(required).toHaveLength(3);
      expect(required.map((s) => s.name)).toEqual(['overview', 'parameters', 'functions']);
    });

    it('should have schema types matching section names', () => {
      MODULE_SECTIONS.forEach((section) => {
        expect(section.schemaType).toContain('Section');
        expect(section.promptKey).toContain('module_');
      });
    });
  });
});
