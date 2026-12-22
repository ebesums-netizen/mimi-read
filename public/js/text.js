// TXT の文字コード判別とページ分け
export function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return new TextDecoder('shift_jis').decode(buffer); }
}
// 文の一覧から、各ページの最初の文番号を返す
export function pageStarts(list, max = 600) {
  const starts = [0];
  let size = 0;
  list.forEach((s, i) => {
    if (size && size + s.text.length > max) { starts.push(i); size = 0; }
    size += s.text.length;
  });
  return starts;
}
