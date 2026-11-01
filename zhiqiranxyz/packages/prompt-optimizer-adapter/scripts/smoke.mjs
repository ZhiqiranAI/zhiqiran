import assert from 'node:assert/strict';
import { loadCore, engineBuild } from '../src/core.server.mjs';
const core = loadCore();
assert.equal(typeof core.PromptService, 'function');
assert.equal(typeof core.createPromptService, 'function');
assert.deepEqual(core.TemplateProcessor.processTemplate({ id: 'probe', content: 'fixed system' }, { originalPrompt: 'hello' }),
  [{ role: 'system', content: 'fixed system' }, { role: 'user', content: 'hello' }]);
const storage = new core.MemoryStorageProvider();
await storage.setItem('probe', 'one');
assert.equal(await storage.getItem('probe'), 'one');
assert.ok(Object.keys(core.ALL_TEMPLATES).length);
console.log(JSON.stringify({ result: 'PASS_FROZEN_SERVER_CORE_LOAD', buildId: engineBuild.buildId,
  node: process.versions.node, exports: Object.keys(core), modelCalls: 0, realCloudCalls: 0 }));
