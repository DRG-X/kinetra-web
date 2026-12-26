import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { prepareDraft } from '../assets/draft.mjs';

test('prepares synthetic feedback locally', () => {
  assert.equal(prepareDraft('Feedback', '  Synthetic simulation fixture  '),
    'Feedback request for KBeacon\n\nSynthetic simulation fixture');
  assert.equal(prepareDraft('Early access', 'Synthetic lab run'),
    'Early access request for KBeacon\n\nSynthetic lab run');
});

test('rejects empty, unknown and oversize draft inputs', () => {
  assert.equal(prepareDraft('Feedback', '  '), null);
  assert.equal(prepareDraft('Other', 'Synthetic'), null);
  assert.equal(prepareDraft('Contact', 'x'.repeat(2001)), null);
});
