// 読み上げ。一時停止は「取り消して、読んでいた言葉から読み直す」
const synth = window.speechSynthesis;
let run = 0, current = null, timer = 0, delay = 0, sleep = 0, pos = 0, unlocked = false, ac = null;

export const supported = !!synth && 'SpeechSynthesisUtterance' in window;
export const jaVoices = () => synth.getVoices().filter(v => /^ja([-_]|$)/i.test(v.lang));
export const position = () => pos; // 読んでいた場所（文の中の文字位置）

// 出だしが欠けないように、聞こえないほど小さい音で出力を起こしておく
function wake() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  clearTimeout(sleep);
  try {
    if (!ac) {
      ac = new AC();
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.frequency.value = 30; gain.gain.value = 0.001;
      osc.connect(gain).connect(ac.destination); osc.start();
    } else if (ac.state === 'running') return false;
    ac.resume();
    return true;
  } catch { return false; }
}
export function stop() {
  run++; clearTimeout(timer); clearTimeout(delay); clearTimeout(sleep);
  synth.cancel();
  if (ac) sleep = setTimeout(() => ac.suspend(), 60000);
}
export function speak(text, { voice, rate, pitch }, on, fresh = false, from = 0) {
  const busy = synth.speaking || synth.pending;
  stop();
  const woke = wake();
  const id = run, lead = fresh ? '、、' : '';
  pos = from;
  const u = new SpeechSynthesisUtterance(lead + text.slice(from));
  Object.assign(u, { lang: 'ja-JP', rate, pitch });
  if (voice) u.voice = voice;
  const done = fn => () => { if (id === run) { clearTimeout(timer); fn?.(); } };
  u.onstart = done(on.start);
  u.onend = done(on.end);
  u.onerror = done(on.error);
  u.onboundary = e => { if (id === run) pos = from + Math.max(0, e.charIndex - lead.length); };
  current = u; // 途中で破棄されないように保持
  const go = () => {
    timer = setTimeout(() => { if (id === run) { stop(); on.error?.(); } }, 5000);
    synth.speak(u);
  };
  // 最初の1回は、iPhone のためにタップの中ですぐ読む
  const wait = !unlocked ? 0 : woke ? 400 : busy ? 250 : 0;
  unlocked = true;
  if (wait) delay = setTimeout(go, wait); else go();
}
