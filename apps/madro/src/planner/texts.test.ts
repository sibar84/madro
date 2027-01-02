import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mainReason } from './texts.ts';

test('nævner kun én grund, og den vigtigste', () => {
  assert.equal(mainReason(['saeson', 'boernevenlig', 'travl_dag', 'tilbud']), 'tilbud');
  assert.equal(mainReason(['travl_dag', 'kunne_lide']), 'travl_dag');
});

test('grunde der gælder næsten altid nævnes ikke', () => {
  assert.equal(mainReason(['saeson', 'ny_protein', 'boernevenlig', 'hensyn']), null);
  assert.equal(mainReason([]), null);
});
