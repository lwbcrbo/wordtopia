// Pixelweergave: prenten (emoji/kleur/cijfer -> 8-bit), Lumo en de avatar.
const OUTLINE = [43, 29, 58]; // donkerpaars kader
const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Zet een kleine canvas om naar "echte" pixels: harde alfa + kader.
function crispify(small) {
  const ctx = small.getContext("2d");
  const { width: w, height: h } = small;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3];
    if (a >= 110) {
      solid[i] = 1;
      // kleuren lichtjes reduceren voor de 8-bit look
      for (let k = 0; k < 3; k++) {
        const v = a < 255 ? Math.min(255, Math.round((d[i * 4 + k] * 255) / a)) : d[i * 4 + k];
        d[i * 4 + k] = Math.round(v / 32) * 32 - (v > 239 ? 1 : 0);
      }
      d[i * 4 + 3] = 255;
    } else {
      d[i * 4 + 3] = 0;
    }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      const n =
        (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) ||
        (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]);
      if (n) {
        d[i * 4] = OUTLINE[0];
        d[i * 4 + 1] = OUTLINE[1];
        d[i * 4 + 2] = OUTLINE[2];
        d[i * 4 + 3] = 255;
      }
    }
  ctx.putImageData(img, 0, 0);
  return small;
}

function drawSplash(ctx, hex) {
  // druipende verfvlek op 24x24: duidelijk "een kleur", geen voorwerp
  const rows = [
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXXXXXX",
    "XXX.XXXXXX.XXXX.XXXX",
    "XXX..XXXX..XXX..XXX.",
    ".XX...XXX...XX...XX.",
    ".XX...XX....XX...XX.",
    ".XX....X....XX....X.",
    "..X.........XX......",
    "............X.......",
    "..X.................",
  ];
  ctx.fillStyle = hex;
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) if (r[x] === "X") ctx.fillRect(x + 2, y + 3, 1, 1);
  });
  // glansje
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  [[4, 5], [5, 5], [6, 5], [4, 6]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
}

function renderSmall(pic) {
  if (pic.color) {
    const c = makeCanvas(24, 24);
    drawSplash(c.getContext("2d"), pic.color);
    return crispify(c);
  }
  if (pic.digit) {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffd23f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = pic.digit.length > 1 ? "8px 'Press Start 2P'" : "16px 'Press Start 2P'";
    ctx.fillText(pic.digit, 12.5, 13);
    return crispify(c);
  }
  const c = makeCanvas(24, 24);
  const ctx = c.getContext("2d");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "19px 'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif";
  ctx.fillText(pic.e, 12, 13);
  return crispify(c);
}

/** Geeft een dataURL van de prent op schaal (nearest neighbour). */
export function picURL(pic, scale = 6) {
  const key = JSON.stringify(pic) + scale;
  if (cache.has(key)) return cache.get(key);
  const small = renderSmall(pic);
  const big = makeCanvas(small.width * scale, small.height * scale);
  const ctx = big.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, big.width, big.height);
  const url = big.toDataURL();
  cache.set(key, url);
  return url;
}

export function clearPicCache() {
  cache.clear();
}

// ---------- Sprites via tekenraster ----------
function gridURL(rows, palette, scale = 6) {
  const h = rows.length, w = rows[0].length;
  const c = makeCanvas(w * scale, h * scale);
  const ctx = c.getContext("2d");
  rows.forEach((r, y) => {
    for (let x = 0; x < w; x++) {
      const col = palette[r[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  return c.toDataURL();
}

// Lumo: een gloeiend sterretje
const LUMO_ROWS = [
  "......oo......",
  ".....oYYo.....",
  ".....oYYo.....",
  "....oYWYYo....",
  "ooooYYYYYYoooo",
  "oYYYYYYYYYYYYo",
  ".oYYkYYYYkYYo.",
  "..oYYYYYYYYo..",
  "...oYpYYpYo...",
  "...oYYmmYYo...",
  "..oYYYooYYYo..",
  "..oYYo..oYYo..",
  ".oYo......oYo.",
  ".oo........oo.",
];
export function lumoURL(scale = 6) {
  return gridURL(LUMO_ROWS, { o: "#5a3a12", Y: "#ffd23f", W: "#fff6c8", k: "#2b1d3a", p: "#ff8fc8", m: "#c2410c" }, scale);
}

// Avatar: 16x20 raster met lagen
export const AVATAR_OPTIONS = {
  skin: ["#ffdbb8", "#f1b98c", "#c98b5b", "#8d5a3b"],
  hairColor: ["#2b1d1a", "#6b3e1f", "#d9a441", "#e86a33", "#9b4fd6", "#ff8fc8"],
  hairStyle: ["kort", "staartjes", "lang", "knot"],
  outfit: ["#e83b3b", "#3b6fe8", "#3cb54a", "#9b4fd6", "#ff8fc8", "#ff8a1f"],
  extra: ["geen", "kroontje", "koptelefoon", "sterretje"],
};

export function defaultAvatar() {
  return { skin: 0, hairColor: 1, hairStyle: 1, outfit: 3, extra: 0 };
}

export function avatarURL(a, scale = 6, costumeLevel = 1) {
  const W = 16, H = 20;
  const g = Array.from({ length: H }, () => Array(W).fill("."));
  const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  // hoofd
  rect(5, 4, 10, 9, "S");
  rect(4, 5, 11, 8, "S");
  // ogen + mond
  set(6, 6, "k"); set(9, 6, "k"); set(6, 7, "w"); set(9, 7, "w");
  set(7, 8, "m"); set(8, 8, "m");
  set(5, 8, "p"); set(10, 8, "p");
  // haar
  const hs = AVATAR_OPTIONS.hairStyle[a.hairStyle];
  rect(5, 2, 10, 3, "H"); rect(4, 3, 11, 4, "H"); set(4, 5, "H"); set(11, 5, "H");
  if (hs === "staartjes") { rect(2, 4, 3, 7, "H"); rect(12, 4, 13, 7, "H"); set(3, 8, "H"); set(12, 8, "H"); }
  if (hs === "lang") { rect(3, 5, 4, 11, "H"); rect(11, 5, 12, 11, "H"); }
  if (hs === "knot") { rect(6, 0, 9, 1, "H"); }
  // lichaam
  rect(5, 10, 10, 15, "O"); rect(4, 11, 11, 14, "O");
  rect(3, 11, 3, 13, "S"); rect(12, 11, 12, 13, "S");
  if (costumeLevel >= 2) { set(7, 11, "y"); set(8, 11, "y"); } // badge
  if (costumeLevel >= 3) { rect(4, 15, 11, 15, "y"); } // riem
  if (costumeLevel >= 4) { set(2, 10, "c"); rect(1, 11, 2, 15, "c"); rect(13, 11, 14, 15, "c"); set(13, 10, "c"); } // cape
  // benen + schoenen
  rect(5, 16, 6, 17, "L"); rect(9, 16, 10, 17, "L");
  rect(4, 18, 6, 18, "B"); rect(9, 18, 11, 18, "B");
  // extra
  const ex = AVATAR_OPTIONS.extra[a.extra];
  if (ex === "kroontje") { set(5, 1, "y"); set(7, 0, "y"); set(8, 0, "y"); set(10, 1, "y"); rect(5, 1, 10, 1, "y"); }
  if (ex === "koptelefoon") { rect(4, 1, 11, 1, "g"); rect(3, 5, 3, 7, "g"); rect(12, 5, 12, 7, "g"); }
  if (ex === "sterretje") { set(12, 2, "y"); set(11, 3, "y"); set(12, 3, "y"); set(13, 3, "y"); set(12, 4, "y"); }
  // kader
  const rows = g.map((r) => r.join(""));
  const outlined = rows.map((r, y) =>
    r.split("").map((ch, x) => {
      if (ch !== ".") return ch;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => rows[y + dy] && rows[y + dy][x + dx] && rows[y + dy][x + dx] !== ".");
      return nb ? "o" : ".";
    }).join("")
  );
  const pal = {
    o: "#2b1d3a", S: AVATAR_OPTIONS.skin[a.skin], H: AVATAR_OPTIONS.hairColor[a.hairColor],
    O: AVATAR_OPTIONS.outfit[a.outfit], k: "#2b1d3a", w: "#ffffff", m: "#c2410c", p: "#ff9fb0",
    L: "#3a3550", B: "#5a3a12", y: "#ffd23f", g: "#555a70", c: "#d6336c",
  };
  return gridURL(outlined, pal, scale);
}

export function starSVG(filled, gold = false) {
  const fill = filled ? (gold ? "#ffb000" : "#ffd23f") : "#4a3f6b";
  return `<svg viewBox="0 0 9 9" class="star" shape-rendering="crispEdges" aria-hidden="true"><path fill="#2b1d3a" d="M4 0h1v2h1v1h3v1H8v1H7v2h1v2H7V8H6V7H3v1H2v1H1V7h1V5H1V4H0V3h3V2h1z"/><path fill="${fill}" d="M4 1h1v2h1v1h2v0H7v1H6v2h1v1H6V7H3v1H2V7h1V5H2V4H1V3h2V2h1z"/></svg>`;
}
