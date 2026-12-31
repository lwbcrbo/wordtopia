import { WORLD, WORDS, LUMO, LEVELS } from "./content.js";
import * as E from "./engine.js";
import { picURL, lumoURL, avatarURL, AVATAR_OPTIONS, starSVG, clearPicCache } from "./pixel.js";
import { initAudio, sayWord, saySentence, sayLumo, sfx, stop, setAudioSettings } from "./audio.js";
import { syncNow, scheduleSync, syncConfig, saveSyncConfig, syncEnabled } from "./sync.js";

const app = document.getElementById("app");
const $ = (sel, root = app) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = () => E.state;

let screen = "home";
let round = null;
let correctStreak = 0;

// ---------- algemeen ----------
function lumoBubble(text, small = false) {
  return `<div class="lumo ${small ? "small" : ""}"><img src="${lumoURL(small ? 4 : 6)}" alt="Lumo" class="pix"><div class="bubble">${esc(text)}</div></div>`;
}
function header() {
  const lv = E.levelInfo();
  return `<header class="top">
    <button class="avatar-btn" data-act="home" aria-label="Naar start"><img class="pix" src="${avatarURL(S().avatar, 3, lv.level)}" alt=""></button>
    <div class="lvl"><div class="lvl-title">${esc(lv.title)}</div><div class="lvl-sub">Niveau ${lv.level}${lv.next ? ` · nog ${lv.next.min - lv.count} woorden` : ""}</div></div>
    <div class="starcount">${starSVG(true)}<span>${S().stars}</span></div>
  </header>`;
}
function render(html) {
  app.innerHTML = html;
  app.scrollTop = 0;
  window.scrollTo(0, 0);
}

// ---------- start / onboarding ----------
function showWelcome() {
  screen = "welcome";
  render(`<main class="center screen-welcome">
    <h1 class="logo">WORDTOPIA</h1>
    ${lumoBubble(LUMO.welcome)}
    <button class="btn big" data-act="to-avatar">Start!</button>
  </main>`);
  sayLumo("welcome", LUMO.welcome);
}

let draftAvatar = null;
function showAvatar(fromParent = false) {
  screen = "avatar";
  draftAvatar = draftAvatar || { ...S().avatar };
  const opt = (key, label, kind) => {
    const items = AVATAR_OPTIONS[key].map((v, i) => {
      const sel = draftAvatar[key] === i ? "sel" : "";
      const inner = kind === "color" ? `<span class="sw" style="background:${v}"></span>` : `<span class="lbl">${esc(v)}</span>`;
      return `<button class="chip ${sel}" data-act="av" data-k="${key}" data-i="${i}" aria-label="${esc(label)} ${i + 1}">${inner}</button>`;
    }).join("");
    return `<div class="avrow"><div class="avlabel">${label}</div><div class="chips">${items}</div></div>`;
  };
  render(`<main class="screen-avatar">
    ${lumoBubble(LUMO.avatar, true)}
    <div class="avatar-preview"><img class="pix" src="${avatarURL(draftAvatar, 10, E.levelInfo().level)}" alt="Jouw figuur"></div>
    <label class="nick">Jouw naam of bijnaam (mag leeg blijven)
      <input id="nick" maxlength="16" value="${esc(S().nickname)}" autocomplete="off"></label>
    ${opt("skin", "Huid", "color")}
    ${opt("hairStyle", "Haar", "label")}
    ${opt("hairColor", "Haarkleur", "color")}
    ${opt("outfit", "Kleren", "color")}
    ${opt("extra", "Extra", "label")}
    <button class="btn big" data-act="avatar-done" data-parent="${fromParent ? 1 : 0}">Klaar!</button>
  </main>`);
  if (!fromParent) sayLumo("avatar", LUMO.avatar);
}

// ---------- home ----------
function showHome() {
  screen = "home";
  stop();
  const limit = E.dayLimitReached();
  const name = S().nickname ? `, ${S().nickname}` : "";
  const chapters = WORLD.chapters.map((c) => {
    const p = E.chapterProgress(c.id);
    const pct = Math.round((p.known / p.total) * 100);
    const seenPct = Math.round((p.seen / p.total) * 100);
    const done = E.chapterDone(c.id);
    return `<button class="chapter ${done ? "done" : ""}" data-act="chapter" data-id="${c.id}" aria-label="Thema ${esc(c.name)}">
      <img class="pix" src="${picURL(c.icon, 2)}" alt="">
      <div class="ch-body"><div class="ch-name">${esc(c.name)} <span class="nl">${esc(c.nl)}</span></div>
      <div class="bar"><div class="bar-seen" style="width:${seenPct}%"></div><div class="bar-known" style="width:${pct}%"></div></div></div>
      <div class="ch-count">${done ? "🏆" : `${p.known}/${p.total}`}</div>
    </button>`;
  }).join("");
  const msg = limit ? LUMO.dayDone : `Hallo${name}! Klaar voor een ronde Engels?`;
  render(`${header()}
  <main class="screen-home">
    ${lumoBubble(msg)}
    <button class="btn big ${limit ? "disabled" : ""}" data-act="start" ${limit ? "disabled" : ""}>${limit ? "Morgen weer!" : "Speel een ronde"}</button>
    <div class="row2">
      <button class="btn" data-act="dict">Mijn woordenboek</button>
    </div>
    <section class="world"><h2>${esc(WORLD.name)}</h2>${chapters}
      <p class="legend"><span class="dot seen"></span> geoefend <span class="dot known"></span> gekend · tik op een thema om het te kiezen</p></section>
    <footer class="foot"><span>${E.minutesToday()} / ${S().settings.maxMinutes} min vandaag${syncEnabled() ? "" : ` · <span class="err">synchronisatie staat uit</span>`}</span>
      <button class="link" data-act="parent">Ouderhoek</button></footer>
  </main>`);
}

// ---------- ronde ----------
function showChapter(id) {
  screen = "chapter";
  stop();
  const c = WORLD.chapters.find((x) => x.id === id);
  const p = E.chapterProgress(id);
  const done = E.chapterDone(id);
  const limit = E.dayLimitReached();
  const tiles = WORDS.filter((w) => w.chapter === id).map((w) => {
    if (!E.isSeen(w.id)) return `<div class="sticker locked"><span>?</span></div>`;
    const known = E.isKnown(w.id);
    return `<button class="sticker ${known ? "known" : ""}" data-act="dict-word" data-id="${w.id}"><img class="pix" src="${picURL(w.pic, 3)}" alt=""><span>${esc(w.en)}</span>${known ? `<i class="kstar">${starSVG(true, true)}</i>` : ""}</button>`;
  }).join("");
  const msg = limit ? LUMO.dayDone : done ? LUMO.chapterDone : LUMO.chapter;
  render(`${header()}<main class="screen-chapter">
    <div class="dict-head"><button class="btn ghost" data-act="home">← Terug</button><span>${p.known}/${p.total} gekend</span></div>
    <div class="ch-hero ${done ? "done" : ""}"><img class="pix" src="${picURL(c.icon, 5)}" alt=""><div><h2>${esc(c.name)}</h2><div class="nl">${esc(c.nl)}</div>${done ? `<div class="badge">🏆 Afgewerkt</div>` : ""}</div></div>
    ${lumoBubble(msg, true)}
    <div class="row2">
      <button class="btn big ${limit ? "disabled" : ""}" data-act="start-chapter" data-id="${id}" ${limit ? "disabled" : ""}>Oefen dit thema</button>
      <button class="btn big final ${limit ? "disabled" : ""}" data-act="start-final" data-id="${id}" ${limit ? "disabled" : ""}>Eindronde 🏆</button>
    </div>
    <p class="small center">In de eindronde komt elk woord van dit thema één keer. Heb je er ${Math.ceil(p.total * E.FINAL_PASS)} van de ${p.total} juist, dan is het thema afgewerkt.</p>
    <div class="stickers">${tiles}</div>
  </main>`);
  sayLumo(limit ? "dayDone" : done ? "chapterDone" : "chapter", msg);
}

function startRound(chapterId = null, final = false) {
  if (E.dayLimitReached()) return chapterId ? showChapter(chapterId) : showHome();
  const c = chapterId && WORLD.chapters.find((x) => x.id === chapterId);
  E.takeSnapshot("round", final ? `Voor de eindronde ${c.name}` : chapterId ? `Voor een ronde ${c.name}` : "Voor een ronde");
  E.save();
  const steps = final ? E.buildFinal(chapterId) : E.buildRound(chapterId);
  round = { steps, i: 0, correct: 0, total: 0, levelBefore: E.levelInfo().level, chapterId, final, results: [] };
  instructed = final ? { listen: true, read: true, picword: true, memory: true } : instructed;
  screen = "round";
  sayLumo(final ? "finalIntro" : "start", final ? LUMO.finalIntro : LUMO.start);
  nextStep();
}

function roundTop() {
  const n = round.steps.length;
  const dots = round.steps.map((_, k) => `<span class="pd ${k < round.i ? "done" : k === round.i ? "cur" : ""}"></span>`).join("");
  return `<div class="roundtop"><button class="xbtn" data-act="quit" aria-label="Stoppen">✕</button><div class="pdots">${dots}</div><span class="pcount">${Math.min(round.i + 1, n)}/${n}</span></div>`;
}

function nextStep() {
  if (!round) return;
  if (round.i >= round.steps.length) return endRound();
  const step = E.materialize(round.steps[round.i]);
  round.steps[round.i] = step;
  round.answered = false;
  ({ intro: showIntro, listen: showListen, read: showRead, picword: showPicWord, memory: showMemory })[step.type](step);
}

async function showIntro(step) {
  let k = 0;
  const drawWord = async () => {
    const w = step.words[k];
    E.markIntroduced(w.id);
    render(`${roundTop()}<main class="screen-ex">
      ${k === 0 ? lumoBubble(LUMO.newWords, true) : ""}
      <button class="pic-big" data-act="replay-intro" aria-label="Opnieuw horen"><img class="pix" src="${picURL(w.pic, 8)}" alt=""></button>
      <div class="word-big">${esc(w.en)}</div>
      <button class="sentence" data-act="replay-sentence">${esc(w.sentence)}</button>
      <div class="intro-nav"><span>${k + 1} / ${step.words.length}</span><button class="btn" data-act="intro-next">${k + 1 < step.words.length ? "Volgend woord" : "Oefenen!"}</button></div>
    </main>`);
    round.introWord = w;
    if (k === 0) await sleep(1400);
    await sayWord(w);
    await sleep(350);
    await saySentence(w);
  };
  round.introNext = () => {
    k++;
    if (k < step.words.length) drawWord();
    else { round.i++; nextStep(); }
  };
  drawWord();
}

function optionsPics(step) {
  return `<div class="opts pics n${step.options.length}">${step.options.map((o) =>
    `<button class="opt" data-act="answer" data-id="${o.id}"><img class="pix" src="${picURL(o.pic, 5)}" alt=""></button>`).join("")}</div>`;
}
function optionsWords(step) {
  return `<div class="opts words">${step.options.map((o) =>
    `<button class="opt wordopt" data-act="answer" data-id="${o.id}">${esc(o.en)}</button>`).join("")}</div>`;
}

let instructed = {};
function instruction(type) {
  const first = !instructed[type];
  instructed[type] = true;
  return first ? lumoBubble(LUMO[type], true) : "";
}

async function showListen(step) {
  const first = !instructed.listen;
  render(`${roundTop()}<main class="screen-ex">
    ${instruction("listen")}
    <button class="speaker" data-act="replay-word" aria-label="Luister opnieuw">🔊</button>
    ${optionsPics(step)}
  </main>`);
  if (first) { await sayLumo("listen", LUMO.listen); await sleep(200); }
  sayWord(step.word);
}
function showRead(step) {
  const first = !instructed.read;
  render(`${roundTop()}<main class="screen-ex">
    ${instruction("read")}
    <div class="word-big readword">${esc(step.word.en)}</div>
    ${optionsPics(step)}
  </main>`);
  if (first) sayLumo("read", LUMO.read);
}
function showPicWord(step) {
  const first = !instructed.picword;
  render(`${roundTop()}<main class="screen-ex">
    ${instruction("picword")}
    <div class="pic-mid"><img class="pix" src="${picURL(step.word.pic, 7)}" alt=""></div>
    ${optionsWords(step)}
  </main>`);
  if (first) sayLumo("picword", LUMO.picword);
}

async function answer(id, btn) {
  if (round.answered) return;
  round.answered = true;
  const step = round.steps[round.i];
  const ok = id === step.word.id;
  round.total++;
  E.recordAnswer(step.word.id, step.type, ok);
  if (step.final) round.results.push({ id: step.word.id, ok });
  app.querySelectorAll(".opt").forEach((b) => {
    if (b.dataset.id === step.word.id) b.classList.add("right");
    else if (b === btn) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  if (ok) {
    round.correct++;
    correctStreak++;
    sfx.good();
    await sleep(250);
    if (correctStreak % 4 === 0) {
      const n = 1 + Math.floor(Math.random() * 4);
      await sayLumo("correct" + n, LUMO["correct" + n]);
    } else {
      await sayWord(step.word);
    }
    await sleep(500);
    round.i++;
    nextStep();
  } else {
    correctStreak = 0;
    sfx.soft();
    const main = $(".screen-ex");
    main.insertAdjacentHTML("beforeend", `<div class="fix">
      <div class="fix-row"><img class="pix" src="${picURL(step.word.pic, 3)}" alt=""><span class="fix-word">${esc(step.word.en)}</span></div>
      <button class="btn" data-act="continue">Verder</button></div>`);
    const n = 1 + Math.floor(Math.random() * 2);
    await sayLumo("wrong" + n, LUMO["wrong" + n]);
    await sayWord(step.word);
  }
}

function showMemory(step) {
  const cards = [];
  step.words.forEach((w) => { cards.push({ id: w.id, kind: "word" }); cards.push({ id: w.id, kind: "pic" }); });
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  round.mem = { cards, open: [], found: new Set(), mistakes: 0, lock: false };
  const first = !instructed.memory;
  render(`${roundTop()}<main class="screen-ex">
    ${instruction("memory")}
    <div class="memgrid">${cards.map((c, k) => `<button class="mcard" data-act="mem" data-k="${k}" aria-label="Kaartje ${k + 1}"><span class="back">?</span><span class="front">${
      c.kind === "word" ? `<span class="mword">${esc(E.WORD_BY_ID[c.id].en)}</span>` : `<img class="pix" src="${picURL(E.WORD_BY_ID[c.id].pic, 3)}" alt="">`
    }</span></button>`).join("")}</div>
  </main>`);
  if (first) sayLumo("memory", LUMO.memory);
}

async function memTap(k, el) {
  const m = round.mem;
  if (m.lock || m.open.includes(k) || m.found.has(m.cards[k].id + m.cards[k].kind)) return;
  el.classList.add("open");
  sfx.tap();
  const c = m.cards[k];
  if (c.kind === "word") sayWord(E.WORD_BY_ID[c.id]);
  m.open.push(k);
  if (m.open.length < 2) return;
  m.lock = true;
  const [a, b] = m.open.map((i) => m.cards[i]);
  const els = m.open.map((i) => app.querySelector(`.mcard[data-k="${i}"]`));
  if (a.id === b.id && a.kind !== b.kind) {
    m.found.add(a.id + a.kind); m.found.add(b.id + b.kind);
    els.forEach((e) => e.classList.add("found"));
    sfx.good();
    await sleep(400);
    if (c.kind !== "word") await sayWord(E.WORD_BY_ID[c.id]);
  } else {
    m.mistakes++;
    await sleep(1100);
    els.forEach((e) => e.classList.remove("open"));
  }
  m.open = [];
  m.lock = false;
  if (m.found.size === m.cards.length) {
    const step = round.steps[round.i];
    const ok = m.mistakes <= 3;
    step.words.forEach((w) => E.recordAnswer(w.id, "memory", ok));
    round.total++;
    if (ok) round.correct++;
    await sleep(600);
    round.i++;
    nextStep();
  }
}

async function endRound() {
  if (round.final) return endFinal();
  const stars = E.starsFor(round.correct, round.total);
  const { trophy } = E.finishRound(stars);
  const lv = E.levelInfo();
  const levelUp = lv.level > S().levelSeen;
  if (levelUp) { S().levelSeen = lv.level; E.save(); }
  const limit = E.dayLimitReached();
  screen = "end";
  render(`${header()}<main class="center screen-end">
    <h2>Ronde klaar!</h2>
    <div class="bigstars">${[0, 1, 2].map((i) => `<span class="bs" style="animation-delay:${0.3 + i * 0.45}s">${starSVG(i < stars)}</span>`).join("")}</div>
    <p class="score">${round.correct} van de ${round.total} juist</p>
    ${levelUp ? `<div class="levelup"><img class="pix" src="${avatarURL(S().avatar, 6, lv.level)}" alt=""><div><b>Nieuw niveau: ${esc(lv.title)}!</b><br>Je figuurtje heeft iets nieuws gekregen.</div></div>` : ""}
    ${trophy ? `<div class="levelup">🏆 <div><b>Weektrofee!</b><br>Vijf dagen geoefend deze week.</div></div>` : ""}
    ${limit ? lumoBubble(LUMO.dayDone, true) : ""}
    <div class="row2">
      ${limit ? "" : round.chapterId ? `<button class="btn big" data-act="start-chapter" data-id="${round.chapterId}">Nog een ronde</button>` : `<button class="btn big" data-act="start">Nog een ronde</button>`}
      <button class="btn ${limit ? "big" : "ghost"}" data-act="home">Klaar voor vandaag</button>
    </div>
  </main>`);
  for (let i = 0; i < stars; i++) setTimeout(() => sfx.star(), 300 + i * 450);
  setTimeout(() => {
    if (levelUp) sayLumo("levelUp", LUMO.levelUp);
    else if (limit) sayLumo("dayDone", LUMO.dayDone);
    else sayLumo("roundDone", LUMO.roundDone);
  }, 300 + stars * 450 + 300);
  round = null;
  syncNow("ronde");
}

async function endFinal() {
  const stars = E.starsFor(round.correct, round.total);
  E.finishRound(stars);
  const res = E.finishFinal(round.chapterId, round.results);
  const id = round.chapterId;
  const c = WORLD.chapters.find((x) => x.id === id);
  const lv = E.levelInfo();
  const levelUp = lv.level > S().levelSeen;
  if (levelUp) { S().levelSeen = lv.level; E.save(); }
  const missed = res.missed.map((w) => E.WORD_BY_ID[w]);
  screen = "end";
  render(`${header()}<main class="center screen-end">
    <h2>${res.passed ? "Thema afgewerkt!" : "Bijna!"}</h2>
    ${res.passed ? `<div class="levelup"><img class="pix" src="${picURL(c.icon, 4)}" alt=""><div><b>🏆 ${esc(c.name)}</b><br>Je kent de woorden van dit thema!</div></div>` : ""}
    <div class="bigstars">${[0, 1, 2].map((i) => `<span class="bs" style="animation-delay:${0.3 + i * 0.45}s">${starSVG(i < stars)}</span>`).join("")}</div>
    <p class="score">${res.correct} van de ${res.total} woorden juist</p>
    ${levelUp ? `<div class="levelup"><img class="pix" src="${avatarURL(S().avatar, 6, lv.level)}" alt=""><div><b>Nieuw niveau: ${esc(lv.title)}!</b></div></div>` : ""}
    ${!res.passed && missed.length ? `<div class="missed"><p>Deze woorden nog even oefenen:</p><div class="stickers">${missed.map((w) => `<button class="sticker" data-act="dict-word" data-id="${w.id}"><img class="pix" src="${picURL(w.pic, 3)}" alt=""><span>${esc(w.en)}</span></button>`).join("")}</div></div>` : ""}
    <div class="row2">
      ${res.passed ? "" : `<button class="btn big" data-act="start-chapter" data-id="${id}">Oefen dit thema</button>`}
      <button class="btn ${res.passed ? "big" : "ghost"}" data-act="home">Terug naar het dorp</button>
    </div>
  </main>`);
  for (let i = 0; i < stars; i++) setTimeout(() => sfx.star(), 300 + i * 450);
  setTimeout(() => sayLumo(res.passed ? "finalPassed" : "finalFailed", res.passed ? LUMO.finalPassed : LUMO.finalFailed), 300 + stars * 450 + 300);
  round = null;
  syncNow("eindronde");
}

// ---------- woordenboek ----------
function showDict() {
  screen = "dict";
  const seen = E.seenWords();
  const byCh = WORLD.chapters.map((c) => {
    const ws = WORDS.filter((w) => w.chapter === c.id);
    const tiles = ws.map((w) => {
      if (!E.isSeen(w.id)) return `<div class="sticker locked"><span>?</span></div>`;
      const known = E.isKnown(w.id);
      return `<button class="sticker ${known ? "known" : ""}" data-act="dict-word" data-id="${w.id}"><img class="pix" src="${picURL(w.pic, 3)}" alt=""><span>${esc(w.en)}</span>${known ? `<i class="kstar">${starSVG(true, true)}</i>` : ""}</button>`;
    }).join("");
    return `<h3>${esc(c.name)} <span class="nl">${esc(c.nl)}</span></h3><div class="stickers">${tiles}</div>`;
  }).join("");
  render(`${header()}<main class="screen-dict">
    <div class="dict-head"><button class="btn ghost" data-act="home">← Terug</button><span>${seen.length} woorden · ${E.knownCount()} gekend</span></div>
    ${seen.length ? lumoBubble(LUMO.dictionary, true) : lumoBubble("Speel een ronde, dan komen hier je eerste woorden!", true)}
    ${byCh}
  </main>`);
}
async function dictWord(id) {
  const w = E.WORD_BY_ID[id];
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="modal-card"><img class="pix" src="${picURL(w.pic, 8)}" alt="">
    <div class="word-big">${esc(w.en)}</div><div class="nlword">${esc(w.nl)}</div>
    <div class="sentence">${esc(w.sentence)}</div>
    <div class="row2"><button class="btn" data-m="again">🔊 Nog eens</button><button class="btn ghost" data-m="close">Sluiten</button></div></div>`;
  document.body.appendChild(m);
  const play = async () => { await sayWord(w); await sleep(300); await saySentence(w); };
  m.addEventListener("click", (e) => {
    const a = e.target.closest("[data-m]");
    if (e.target === m || (a && a.dataset.m === "close")) { stop(); m.remove(); }
    else if (a && a.dataset.m === "again") play();
  });
  play();
}

// ---------- ouderhoek ----------
function showGate(wrong = false) {
  screen = "gate";
  render(`<main class="center screen-gate">
    <h2>Ouderhoek</h2>
    <p>Alleen voor mama en papa. Geef het wachtwoord in.</p>
    <form id="gateform" class="gateform" autocomplete="off">
      <input id="gate" type="password" autocomplete="current-password" aria-label="Wachtwoord">
      ${wrong ? `<p class="err">Dat wachtwoord klopt niet.</p>` : ""}
      <div class="row2"><button class="btn" type="submit">OK</button><button class="btn ghost" type="button" data-act="home">Terug</button></div>
    </form>
  </main>`);
  $("#gateform").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (await E.checkPassword($("#gate").value)) showParent(); else showGate(true);
  });
  $("#gate").focus();
}

function fmtDate(ts) { return ts ? new Date(ts).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" }) : "nog nooit"; }

function snapList() {
  const list = E.snapshots();
  if (!list.length) return `<p class="small">Nog geen momenten om naar terug te gaan. Na de eerste ronde verschijnen ze hier.</p>`;
  const opts = list.map((s) => `<option value="${esc(s.id)}">${esc(fmtDate(s.at))} · ${esc(s.label)} · ${s.seen} geoefend, ${s.known} gekend, ${s.stars} sterren</option>`).join("");
  return `<label>Terug naar <select id="snap">${opts}</select></label>
    <div class="row2"><button class="btn" data-act="restore">Terugzetten naar dit moment</button></div>`;
}

function showParent(note = "") {
  screen = "parent";
  const st = E.parentStats();
  const cfg = syncConfig();
  const wl = (ws) => ws.length ? ws.map((w) => `<li><b>${esc(w.en)}</b> – ${esc(w.nl)}</li>`).join("") : "<li>Nog niets.</li>";
  const tnames = { listen: "Luister & kies", read: "Lees & kies", picword: "Prent & woord", memory: "Memory" };
  render(`<main class="screen-parent">
    <div class="dict-head"><button class="btn ghost" data-act="home">← Terug</button><h2>Ouderhoek</h2></div>
    ${note ? `<p class="note">${esc(note)}</p>` : ""}
    ${syncEnabled() ? "" : `<p class="note warn">Synchronisatie staat uit op dit toestel. De voortgang blijft enkel hier bewaard en gaat niet naar het andere toestel. Plak het token hieronder bij "Synchronisatie met GitHub".</p>`}
    <section class="card"><h3>Voortgang</h3>
      <div class="stats"><div><b>${st.known}</b><span>gekende woorden</span></div><div><b>${st.seen}</b><span>geoefende woorden</span></div>
      <div><b>${st.weekDays}</b><span>dagen deze week</span></div><div><b>${st.weekMinutes}</b><span>minuten deze week</span></div></div>
      <p class="small">Juiste antwoorden per oefening: ${Object.entries(st.byType).map(([t, n]) => `${tnames[t]} ${n}`).join(" · ")}</p>
      <p class="small">Een woord telt als gekend als het op 3 verschillende dagen en in 3 soorten oefeningen juist was.</p>
    </section>
    <section class="card"><h3>Vraag het eens</h3><p class="small">Vraag deze woorden eens terug aan tafel of in de auto:</p><ul>${wl(st.askThese)}</ul></section>
    <section class="card"><h3>Blijven moeilijk</h3><ul>${wl(st.hard)}</ul></section>
    <section class="card"><h3>Instellingen</h3>
      <label>Maximum per dag
        <select id="maxmin">${[10, 15, 20, 25, 30].map((m) => `<option ${S().settings.maxMinutes === m ? "selected" : ""} value="${m}">${m} minuten</option>`).join("")}</select></label>
      <label>Spreeksnelheid voorleesstem (als er geen opname is)
        <input id="rate" type="range" min="0.6" max="1" step="0.05" value="${S().settings.rate}"></label>
      <label class="check"><input id="sfx" type="checkbox" ${S().settings.sfx ? "checked" : ""}> Geluidjes bij antwoorden</label>
      <div class="row2"><button class="btn" data-act="save-settings">Opslaan</button><button class="btn ghost" data-act="edit-avatar">Figuurtje aanpassen</button></div>
    </section>
    <section class="card"><h3>Synchronisatie met GitHub</h3>
      <p class="small">Zo deelt de gsm en de tablet dezelfde voortgang. Plak hier het fine-grained token dat enkel toegang heeft tot <code>${esc(cfg.owner)}/${esc(cfg.repo)}</code>. Het token blijft op dit toestel.</p>
      <label>Token <input id="token" type="password" autocomplete="off" placeholder="${cfg.token ? "•••••• (ingesteld)" : "github_pat_..."}"></label>
      <details><summary>Geavanceerd</summary>
        <label>Eigenaar <input id="owner" value="${esc(cfg.owner)}"></label>
        <label>Repository <input id="repo" value="${esc(cfg.repo)}"></label>
        <label>Bestand <input id="path" value="${esc(cfg.path)}"></label>
      </details>
      <p class="small">Laatste synchronisatie: ${fmtDate(cfg.lastSync)}${cfg.lastError ? ` · <span class="err">${esc(cfg.lastError)}</span>` : ""}</p>
      <div class="row2"><button class="btn" data-act="sync-save">Opslaan en synchroniseren</button>${cfg.token ? `<button class="btn ghost" data-act="sync-forget">Token wissen</button>` : ""}</div>
    </section>
    <section class="card"><h3>Terugzetten</h3>
      <p class="small">Zet de voortgang terug naar het moment vóór een ronde of het begin van een hoofdstuk. Het figuurtje, de instellingen en de speeltijd van vandaag blijven. Ook GitHub en het andere toestel nemen dit over. Terugzetten kan je zelf ook weer terugdraaien.</p>
      ${snapList()}
    </section>
    <section class="card"><h3>Wachtwoord ouderhoek</h3>
      <label>Nieuw wachtwoord <input id="pw1" type="password" autocomplete="new-password"></label>
      <label>Nog eens <input id="pw2" type="password" autocomplete="new-password"></label>
      <div class="row2"><button class="btn ghost" data-act="set-pw">Wachtwoord wijzigen</button></div>
    </section>
    <section class="card"><h3>Helemaal opnieuw beginnen</h3>
      <p class="small">Wist alle woorden, sterren, niveaus en het figuurtje, ook op GitHub en het andere toestel. Instellingen en token blijven. Onder "Terugzetten" kan je dit nog ongedaan maken.</p>
      <div class="row2"><button class="btn danger" data-act="reset">Helemaal opnieuw beginnen</button></div>
    </section>
    <section class="card"><h3>Back-up</h3>
      <div class="row2"><button class="btn ghost" data-act="export">Back-up downloaden</button><label class="btn ghost filebtn">Back-up terugzetten<input id="importfile" type="file" accept="application/json"></label></div>
    </section>
    <p class="small center">Wordtopia · versie 0.1.5 · alle gegevens blijven op dit toestel en in je eigen GitHub</p>
  </main>`);
  $("#importfile").addEventListener("change", importBackup);
}

function confirmBox(text, okLabel) {
  return new Promise((resolve) => {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="modal-card"><p>${esc(text)}</p><div class="row2"><button class="btn danger" data-m="ok">${esc(okLabel)}</button><button class="btn ghost" data-m="no">Annuleren</button></div></div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => {
      const a = e.target.closest("[data-m]");
      if (!a) return;
      m.remove();
      resolve(a.dataset.m === "ok");
    });
  });
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(S(), null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `wordtopia-backup-${E.today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data.words) throw new Error();
    E.replaceState(E.mergeStates(S(), data));
    showParent("Back-up teruggezet en samengevoegd met de huidige voortgang.");
  } catch (_) { showParent("Dit bestand is geen geldige Wordtopia-back-up."); }
}

// ---------- klikken ----------
app.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-act]");
  if (!t || t.disabled) return;
  const act = t.dataset.act;
  switch (act) {
    case "home": round = null; showHome(); break;
    case "to-avatar": showAvatar(); break;
    case "av": draftAvatar[t.dataset.k] = +t.dataset.i; sfx.tap(); showAvatar(screen === "avatar" && $("[data-act=avatar-done]").dataset.parent === "1"); break;
    case "avatar-done": {
      S().avatar = { ...draftAvatar };
      S().nickname = ($("#nick").value || "").trim();
      S().avatarDone = true;
      draftAvatar = null;
      E.save();
      if (t.dataset.parent === "1") showParent("Figuurtje bijgewerkt."); else showHome();
      break;
    }
    case "start": startRound(); break;
    case "chapter": showChapter(t.dataset.id); break;
    case "start-chapter": startRound(t.dataset.id); break;
    case "start-final": startRound(t.dataset.id, true); break;
    case "quit": { stop(); const ch = round && round.chapterId; round = null; ch ? showChapter(ch) : showHome(); break; }
    case "intro-next": stop(); round.introNext(); break;
    case "replay-intro": sayWord(round.introWord); break;
    case "replay-sentence": saySentence(round.introWord); break;
    case "replay-word": sayWord(round.steps[round.i].word); break;
    case "answer": answer(t.dataset.id, t); break;
    case "continue": stop(); round.i++; nextStep(); break;
    case "mem": memTap(+t.dataset.k, t); break;
    case "dict": showDict(); break;
    case "dict-word": dictWord(t.dataset.id); break;
    case "parent": showGate(); break;
    case "save-settings": {
      S().settings.maxMinutes = +$("#maxmin").value;
      S().settings.rate = +$("#rate").value;
      S().settings.sfx = $("#sfx").checked;
      setAudioSettings({ rate: S().settings.rate, sfx: S().settings.sfx });
      E.save();
      showParent("Instellingen opgeslagen.");
      break;
    }
    case "edit-avatar": draftAvatar = { ...S().avatar }; showAvatar(true); break;
    case "sync-save": {
      const tok = $("#token").value.trim();
      saveSyncConfig({ ...(tok ? { token: tok } : {}), owner: $("#owner").value.trim() || "lwbcrbo", repo: $("#repo").value.trim() || "wordtopia-data", path: $("#path").value.trim() || "progress.json" });
      if (!syncEnabled()) return showParent("Plak eerst een token.");
      t.textContent = "Bezig…";
      const r = await syncNow("ouderhoek");
      showParent(r.ok ? "Gesynchroniseerd met GitHub." : `Synchroniseren lukte niet: ${r.error || "geen verbinding"}`);
      break;
    }
    case "sync-forget": saveSyncConfig({ token: "", lastError: "" }); showParent("Token gewist van dit toestel."); break;
    case "export": exportBackup(); break;
    case "restore": {
      const id = $("#snap").value;
      const snap = E.snapshots().find((x) => x.id === id);
      if (!snap) break;
      if (await confirmBox(`Voortgang terugzetten naar ${fmtDate(snap.at)} (${snap.label})? Er wordt eerst een momentopname gemaakt, zodat je dit later kan terugdraaien.`, "Terugzetten")) {
        E.restoreSnapshot(id);
        instructed = {};
        if (syncEnabled()) await syncNow("terugzetten");
        showParent(`Teruggezet naar ${fmtDate(snap.at)}: ${snap.seen} woorden geoefend, ${snap.known} gekend.`);
      }
      break;
    }
    case "set-pw": {
      const a = $("#pw1").value, b = $("#pw2").value;
      if (a.length < 4) { showParent("Kies een wachtwoord van minstens 4 tekens."); break; }
      if (a !== b) { showParent("De twee wachtwoorden zijn niet gelijk."); break; }
      await E.setPassword(a);
      showParent("Wachtwoord gewijzigd. Het geldt na de volgende synchronisatie ook op het andere toestel.");
      break;
    }
    case "reset":
      if (await confirmBox("Helemaal opnieuw beginnen? Dit geldt ook voor GitHub en het andere toestel. Je kan het nog terugdraaien via Terugzetten.", "Opnieuw beginnen")) {
        E.resetProgress();
        instructed = {};
        saveSyncConfig({ lastError: "" });
        if (syncEnabled()) await syncNow("reset");
        showWelcome();
      }
      break;
  }
});
app.addEventListener("keydown", (e) => {
});

// ---------- tijd bijhouden: enkel tijdens rondes en als de app zichtbaar is ----------
setInterval(() => {
  if (screen === "round" && document.visibilityState === "visible") E.addActiveTime(5000);
}, 5000);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { E.save(); syncNow("sluiten"); }
});

E.onSave(() => scheduleSync(60000));

// ---------- opstarten ----------
async function boot() {
  await initAudio({ rate: S().settings.rate, sfx: S().settings.sfx });
  try { await document.fonts.load("16px 'Press Start 2P'"); } catch (_) {}
  clearPicCache();
  if (!S().avatarDone) showWelcome(); else showHome();
  if (syncEnabled()) {
    const r = await syncNow("start");
    if (r.ok && (screen === "home" || screen === "welcome")) {
      if (S().avatarDone) showHome(); else if (screen !== "welcome") showWelcome();
    }
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
boot();

// Voor testen in de console
window.__wordtopia = { E, LEVELS };
