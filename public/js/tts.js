// 読み上げ。Android 以外は、止めた場所から再開する
const synth = window.speechSynthesis;
const canPause = !/Android/i.test(navigator.userAgent);
let run = 0, current = null, timer = 0, delay = 0, held = false;

export const supported = !!synth && 'SpeechSynthesisUtterance' in window;
export const jaVoices = () => synth.getVoices().filter(v => /^ja([-_]|$)/i.test(v.lang));

export function stop() {
  run++; held = false; clearTimeout(timer); clearTimeout(delay);
  synth.cancel(); synth.resume(); // 一時停止のまま固まるのを防ぐ
}
export function pause() {
  if (!canPause || !synth.speaking) { stop(); return; }
  held = true; synth.pause();
}
export function resume() {
  if (!held) return false;
  held = false; synth.resume();
  return true;
}
// fresh：操作して読み始めるとき。出だしが欠けないように短い間を入れる
export function speak(text, { voice, rate, pitch }, on, fresh = false) {
  const busy = synth.speaking || synth.pending;
  stop();
  const id = run;
  const u = new SpeechSynthesisUtterance((fresh ? '、、' : '') + text);
  Object.assign(u, { lang: 'ja-JP', rate, pitch });
  if (voice) u.voice = voice;
  const done = fn => () => { if (id === run) { clearTimeout(timer); fn?.(); } };
  u.onstart = done(on.start);
  u.onend = done(on.end);
  u.onerror = done(on.error);
  current = u; // 途中で破棄されないように保持
  const go = () => {
    timer = setTimeout(() => { if (id === run) { stop(); on.error?.(); } }, 5000);
    synth.speak(u);
  };
  // 直前の音を取り消した直後は少し待つ。何もないときはタップの中ですぐ読む
  if (busy) delay = setTimeout(go, 200); else go();
}
