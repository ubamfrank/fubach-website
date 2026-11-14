import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogHasImage } from '../src/lib/catalog-image.js';

const items = [
  { id: '1000000000000000001', item_id: '1000000000000000001', image: '/api/zoho/items/1000000000000000001/image' },
  { id: '1000000000000000002', item_id: '1000000000000000002', image: null },
];

test('image allow-list: only listed items that have a picture reach Zoho', () => {
  assert.equal(catalogHasImage(items, '1000000000000000001'), true);
  assert.equal(catalogHasImage(items, '1000000000000000002'), false); // listed, no picture
  assert.equal(catalogHasImage(items, '123456'), false); // guessed id
});

test('image allow-list: rejects non-digit ids and bad catalog input', () => {
  assert.equal(catalogHasImage(items, '../../x'), false);
  assert.equal(catalogHasImage(items, ''), false);
  assert.equal(catalogHasImage(items, 1001), false);
  assert.equal(catalogHasImage(null, '1000000000000000001'), false);
  assert.equal(catalogHasImage([{ item_id: 5, image: 'x' }], '5'), true); // numeric ids from Zoho
});
