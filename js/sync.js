// Synchronisatie van de voortgang met een privé GitHub-repository.
// Het token staat enkel op dit toestel en wordt nooit mee gesynchroniseerd.
import { state, mergeStates, replaceState } from "./engine.js";

const CFG_KEY = "wordtopia.sync.v1";
const DEFAULTS = { owner: "lwbcrbo", repo: "wordtopia-data", path: "progress.json", token: "", lastSync: 0, lastError: "" };

export function syncConfig() {
  try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(CFG_KEY) || "{}")); }
  catch (_) { return { ...DEFAULTS }; }
}
export function saveSyncConfig(patch) {
  const c = Object.assign(syncConfig(), patch);
  try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (_) {}
  return c;
}
export function syncEnabled() { return !!syncConfig().token; }

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\n/g, ""));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

async function api(method, body) {
  const c = syncConfig();
  const url = `https://api.github.com/repos/${c.owner}/${c.repo}/contents/${c.path}`;
  const r = await fetch(url + (method === "GET" ? `?t=${Date.now()}` : ""), {
    method,
    headers: {
      Authorization: `Bearer ${c.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r;
}

let running = null;
let pending = false;

/** Haalt de online stand op, voegt samen met dit toestel en schrijft terug. */
export function syncNow(reason = "") {
  if (!syncEnabled() || !navigator.onLine) return Promise.resolve({ ok: false, skipped: true });
  if (running) { pending = true; return running; }
  running = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
    try {
      let remote = null, sha;
      const g = await api("GET");
      if (g.status === 200) {
        const j = await g.json();
        sha = j.sha;
        remote = JSON.parse(b64decode(j.content));
      } else if (g.status !== 404) {
        throw new Error(g.status === 401 ? "De sleutel werkt niet meer (verlopen of fout)." : g.status === 403 ? "De sleutel heeft geen schrijfrechten op deze repository." : `GitHub gaf fout ${g.status}.`);
      }
      const merged = mergeStates(state, remote);
      replaceState(merged);
      const p = await api("PUT", {
        message: `Wordtopia voortgang ${new Date().toISOString().slice(0, 16).replace("T", " ")}${reason ? " (" + reason + ")" : ""}`,
        content: b64encode(JSON.stringify(merged, null, 1)),
        ...(sha ? { sha } : {}),
      });
      if (p.status === 409 || p.status === 422) throw new Error("retry");
      if (!p.ok) throw new Error(`Opslaan op GitHub mislukt (fout ${p.status}).`);
      saveSyncConfig({ lastSync: Date.now(), lastError: "" });
      return { ok: true };
    } catch (e) {
      if (e.message === "retry" && attempt < 2) continue;
      saveSyncConfig({ lastError: e.message === "retry" ? "Kon niet opslaan, probeer later opnieuw." : e.message || "Geen verbinding met GitHub." });
      return { ok: false, error: e.message };
    }
    }
  })().finally(() => {
    running = null;
    if (pending) { pending = false; setTimeout(() => syncNow("vervolg"), 500); }
  });
  return running;
}

let timer = null;
/** Na een wijziging: even wachten en dan synchroniseren (bundelt opslagen). */
export function scheduleSync(delayMs = 60000) {
  if (!syncEnabled()) return;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow("auto"), delayMs);
}
