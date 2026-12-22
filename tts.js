// 読み上げ。一時停止は「取り消して、同じ文の先頭から」
const synth = window.speechSynthesis;
let run = 0, current = null, timer = 0;

export const supported = !!synth && 'SpeechSynthesisUtterance' in window;
export const jaVoices = () => synth.getVoices().filter(v => /^ja([-_]|$)/i.test(v.lang));

export function stop() {
  run++; clearTimeout(timer); synth.cancel();
}
export function speak(text, { voice, rate, pitch }, on) {
  stop();
  const id = run;
  const u = new SpeechSynthesisUtterance(text);
  Object.assign(u, { lang: 'ja-JP', rate, pitch });
  if (voice) u.voice = voice;
  u.onstart = () => { if (id === run) { clearTimeout(timer); on.start?.(); } };
  u.onend = () => { if (id === run) { clearTimeout(timer); on.end?.(); } };
  u.onerror = () => { if (id === run) { clearTimeout(timer); on.error?.(); } };
  current = u; // 途中で破棄されないように保持
  timer = setTimeout(() => { if (id === run) { stop(); on.error?.(); } }, 5000);
  synth.speak(u);
}
