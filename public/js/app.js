import { splitText } from './splitter.js';
import * as tts from './tts.js';
import { decode, pageStarts } from './text.js';
import * as store from './store.js';

const $ = id => document.getElementById(id);
const SAMPLE = 'ミミリードへようこそ。ここに文章を貼り付けると、声に出して読み上げます。\n目が疲れたら、画面から目を離してください。言葉は、耳から届きます。';
let list = [], at = 0, state = 'idle', voices = [], held = null;
let books = [], book = null, starts = [0], shown = -1;

const load = () => { try { return JSON.parse(localStorage.getItem('mimi.v1')) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem('mimi.v1', JSON.stringify({ voice: $('voice').value, rate: $('rate').value, pitch: $('pitch').value })); } catch {} };
const options = () => ({ voice: voices.find(v => v.voiceURI === $('voice').value), rate: +$('rate').value, pitch: +$('pitch').value });

function setState(s, message = '') {
  state = s;
  $('play').textContent = s === 'playing' || s === 'loading' ? '一時停止' : '再生';
  $('status').textContent = message || { idle: '停止中', loading: '準備中', playing: '再生中', paused: '一時停止中', done: '読み終わりました' }[s];
}
const warn = () => { $('saveNote').textContent = '保存できませんでした。空き容量や、プライベートブラウズでないかを確認してください。'; };
const pageOf = i => starts.filter(n => n <= i).length - 1;
function render(page) {
  shown = page;
  $('page').textContent = '';
  let p, para = -1;
  list.slice(starts[page], starts[page + 1]).forEach((s, n) => {
    const i = starts[page] + n;
    if (s.para !== para) { para = s.para; p = $('page').appendChild(document.createElement('p')); }
    const el = p.appendChild(document.createElement('span'));
    el.textContent = s.text; el.dataset.i = i; el.tabIndex = 0; el.setAttribute('role', 'button');
    el.onclick = () => { at = i; play(); };
    el.onkeydown = e => { if (e.key === 'Enter') el.onclick(); };
  });
}
function mark() {
  if (!list.length) return;
  if (pageOf(at) !== shown) render(pageOf(at));
  $('page').querySelectorAll('span').forEach(el => el.classList.toggle('now', +el.dataset.i === at));
  $('page').querySelector('.now')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('count').textContent = `${shown + 1} / ${starts.length}ページ`;
  Object.assign(book, { at, total: list.length, updatedAt: Date.now() });
  store.putProgress(book).catch(warn);
}
function play(fresh = true, from = 0) {
  held = null;
  if (!list.length) return;
  mark(); setState('loading');
  tts.speak(list[at].text, options(), {
    start: () => setState('playing'),
    end: () => { if (at < list.length - 1) { at++; play(false); } else setState('done'); },
    error: () => setState('paused', '音が出ませんでした。消音モードと音量を確認して、もう一度「再生」を押してください。'),
  }, fresh, from);
}
const halt = s => { tts.stop(); setState(s); };
function move(step) {
  held = null;
  at = Math.min(list.length - 1, Math.max(0, at + step));
  if (state === 'playing' || state === 'loading') play();
  else { tts.stop(); mark(); }
}
function openBook(b, start = true) {
  tts.stop(); held = null; book = b; shown = -1;
  list = splitText(b.text); starts = pageStarts(list);
  at = Math.min(b.at || 0, list.length - 1);
  $('bookTitle').textContent = b.title;
  $('input').hidden = true; $('reader').hidden = false;
  start ? play() : (mark(), setState('paused'));
}
function add() {
  const text = $('text').value.trim();
  if (!splitText(text).length) return setState('idle', '文章を入力してください。');
  const b = { id: String(Date.now()), title: $('title').value.trim() || text.split('\n')[0].slice(0, 24), text, at: 0, createdAt: Date.now() };
  books.push(b);
  store.putBook(b).catch(warn);
  $('text').value = $('title').value = $('file').value = '';
  openBook(b); // iPhone 対策：タップの中で読み始める
}
function shelf() {
  books.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  const percent = b => b.total ? Math.round((b.at / b.total) * 100) : 0;
  $('resume').hidden = !books.length;
  if (books.length) $('resume').textContent = `続きから聴く：${books[0].title}（${percent(books[0])}%）`;
  $('books').replaceChildren(...books.map(b => {
    const li = document.createElement('li'), go = document.createElement('button'), del = document.createElement('button');
    go.textContent = `${b.title}（${percent(b)}%）`; go.onclick = () => openBook(b);
    del.textContent = '削除';
    del.onclick = () => {
      if (!confirm(`「${b.title}」を削除しますか？`)) return;
      books = books.filter(x => x !== b); store.removeBook(b.id).catch(warn); shelf();
    };
    li.append(go, del);
    return li;
  }));
}
function turn(step) {
  const page = Math.min(starts.length - 1, Math.max(0, pageOf(at) + step));
  move(starts[page] - at);
}
function fillVoices() {
  voices = tts.jaVoices();
  const keep = $('voice').value || load().voice;
  $('voice').replaceChildren(...voices.map(v => new Option(v.name, v.voiceURI)));
  if (!voices.length) $('voice').add(new Option('端末の標準の声', ''));
  if (voices.some(v => v.voiceURI === keep)) $('voice').value = keep;
  $('voiceNote').textContent = voices.length ? `この端末の日本語の声：${voices.length}種類` : '日本語の声が見つかりません。端末の読み上げ設定で日本語の声を追加してください。';
}

const saved = load();
for (const k of ['rate', 'pitch']) {
  if (saved[k]) $(k).value = saved[k];
  const show = () => $(k + 'Out').textContent = (+$(k).value).toFixed(1);
  show(); $(k).oninput = show;
  $(k).onchange = () => { save(); if (state === 'playing') play(); else tts.stop(); };
}
if (tts.supported) {
  fillVoices();
  speechSynthesis.addEventListener?.('voiceschanged', fillVoices);
  [500, 1500].forEach(t => setTimeout(fillVoices, t));
  $('start').onclick = add;
  $('audition').onclick = () => { if (state !== 'idle') halt('paused'); tts.speak('こんにちは。この声で、あなたの本を読みます。', options(), { error: () => $('voiceNote').textContent = '試聴できませんでした。音量と消音モードを確認してください。' }); };
} else {
  $('start').disabled = $('audition').disabled = true;
  $('voiceNote').textContent = 'このブラウザは読み上げに対応していません。SafariかChromeで開いてください。';
}
$('voice').onchange = () => { save(); if (state === 'playing') play(); else tts.stop(); };
$('sample').onclick = () => { $('text').value = SAMPLE; $('title').value = '例文'; };
$('play').onclick = () => { if (!$('input').hidden) return books.length ? openBook(books[0]) : add(); if (state === 'playing' || state === 'loading') { held = { at, from: tts.position() }; return halt('paused'); }
  if (state === 'done') at = 0;
  play(true, held?.at === at ? held.from : 0); };
$('stop').onclick = () => { held = null; halt('idle'); };
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('back').onclick = () => { held = null; halt('idle'); shelf(); $('reader').hidden = true; $('input').hidden = false; $('count').textContent = ''; };
$('resume').onclick = () => openBook(books[0]);
$('prevPage').onclick = () => turn(-1);
$('nextPage').onclick = () => turn(1);
$('file').onchange = async () => {
  const f = $('file').files[0];
  if (!f) return;
  if (f.size > 5e6) return setState('idle', '5MBまでのTXTを選んでください。');
  try { $('text').value = decode(await f.arrayBuffer()); $('title').value = f.name.replace(/\.txt$/i, ''); setState('idle', '読み込みました。「保存して読み上げる」を押してください。'); }
  catch { setState('idle', 'ファイルを読み込めませんでした。'); }
};
store.openStore().then(saved => { books = books.concat(saved); shelf(); }).catch(warn);
document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'playing' && !speechSynthesis.speaking) halt('paused'); });
addEventListener('pagehide', () => tts.supported && tts.stop());
