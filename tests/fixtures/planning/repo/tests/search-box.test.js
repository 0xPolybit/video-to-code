import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SearchBox } from '../src/search/search-box.js';

test('onInput passes the text to the query', () => {
  const sent = [];
  const box = new SearchBox((text) => sent.push(text));
  box.onInput('shoe');
  assert.deepEqual(sent, ['shoe']);
});
