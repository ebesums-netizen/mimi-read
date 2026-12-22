// 本文を段落ごと・文ごとに分ける
export function splitText(text, max = 120) {
  return text.replace(/\r\n?/g, '\n').split('\n').map(p => p.trim()).filter(Boolean)
    .flatMap((p, para) => (p.match(/[^。！？!?]+[。！？!?]*[」』）)]*|[。！？!?]+[」』）)]*/g) || [])
      .flatMap(s => cut(s.trim(), max)).filter(Boolean).map(t => ({ text: t, para })));
}
function cut(s, max) {
  const out = [];
  while (s.length > max) {
    const head = s.slice(0, max);
    let i = Math.max(head.lastIndexOf('、'), head.lastIndexOf(' ')) + 1;
    if (i < max / 3) i = max;
    out.push(s.slice(0, i).trim());
    s = s.slice(i).trim();
  }
  out.push(s);
  return out;
}
