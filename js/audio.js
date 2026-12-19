// Audio: vooraf gemaakte Piper-opnames (Alba voor Engels, Nathalie voor Lumo).
// Ontbreekt een bestand, dan valt de app terug op de voorleesstem van het toestel.
let manifest = { en: [], sentence: [], nl: [] };
let current = null;
let settings = { rate: 0.85, sfx: true };
let ctx = null;

export async function initAudio(opts = {}) {
  Object.assign(settings, opts);
  try {
    const r = await fetch("audio/index.json", { cache: "no-cache" });
    if (r.ok) manifest = Object.assign(manifest, await r.json());
  } catch (_) { /* geen opnames: terugvallen op voorleesstem */ }
  if ("speechSynthesis" in window) {
    speechSynthesis.getVoices();
    speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
  }
}

export function setAudioSettings(opts) {
  Object.assign(settings, opts);
}

function pickVoice(langs) {
  if (!("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices();
  for (const l of langs) {
    const v = voices.find((v) => v.lang.replace("_", "-").toLowerCase() === l.toLowerCase());
    if (v) return v;
  }
  for (const l of langs) {
    const v = voices.find((v) => v.lang.toLowerCase().startsWith(l.slice(0, 2).toLowerCase()));
    if (v) return v;
  }
  return null;
}

function speakTTS(text, langs, rate) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(langs);
    if (v) u.voice = v;
    u.lang = v ? v.lang : langs[0];
    u.rate = rate;
    u.onend = u.onerror = () => resolve();
    speechSynthesis.speak(u);
    setTimeout(resolve, 8000);
  });
}

function playFile(src, rate) {
  return new Promise((resolve) => {
    stop();
    const a = new Audio(src);
    a.playbackRate = rate;
    a.preservesPitch = true;
    current = a;
    a.onended = a.onerror = () => resolve();
    a.play().catch(() => resolve());
  });
}

export function stop() {
  if (current) { current.pause(); current = null; }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

/** Engels woord uitspreken */
export function sayWord(word) {
  if (manifest.en.includes(word.id)) return playFile(`audio/en/${word.id}.mp3`, 1);
  return speakTTS(word.en, ["en-GB", "en-US"], settings.rate);
}

/** Engelse voorbeeldzin */
export function saySentence(word) {
  if (manifest.sentence.includes(word.id)) return playFile(`audio/sentence/${word.id}.mp3`, 1);
  return speakTTS(word.sentence, ["en-GB", "en-US"], settings.rate);
}

/** Lumo spreekt (Vlaams) */
export function sayLumo(id, text) {
  if (manifest.nl.includes(id)) return playFile(`audio/nl/${id}.mp3`, 1);
  // Voorlopig stil zonder Nathalie-opname: geen Engelse stem die Nederlands leest.
  return Promise.resolve();
}

// ---------- korte chiptune-geluidjes (alleen als feedback) ----------
function beep(notes) {
  if (!settings.sfx) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    let t = ctx.currentTime;
    for (const [freq, dur] of notes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur);
      t += dur * 0.9;
    }
  } catch (_) { /* geen geluid mogelijk */ }
}
export const sfx = {
  good: () => beep([[659, 0.09], [988, 0.16]]),
  soft: () => beep([[330, 0.12], [262, 0.18]]),
  star: () => beep([[784, 0.08], [988, 0.08], [1319, 0.2]]),
  tap: () => beep([[520, 0.04]]),
};
