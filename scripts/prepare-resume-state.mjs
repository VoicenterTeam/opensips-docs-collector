import * as fs from 'fs/promises';

const statePath = 'data/state/3.6-state.json';
const content = await fs.readFile(statePath, 'utf-8');
const state = JSON.parse(content);

state.phases.discovery.status = 'completed';
state.phases.discovery.result = {
  totalModules: 1,
  totalCoreDocs: 12,
  totalGuides: 3,
  modules: ['dialog'],
};

state.phases.modules.items = {
  dialog: { status: 'completed', attempts: 1, filePath: 'data/processed/3.6/modules/dialog.json' },
};
state.phases.modules.total = 1;
state.phases.modules.completed = 1;
state.phases.modules.failed = 0;

const coreTypes = [
  'core_variable',
  'core_function',
  'core_parameter',
  'operator',
  'statement',
  'route_type',
  'flag',
  'transformation',
  'async_statement',
  'mi_command',
  'event',
  'statistic',
];

state.phases.core.items = {};
coreTypes.forEach((key) => {
  state.phases.core.items[key] = {
    status: 'completed',
    attempts: 1,
    filePath: `data/processed/3.6/core/${key}.json`,
  };
});

const guideTypes = ['installation_guide', 'configuration_guide', 'syntax_guide'];
state.phases.guides.items = {};
guideTypes.forEach((key) => {
  state.phases.guides.items[key] = {
    status: 'completed',
    attempts: 1,
    filePath: `data/processed/3.6/guides/${key}.json`,
  };
});

state.lastUpdatedAt = new Date().toISOString();

await fs.writeFile(statePath, JSON.stringify(state, null, 2));
console.log('State prepared for resume test');
