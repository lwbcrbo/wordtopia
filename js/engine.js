// Leermotor: voortgang, herhaling (Leitner), rondes samenstellen, sterren en niveaus.
import { WORDS, WORD_BY_ID, LEVELS, WORLD } from "./content.js";
import { defaultAvatar } from "./pixel.js";

const KEY = "wordtopia.progress.v1";
export const TYPES = ["listen", "read", "picword", "memory"];
const INTERVAL_DAYS = [0, 0, 1, 2, 4, 7]; // per doos 0..5

export function today(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}
function addDays(day, n) {
  const d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return today(d);
}

export function freshState() {
  return {
    version: 1,
    updatedAt: Date.now(),
    nickname: "",
    avatar: defaultAvatar(),
    avatarDone: false,
    words: {},
    days: {},
    stars: 0,
    trophies: [],
    levelSeen: 1,
    settings: { maxMinutes: 30, rate: 0.85, sfx: true },
    recent: [], // laatste 20 antwoorden (1/0)
    snapshots: [], // momentopnames om naar terug te keren
    chapterDone: {}, // thema's waarvan de eindronde gelukt is
  };
}

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign(freshState(), JSON.parse(raw));
  } catch (_) {}
  return freshState();
}

let saveListeners = [];
export function onSave(fn) { saveListeners.push(fn); }
export function save() {
  state.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  saveListeners.forEach((f) => f(state));
}
export function replaceState(s) {
  state = Object.assign(freshState(), s);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
}

function rec(id) {
  if (!state.words[id]) state.words[id] = { box: 0, due: today(), correctDays: [], types: {}, right: 0, wrong: 0, last: 0 };
  return state.words[id];
}
function dayRec(day = today()) {
  if (!state.days[day]) state.days[day] = { ms: 0, rounds: 0, stars: 0, answers: 0, correct: 0 };
  return state.days[day];
}

export function isKnown(id) {
  const r = state.words[id];
  if (!r) return false;
  if (r.mastered) return true; // bewezen in de eindronde van het thema
  const typesOk = Object.values(r.types).filter((n) => n > 0).length >= 3;
  return r.correctDays.length >= 3 && typesOk;
}
export function isSeen(id) { return !!(state.words[id] && state.words[id].box > 0); }
export function knownCount() { return WORDS.filter((w) => isKnown(w.id)).length; }
export function seenWords() { return WORDS.filter((w) => isSeen(w.id)); }

export function levelInfo(count = knownCount()) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (count >= l.min) cur = l;
  const next = LEVELS.find((l) => l.min > count);
  return { ...cur, next, count };
}

export function chapterProgress(chapterId) {
  const ws = WORDS.filter((w) => w.chapter === chapterId);
  return { total: ws.length, seen: ws.filter((w) => isSeen(w.id)).length, known: ws.filter((w) => isKnown(w.id)).length };
}

// ---------- tijd per dag ----------
export function addActiveTime(ms) { dayRec().ms += ms; }
export function minutesToday() { return Math.floor(dayRec().ms / 60000); }
export function dayLimitReached() { return dayRec().ms >= state.settings.maxMinutes * 60000; }

// ---------- antwoorden ----------
export function markIntroduced(id) {
  const w = WORD_BY_ID[id];
  if (w && !isSeen(id) && !WORDS.some((x) => x.chapter === w.chapter && isSeen(x.id))) {
    const ch = WORLD.chapters.find((c) => c.id === w.chapter);
    takeSnapshot("chapter", `Begin hoofdstuk ${ch ? ch.name + " (" + ch.nl + ")" : w.chapter}`, w.chapter);
  }
  const r = rec(id);
  if (r.box === 0) { r.box = 1; r.due = today(); r.introducedAt = today(); r.last = Date.now(); }
}

export function recordAnswer(id, type, correct) {
  const r = rec(id);
  const d = today();
  const dr = dayRec(d);
  dr.answers++;
  if (r.box === 0) r.box = 1;
  if (correct) {
    r.right++;
    dr.correct++;
    r.types[type] = (r.types[type] || 0) + 1;
    if (!r.correctDays.includes(d)) r.correctDays.push(d);
    // een woord schuift hoogstens één doos per dag op
    if (r.lastPromoted !== d) { r.box = Math.min(5, r.box + 1); r.lastPromoted = d; }
    // juist = vandaag niet meer aan de beurt; het komt een volgende dag terug
    r.due = addDays(d, Math.max(1, INTERVAL_DAYS[r.box]));
  } else {
    r.wrong++;
    r.box = 1;
    r.due = d;
  }
  r.last = Date.now();
  r.lastOk = !!correct;
  state.recent = [...state.recent, correct ? 1 : 0].slice(-20);
  save();
}

function recentAccuracy() {
  if (state.recent.length < 6) return 0.8;
  return state.recent.reduce((a, b) => a + b, 0) / state.recent.length;
}

// ---------- ronde samenstellen ----------
function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

// paren die op elkaar lijken of elkaar beschrijven (bv. "red" en een rode appel)
const CONFUSABLE = [
  ["red", "apple"], ["red", "car"], ["yellow", "sun"], ["yellow", "duck"], ["green", "tree"], ["pink", "pig"],
  ["white", "sheep"], ["orange", "fish"], ["brown", "horse"], ["head", "sister"], ["head", "brother"], ["head", "mum"], ["head", "dad"],
  ["baby", "sister"], ["baby", "brother"],
];
function confusable(a, b) {
  return CONFUSABLE.some(([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id));
}

function pickDistractors(word, n) {
  const seen = seenWords().filter((w) => w.id !== word.id);
  const same = shuffle(seen.filter((w) => w.chapter === word.chapter));
  const other = shuffle(seen.filter((w) => w.chapter !== word.chapter));
  const rest = shuffle(WORDS.filter((w) => w.id !== word.id && !isSeen(w.id) && w.chapter === word.chapter));
  const all = shuffle(WORDS.filter((w) => w.id !== word.id));
  const out = [];
  for (const w of [...same, ...other, ...rest, ...all]) {
    if (out.length >= n) break;
    if (!out.find((o) => o.id === w.id) && JSON.stringify(w.pic) !== JSON.stringify(word.pic) && !confusable(word, w)) out.push(w);
  }
  return out;
}

function makeQuestion(word, type, final = false) {
  const r = state.words[word.id];
  const nOpt = final || (r && r.box >= 3) ? 4 : 3;
  const options = shuffle([word, ...pickDistractors(word, nOpt - 1)]);
  return { type, word, options };
}

const NEW_PER_DAY = 16;

/** Welke oefening? Eerst een soort die dit woord nog niet juist had, zodat het echt "gekend" kan worden. */
function pickType(w, isNew) {
  const r = state.words[w.id];
  if (isNew || !r || r.box <= 1 && !r.right) return "listen";
  const missing = ["listen", "read", "picword"].filter((t) => !(r.types || {})[t]);
  if (missing.length) return missing[Math.floor(Math.random() * missing.length)];
  return ["listen", "read", "picword"][Math.floor(Math.random() * 3)];
}

function newToday() {
  const d = today();
  return Object.values(state.words).filter((r) => r.introducedAt === d).length;
}

/**
 * Stelt een ronde samen. Met chapterId: enkel woorden van dat thema.
 * - herhaling: woorden die vandaag aan de beurt zijn
 * - nieuwe woorden: zolang er niet te veel woorden "wankel" zitten
 * - aanvulling: woorden die het langst niet meer geoefend zijn (nooit telkens dezelfde)
 */
export function buildRound(chapterId = null) {
  const d = today();
  const inScope = (w) => !chapterId || w.chapter === chapterId;
  const seen = seenWords().filter(inScope);
  const R = (w) => state.words[w.id];

  const due = shuffle(seen.filter((w) => R(w).due <= d)).sort((a, b) => R(a).box - R(b).box);
  const reviews = due.slice(0, 5);

  // "wankel" = net fout beantwoord of nog nooit juist
  const shaky = seenWords().filter((w) => R(w).lastOk === false || !R(w).right).length;
  const acc = recentAccuracy();
  let nNew = acc >= 0.9 ? 5 : acc >= 0.7 ? 4 : 2;
  if (shaky >= 8) nNew = 0;
  if (!chapterId) nNew = Math.min(nNew, Math.max(0, NEW_PER_DAY - newToday()));
  if (seenWords().length === 0) nNew = 4;
  const fresh = WORDS.filter((w) => inScope(w) && !isSeen(w.id)).slice(0, nNew);

  const pool = [...reviews];
  const target = 6;
  if (pool.length + fresh.length < target) {
    // eerst niet-gekende woorden, dan de rest; telkens het langst niet geoefend eerst
    const rest = seen.filter((w) => !pool.includes(w));
    const order = (a, b) => (isKnown(a.id) - isKnown(b.id)) || ((R(a).last || 0) - (R(b).last || 0));
    pool.push(...rest.sort(order).slice(0, target - pool.length - fresh.length));
  }

  const steps = [];
  if (fresh.length) steps.push({ type: "intro", words: fresh });
  const qs = [];
  fresh.forEach((w) => qs.push(makeQuestionLater(w, "listen")));
  pool.forEach((w) => qs.push(makeQuestionLater(w, pickType(w, false))));
  fresh.forEach((w) => qs.push(makeQuestionLater(w, "picword")));
  pool.forEach((w) => { if (R(w).right) qs.push(makeQuestionLater(w, pickType(w, false))); });
  fresh.forEach((w) => qs.push(makeQuestionLater(w, "read")));
  steps.push(...spread(qs).slice(0, 12));

  const memWords = shuffle([...fresh, ...pool]).slice(0, 3);
  if (memWords.length === 3) steps.splice(Math.min(steps.length, 1 + Math.floor(steps.length * 0.6)), 0, { type: "memory", words: memWords });
  return steps;
}

/** Eindronde van een thema: elk woord één keer, alle soorten oefeningen door elkaar, altijd 4 keuzes. */
export function buildFinal(chapterId) {
  const ws = shuffle(WORDS.filter((w) => w.chapter === chapterId));
  const unseen = ws.filter((w) => !isSeen(w.id));
  const steps = [];
  if (unseen.length) steps.push({ type: "intro", words: unseen });
  const types = ["listen", "read", "picword"];
  ws.forEach((w, i) => steps.push({ type: types[i % 3], word: w, lazy: true, final: true }));
  steps.push({ type: "memory", words: ws.slice(0, 3), final: true });
  return steps;
}

export const FINAL_PASS = 0.8;

/** Na de eindronde: geslaagd = thema afgewerkt en de juist beantwoorde woorden tellen als gekend. */
export function finishFinal(chapterId, results) {
  const total = results.length;
  const correct = results.filter((r) => r.ok).length;
  const passed = total > 0 && correct / total >= FINAL_PASS;
  if (passed) {
    for (const r of results) if (r.ok && state.words[r.id]) state.words[r.id].mastered = true;
    state.chapterDone = { ...(state.chapterDone || {}), [chapterId]: today() };
  }
  save();
  return { passed, correct, total, missed: results.filter((r) => !r.ok).map((r) => r.id) };
}

export function chapterDone(chapterId) { return !!(state.chapterDone || {})[chapterId]; }

function makeQuestionLater(word, type) { return { type, word, lazy: true }; }
export function materialize(step) {
  if (step.lazy) return { ...makeQuestion(step.word, step.type, step.final), final: !!step.final };
  return step;
}

function spread(qs) {
  const out = [];
  const rest = [...qs];
  while (rest.length) {
    const prev = out[out.length - 1];
    let i = rest.findIndex((q) => !prev || q.word.id !== prev.word.id);
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

export function starsFor(correct, total) {
  if (!total) return 0;
  const p = correct / total;
  return p >= 1 ? 3 : p >= 0.8 ? 2 : p >= 0.6 ? 1 : 0;
}

export function finishRound(stars) {
  const dr = dayRec();
  dr.rounds++;
  dr.stars += stars;
  state.stars += stars;
  // weektrofee: 5 dagen met minstens één ronde in dezelfde week
  const wk = weekKey(today());
  const daysThisWeek = Object.entries(state.days).filter(([day, r]) => weekKey(day) === wk && r.rounds > 0).length;
  let trophy = false;
  if (daysThisWeek >= 5 && !state.trophies.includes(wk)) { state.trophies.push(wk); trophy = true; }
  save();
  return { trophy };
}

export function weekKey(day) {
  const d = new Date(day + "T12:00:00");
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return today(d);
}

// ---------- ouderoverzicht ----------
export function parentStats() {
  const ws = WORDS.map((w) => ({ w, r: state.words[w.id] })).filter((x) => x.r && x.r.box > 0);
  const hard = ws.filter((x) => x.r.wrong >= 2 && x.r.wrong >= x.r.right / 2).sort((a, b) => b.r.wrong - a.r.wrong).slice(0, 8).map((x) => x.w);
  const recentKnown = ws.filter((x) => isKnown(x.w.id)).sort((a, b) => b.r.last - a.r.last).slice(0, 5).map((x) => x.w);
  const recentSeen = ws.sort((a, b) => (b.r.introducedAt || "").localeCompare(a.r.introducedAt || "")).slice(0, 5).map((x) => x.w);
  const wk = weekKey(today());
  const week = Object.entries(state.days).filter(([d]) => weekKey(d) === wk);
  const byType = {};
  for (const t of TYPES) byType[t] = 0;
  for (const x of ws) for (const [t, n] of Object.entries(x.r.types)) byType[t] += n;
  return {
    known: knownCount(),
    seen: ws.length,
    hard,
    askThese: recentKnown.length >= 3 ? recentKnown : recentSeen,
    weekDays: week.filter(([, r]) => r.rounds > 0).length,
    weekMinutes: Math.round(week.reduce((a, [, r]) => a + r.ms, 0) / 60000),
    byType,
    totalStars: state.stars,
  };
}

// ---------- momentopnames: terugzetten naar een vorige ronde of hoofdstuk ----------
const MAX_ROUND_SNAPS = 15;
const clone = (x) => JSON.parse(JSON.stringify(x));

/** Bewaart de huidige stand, zodat je er later naar kan terugkeren. */
export function takeSnapshot(kind, label, chapter) {
  const at = Date.now();
  const snap = {
    id: `${at}-${Math.random().toString(36).slice(2, 6)}`,
    at, kind, label, chapter: chapter || null,
    words: clone(state.words), stars: state.stars, levelSeen: state.levelSeen, trophies: clone(state.trophies || []), chapterDone: clone(state.chapterDone || {}),
    seen: Object.values(state.words).filter((r) => r.box > 0).length,
    known: WORDS.filter((w) => isKnown(w.id)).length,
  };
  state.snapshots = trimSnapshots([...(state.snapshots || []), snap]);
  return snap;
}

function trimSnapshots(list) {
  const byId = new Map();
  for (const s of list) byId.set(s.id, s);
  const all = [...byId.values()].sort((a, b) => a.at - b.at);
  const rounds = all.filter((s) => s.kind === "round").slice(-MAX_ROUND_SNAPS);
  const undo = all.filter((s) => s.kind === "undo").slice(-5);
  const keep = new Set([...rounds, ...undo, ...all.filter((s) => s.kind === "chapter")].map((s) => s.id));
  return all.filter((s) => keep.has(s.id));
}

export function snapshots() {
  return [...(state.snapshots || [])].sort((a, b) => b.at - a.at);
}

/** Zet de voortgang terug naar een momentopname. Figuurtje, instellingen en speeltijd blijven. */
export function restoreSnapshot(id) {
  const snap = (state.snapshots || []).find((s) => s.id === id);
  if (!snap) return false;
  takeSnapshot("undo", "Vlak voor het terugzetten");
  const now = Date.now();
  state.words = clone(snap.words);
  state.stars = snap.stars;
  state.levelSeen = snap.levelSeen;
  state.trophies = clone(snap.trophies || []);
  state.chapterDone = clone(snap.chapterDone || {});
  state.recent = [];
  state.resetAt = now;
  state.updatedAt = now;
  replaceState(state);
  return true;
}

/** Helemaal opnieuw beginnen. De momentopnames blijven, dus ook dit kan je terugdraaien. */
export function resetProgress() {
  takeSnapshot("undo", "Vlak voor helemaal opnieuw beginnen");
  const s = freshState();
  s.settings = { ...state.settings };
  s.snapshots = state.snapshots;
  s.resetAt = Date.now();
  s.updatedAt = s.resetAt;
  replaceState(s);
}

// ---------- samenvoegen (synchronisatie tussen toestellen) ----------
// Na een reset of terugzetting telt een toestel dat sindsdien niets meer deed niet mee.
function isStale(s, R) {
  return !!R && (s.resetAt || 0) < R && (s.updatedAt || 0) < R;
}

export function mergeStates(a, b) {
  if (!a) return b;
  if (!b) return a;
  const R = Math.max(a.resetAt || 0, b.resetAt || 0);
  const snaps = trimSnapshots([...(a.snapshots || []), ...(b.snapshots || [])]);
  if (isStale(a, R)) { const o = clone(b); o.snapshots = snaps; return o; }
  if (isStale(b, R)) { const o = clone(a); o.snapshots = snaps; return o; }
  const newer = (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b;
  const out = clone(newer);
  out.words = {};
  const ids = new Set([...Object.keys(a.words || {}), ...Object.keys(b.words || {})]);
  for (const id of ids) {
    const x = (a.words || {})[id], y = (b.words || {})[id];
    if (!x || !y) { out.words[id] = clone(x || y); continue; }
    const latest = (x.last || 0) >= (y.last || 0) ? x : y;
    const types = {};
    for (const t of new Set([...Object.keys(x.types || {}), ...Object.keys(y.types || {})])) types[t] = Math.max((x.types || {})[t] || 0, (y.types || {})[t] || 0);
    out.words[id] = {
      ...latest,
      correctDays: [...new Set([...(x.correctDays || []), ...(y.correctDays || [])])].sort(),
      types,
      right: Math.max(x.right || 0, y.right || 0),
      wrong: Math.max(x.wrong || 0, y.wrong || 0),
      introducedAt: [x.introducedAt, y.introducedAt].filter(Boolean).sort()[0],
      mastered: !!(x.mastered || y.mastered) || undefined,
    };
  }
  out.days = {};
  for (const d of new Set([...Object.keys(a.days || {}), ...Object.keys(b.days || {})])) {
    const x = (a.days || {})[d] || {}, y = (b.days || {})[d] || {};
    out.days[d] = {};
    for (const k of ["ms", "rounds", "stars", "answers", "correct"]) out.days[d][k] = Math.max(x[k] || 0, y[k] || 0);
  }
  out.stars = Math.max(a.stars || 0, b.stars || 0);
  out.trophies = [...new Set([...(a.trophies || []), ...(b.trophies || [])])];
  out.levelSeen = Math.max(a.levelSeen || 1, b.levelSeen || 1);
  out.avatarDone = !!(a.avatarDone || b.avatarDone);
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  out.resetAt = R || undefined;
  out.snapshots = snaps;
  out.chapterDone = { ...(b.chapterDone || {}), ...(a.chapterDone || {}) };
  return out;
}

// ---------- wachtwoord ouderhoek ----------
// Alleen de SHA-256-hash staat in de code, nooit het wachtwoord zelf.
export const DEFAULT_PASS_HASH = "c27bc6601e8e24e4d88f8de5cc777c242170c8bf88d91521647d06dadfc4936a";
export async function hashPassword(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function checkPassword(pw) {
  return (await hashPassword(pw)) === (state.settings.passHash || DEFAULT_PASS_HASH);
}
export async function setPassword(pw) {
  state.settings.passHash = await hashPassword(pw);
  save();
}

export { WORD_BY_ID };
