import { splitText } from './splitter.js';
import * as tts from './tts.js';

const $ = id => document.getElementById(id);
const SAMPLE = 'ミミリードへようこそ。ここに文章を貼り付けると、声に出して読み上げます。\n目が疲れたら、画面から目を離してください。言葉は、耳から届きます。';
let list = [], at = 0, state = 'idle', voices = [], held = null;

const load = () => { try { return JSON.parse(localStorage.getItem('mimi.v1')) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem('mimi.v1', JSON.stringify({ text: $('text').value, voice: $('voice').value, rate: $('rate').value, pitch: $('pitch').value })); } catch {} };
const options = () => ({ voice: voices.find(v => v.voiceURI === $('voice').value), rate: +$('rate').value, pitch: +$('pitch').value });

function setState(s, message = '') {
  state = s;
  $('play').textContent = s === 'playing' || s === 'loading' ? '一時停止' : '再生';
  $('status').textContent = message || { idle: '停止中', loading: '準備中', playing: '再生中', paused: '一時停止中', done: '読み終わりました' }[s];
}
function mark() {
  [...$('page').querySelectorAll('span')].forEach((el, i) => el.classList.toggle('now', i === at));
  $('page').querySelector('.now')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('count').textContent = list.length ? `${at + 1} / ${list.length}文` : '';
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
function open() {
  list = splitText($('text').value); at = 0; held = null;
  if (!list.length) return setState('idle', '文章を入力してください。');
  $('page').textContent = '';
  let p, para = -1;
  list.forEach((s, i) => {
    if (s.para !== para) { para = s.para; p = $('page').appendChild(document.createElement('p')); }
    const el = p.appendChild(document.createElement('span'));
    el.textContent = s.text; el.tabIndex = 0; el.setAttribute('role', 'button');
    el.onclick = () => { at = i; play(); };
    el.onkeydown = e => { if (e.key === 'Enter') el.onclick(); };
  });
  save(); $('input').hidden = true; $('reader').hidden = false;
  play(); // iPhone 対策：タップの中で読み始める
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
$('text').value = saved.text || '';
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
  $('start').onclick = open;
  $('audition').onclick = () => { if (state !== 'idle') halt('paused'); tts.speak('こんにちは。この声で、あなたの本を読みます。', options(), { error: () => $('voiceNote').textContent = '試聴できませんでした。音量と消音モードを確認してください。' }); };
} else {
  $('start').disabled = $('audition').disabled = true;
  $('voiceNote').textContent = 'このブラウザは読み上げに対応していません。SafariかChromeで開いてください。';
}
$('voice').onchange = () => { save(); if (state === 'playing') play(); else tts.stop(); };
$('sample').onclick = () => { $('text').value = SAMPLE; };
$('play').onclick = () => { if (!$('input').hidden) return open(); if (state === 'playing' || state === 'loading') { held = { at, from: tts.position() }; return halt('paused'); }
  if (state === 'done') at = 0;
  play(true, held?.at === at ? held.from : 0); };
$('stop').onclick = () => { held = null; halt('idle'); };
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('back').onclick = () => { halt('idle'); $('reader').hidden = true; $('input').hidden = false; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'playing' && !speechSynthesis.speaking) halt('paused'); });
addEventListener('pagehide', () => tts.supported && tts.stop());
