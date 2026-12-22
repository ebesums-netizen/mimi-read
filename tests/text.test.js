import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, pageStarts } from '../public/js/text.js';

test('UTF-8 と Shift_JIS を読める', () => {
  assert.equal(decode(new TextEncoder().encode('本')), '本');
  assert.equal(decode(new Uint8Array([0x96, 0x7b])), '本');
});
test('ページ分けは文の途中で切らない', () => {
  const list = [400, 100, 200, 700, 10].map(n => ({ text: 'あ'.repeat(n) }));
  assert.deepEqual(pageStarts(list), [0, 2, 3, 4]);
});
