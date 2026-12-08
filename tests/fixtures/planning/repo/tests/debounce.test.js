import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debounce } from '../src/lib/debounce.js';

test('debounce runs once, with the last value, after calls stop', async () => {
  const sent = [];
  const run = debounce((value) => sent.push(value), 20);
  run('s');
  run('sh');
  run('shoe');
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(sent, ['shoe']);
});
