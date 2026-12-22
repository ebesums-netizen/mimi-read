import test from 'node:test';
import assert from 'node:assert/strict';
import { splitText } from '../public/js/splitter.js';

test('文末と段落で分ける', () => {
  assert.deepEqual(splitText('雨だ。「帰ろう。」\n\n次の段落'), [
    { text: '雨だ。', para: 0 }, { text: '「帰ろう。」', para: 0 }, { text: '次の段落', para: 1 }]);
});
test('長い文は上限以内に区切り、文字を失わない', () => {
  const s = 'あいうえお、'.repeat(60);
  const parts = splitText(s).map(x => x.text);
  assert.ok(parts.every(p => p.length <= 120));
  assert.equal(parts.join(''), s);
});
test('空の入力', () => assert.deepEqual(splitText(' \n '), []));
