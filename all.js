
"use strict";
/* ============================================================
   MO GAMAL — Caption Studio (rebuild, Dec 2026)
   One screen: video in the middle, styles left, style editor right,
   captions typed at the bottom. Everything redraws on the video.
   ============================================================ */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEFAULT_WORKER = "https://misty-king-9910.gemyfelfel.workers.dev";

/* ---------- worker / session ---------- */
function workerUrl() {
  try { const v = (localStorage.getItem("ais.workerUrl.v1") || "").trim(); return (v || DEFAULT_WORKER).replace(/\/+$/, ""); }
  catch { return DEFAULT_WORKER; }
}
function getToken() { try { return localStorage.getItem("ais.token.v1") || ""; } catch { return ""; } }
function setToken(t) { try { t ? localStorage.setItem("ais.token.v1", t) : localStorage.removeItem("ais.token.v1"); } catch {} }
function authHeaders(extra) {
  const h = Object.assign({}, extra || {});
  const t = getToken();
  if (t) h.authorization = "Bearer " + t;
  try { const a = localStorage.getItem("ais.acct.v1") || ""; if (a) h["x-account"] = a; } catch {}
  return h;
}
class NeedAuth extends Error {}
class Quota extends Error {}
async function api(path, body, opts) {
  const r = await fetch(workerUrl() + path, {
    method: "POST",
    headers: authHeaders({ "content-type": "application/json" }),
    body: JSON.stringify(body || {}),
    signal: opts && opts.signal
  });
  if (r.status === 401) { setToken(""); throw new NeedAuth("session"); }
  let j = null; try { j = await r.json(); } catch {}
  if (r.status === 429) {
    const code = (j && j.error) || "cap";
    if (code === "gap") { const g = new Error("gap"); g.gap = Number((j && j.retry_after) || 6); throw g; }
    const e = new Quota(code); e.detail = j; throw e;
  }
  if (!r.ok) throw new Error((j && (j.error || j.message)) || ("HTTP " + r.status));
  return j;
}

/* ---------- small ui helpers ---------- */
let toastTimer = 0;
function toast(msg, ms) {
  const box = $("toast").firstElementChild;
  box.textContent = msg; box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("on"), ms || 3200);
}
function job(text, pct) {
  const w = $("job");
  if (text == null) { w.classList.remove("on"); return; }
  w.classList.add("on");
  $("jobTxt").textContent = text;
  $("jobBar").style.width = clamp(pct || 0, 0, 100) + "%";
}
function fmt(t) {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
function fmtSrt(t) {
  t = Math.max(0, t || 0);
  const h = Math.floor(t / 3600), m = Math.floor((t - h * 3600) / 60), s = Math.floor(t - h * 3600 - m * 60);
  const ms = Math.round((t - Math.floor(t)) * 1000);
  const p = (n, k) => String(n).padStart(k, "0");
  return p(h, 2) + ":" + p(m, 2) + ":" + p(s, 2) + "," + p(ms, 3);
}
function parseTime(str) {
  const v = String(str || "").trim().replace(",", ".");
  if (!v) return 0;
  const parts = v.split(":").map(Number);
  if (parts.some((n) => !isFinite(n))) return 0;
  let sec = 0;
  for (const p of parts) sec = sec * 60 + p;
  return Math.max(0, sec);
}
function uid() { return "c" + Math.random().toString(36).slice(2, 9); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

/* ---------- project state ---------- */
const STORE_KEY = "mgcap.project.v2";
const state = {
  videoURL: "", videoName: "", duration: 0, hasVideo: false,
  caps: [], sel: null, style: null, playing: false,
  busy: false, cancel: false, dirty: true, time: 0
};

function saveProject() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      v: 2, name: state.videoName, duration: state.duration,
      style: state.style, caps: state.caps, sel: state.sel, styleEdits: state.styleEdits, at: Date.now()
    }));
  } catch {}
}
function loadProject() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || p.v !== 2 || !Array.isArray(p.caps)) return null;
    return p;
  } catch { return null; }
}

;

/* ============================================================
   Styles + canvas renderer
   ============================================================ */
const EASE = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outBack: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  outElastic: (t) => t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1,
  outBounce: (t) => { const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375; },
  inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
};
const ANIMS = [
  ["pop", "بوب"], ["wordPop", "كلمة كلمة"], ["karaoke", "كاريوكي"], ["zoom", "زوم"],
  ["slideUp", "من تحت"], ["slideSide", "من الجنب"], ["rotate", "لفّة"], ["blur", "بلور"],
  ["type", "كتابة"], ["wave", "موجة"], ["shake", "رجّة"], ["fade", "ظهور"],
  ["bounce", "نطة"], ["reveal", "كشف"]
];
const BASE = {
  font: "Cairo", weight: 900, size: 62, color: "#ffffff", hl: "#FFD400",
  stroke: "#000000", strokeW: 8, shadow: 18, shadowColor: "#000000", glow: 0,
  bg: "none", bgColor: "#000000", bgAlpha: 0.62, bgPad: 18, radius: 16,
  anim: "pop", dur: 0.42, easing: "outBack", stagger: 0.55,
  y: 0.8, maxW: 0.86, lineGap: 1.18, wordSpace: 1.0, grad: 0, gradColor: "#FF7A00", align: "center",
  italic: false, rotate: 0
};
const STYLES = [
  { id: "kw", name: "كلمة كلمة", tag: "ترند", anim: "wordPop", font: "Cairo", weight: 900, size: 66, strokeW: 10, hl: "#FFD400", dur: 0.3, stagger: 0.5 },
  { id: "hormozi", name: "هيرموزي", tag: "ترند", anim: "karaoke", font: "Tajawal", weight: 900, size: 70, strokeW: 12, hl: "#FFE03D", dur: 0.3 },
  { id: "karo", name: "كاريوكي", tag: "ترند", anim: "karaoke", font: "Almarai", weight: 800, size: 60, strokeW: 8, hl: "#7CF6C7" },
  { id: "neon", name: "نيون", tag: "ترند", anim: "pop", font: "Noto Kufi Arabic", weight: 700, size: 58, color: "#C9FBFF", glow: 26, strokeW: 0, hl: "#00E5FF" },
  { id: "box", name: "بوكس أسود", anim: "pop", font: "Cairo", weight: 800, size: 54, bg: "pill", bgAlpha: 0.78, strokeW: 0, radius: 14 },
  { id: "outline", name: "أوت لاين", anim: "zoom", font: "Tajawal", weight: 900, size: 64, color: "transparent", stroke: "#ffffff", strokeW: 6 },
  { id: "grad", name: "تدرّج", anim: "slideUp", font: "Almarai", weight: 800, size: 62, grad: 1, gradColor: "#FF4D9D", strokeW: 6 },
  { id: "marker", name: "قلم ماركر", anim: "slideSide", font: "Marhey", weight: 700, size: 58, color: "#FFF3B0", strokeW: 0, shadow: 8, easing: "outCubic" },
  { id: "cine", name: "سينمائي", anim: "fade", font: "Amiri", weight: 700, size: 52, strokeW: 3, shadow: 12, lineGap: 1.3, y: 0.84, dur: 0.9, easing: "outCubic" },
  { id: "popart", name: "بوب آرت", anim: "rotate", font: "Baloo Bhaijaan 2", weight: 800, size: 62, strokeW: 10, shadowColor: "#FF2D55", shadow: 14, hl: "#FF2D55" },
  { id: "type", name: "سكرول", anim: "type", font: "Readex Pro", weight: 700, size: 50, strokeW: 0, bg: "block", bgAlpha: 0.7, dur: 0.7 },
  { id: "punch", name: "زوم بانش", tag: "ترند", anim: "zoom", font: "Changa", weight: 800, size: 74, strokeW: 10, hl: "#FFD400" },
  { id: "wave", name: "موجة", anim: "wave", font: "Rubik", weight: 700, size: 58, strokeW: 8 },
  { id: "blur", name: "بلور", anim: "blur", font: "Alexandria", weight: 700, size: 56, strokeW: 4 },
  { id: "sleek", name: "شيك", anim: "slideUp", font: "IBM Plex Sans Arabic", weight: 700, size: 46, strokeW: 0, bg: "pill", bgAlpha: 0.55, radius: 999, shadow: 10 },
  { id: "fire", name: "نار", tag: "ترند", anim: "shake", font: "Lalezar", weight: 400, size: 68, grad: 1, gradColor: "#FFC300", glow: 18, strokeW: 8 }
];
const FONTS = ["Cairo", "Tajawal", "Almarai", "Changa", "El Messiri", "Amiri", "Reem Kufi",
  "Noto Kufi Arabic", "Noto Naskh Arabic", "Rubik", "Alexandria", "Readex Pro",
  "IBM Plex Sans Arabic", "Mada", "Baloo Bhaijaan 2", "Lalezar", "Rakkas", "Marhey",
  "Aref Ruqaa", "Kufam", "Markazi Text"];
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function makeStyle(src) { return Object.assign({}, BASE, src || {}); }
function fontStr(S, fs) {
  const fam = /[^A-Za-z0-9]/.test(S.font) || S.font.includes(" ") ? '"' + S.font + '"' : S.font;
  return (S.italic ? "italic " : "") + (S.weight || 700) + " " + Math.max(6, fs) + "px " + fam + ', "Cairo", "Segoe UI", Tahoma, sans-serif';
}

/* split a caption into words, each with its own time slice */
function wordTimes(cap) {
  const words = String(cap.text || "").split(/\s+/).filter(Boolean);
  const total = words.reduce((a, w) => a + w.length + 1, 0) || 1;
  let t = cap.start;
  const span = Math.max(0.12, cap.end - cap.start);
  return words.map((w) => {
    const d = ((w.length + 1) / total) * span;
    const o = { text: w, start: t, end: t + d };
    t += d;
    return o;
  });
}

/* wrap words into lines that fit maxW */
function layoutLines(ctx, cap, S, fs, maxW) {
  ctx.font = fontStr(S, fs);
  const space = ctx.measureText(" ").width * (S.wordSpace || 1);
  const words = String(cap.text || "").split(/\s+/).filter(Boolean);
  const lines = []; let cur = { items: [], w: 0 };
  words.forEach((w, idx) => {
    const ww = ctx.measureText(w).width;
    if (cur.items.length && cur.w + space + ww > maxW) { lines.push(cur); cur = { items: [], w: 0 }; }
    cur.w += (cur.items.length ? space : 0) + ww;
    cur.items.push({ t: w, w: ww, idx });
  });
  if (cur.items.length) lines.push(cur);
  return { lines, space };
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* the main painter: draws one caption at time t into ctx (W x H) */
function drawCaption(ctx, cap, t, S, W, H) {
  if (!cap || !String(cap.text || "").trim()) return;
  const k = H / 1080;                       // scale from 1080p reference
  const fs = (S.size || 60) * k;
  const maxW = (S.maxW || 0.86) * W;
  const { lines, space } = layoutLines(ctx, cap, S, fs, maxW);
  if (!lines.length) return;
  const lineH = fs * (S.lineGap || 1.2);
  const blockH = lines.length * lineH;
  const cx = W / 2;
  const cy = clamp(S.y || 0.8, 0.08, 0.95) * H;
  const top = cy - blockH / 2;
  const rtl = ARABIC_RE.test(cap.text);
  const inDur = Math.max(0.08, (S.dur || 0.4));
  const p = clamp((t - cap.start) / inDur, 0, 1);
  const e = (EASE[S.easing] || EASE.outCubic)(p);
  const wt = wordTimes(cap);

  let alpha = 1, sx = 1, sy = 1, dx = 0, dy = 0, rot = 0, blurPx = 0, clipY = null;
  const anim = S.anim || "pop";
  switch (anim) {
    case "pop": sx = sy = 0.55 + 0.45 * e; alpha = clamp(p * 2.4, 0, 1); break;
    case "zoom": sx = sy = 1.34 - 0.34 * e; alpha = clamp(p * 2.6, 0, 1); break;
    case "slideUp": dy = (1 - e) * fs * 1.1; alpha = clamp(p * 1.8, 0, 1); break;
    case "slideSide": dx = (1 - e) * W * 0.055 * (rtl ? -1 : 1); alpha = clamp(p * 1.8, 0, 1); break;
    case "rotate": rot = (1 - e) * -0.16 * (rtl ? -1 : 1); sx = sy = 0.82 + 0.18 * e; alpha = clamp(p * 1.8, 0, 1); break;
    case "blur": blurPx = (1 - e) * 16 * k * 1.4; alpha = clamp(p * 1.6, 0, 1); break;
    case "shake": dx = Math.sin(p * 34) * (1 - p) * fs * 0.28; alpha = clamp(p * 3, 0, 1); break;
    case "bounce": { const b = EASE.outBounce(p); sy = 0.4 + 0.6 * b; sx = 0.85 + 0.15 * b; alpha = clamp(p * 3, 0, 1); break; }
    case "wave": dy = Math.sin((t - cap.start) * 5.2) * fs * 0.07; break;
    case "reveal": clipY = (1 - e) * blockH; break;
    case "fade": alpha = e; break;
    default: break;
  }

  ctx.save();
  if (blurPx > 0.2) ctx.filter = "blur(" + blurPx.toFixed(2) + "px)";
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx + dx, cy + dy);
  ctx.scale(sx, sy);
  if (rot) ctx.rotate(rot);
  if (S.rotate) ctx.rotate(S.rotate);
  ctx.translate(-cx, -cy);

  /* background behind the whole block */
  if (S.bg === "block") {
    const bw = Math.min(maxW, Math.max(...lines.map((l) => l.w))) + fs * 0.7;
    const bh = blockH + fs * 0.45;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1) * (S.bgAlpha || 0.6);
    ctx.fillStyle = S.bgColor || "#000";
    roundRect(ctx, cx - bw / 2, top - fs * 0.24, bw, bh, (S.radius || 16) * k);
    ctx.fill();
    ctx.restore();
  }

  /* gradient fill */
  let fill = S.color;
  if (S.grad) {
    const g = ctx.createLinearGradient(cx - maxW / 2, cy - blockH / 2, cx + maxW / 2, cy + blockH / 2);
    g.addColorStop(0, S.color && S.color !== "transparent" ? S.color : "#ffffff");
    g.addColorStop(1, S.gradColor || "#FF7A00");
    fill = g;
  }

  if (clipY != null) { ctx.beginPath(); ctx.rect(cx - W, top - lineH, W * 2, blockH + lineH - clipY); ctx.clip(); }

  const strokeW = (S.strokeW || 0) * k;
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const baseline = top + li * lineH + fs * 0.82;
    const half = maxW / 2;
    let x;
    if (S.align === "start") x = rtl ? cx + half : cx - half;
    else if (S.align === "end") x = rtl ? cx - half + line.w : cx + half - line.w;
    else x = rtl ? cx + line.w / 2 : cx - line.w / 2;
    if (S.bg === "pill") {
      const pw = line.w + fs * 0.55, ph = fs * 1.34;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1) * (S.bgAlpha || 0.6);
      ctx.fillStyle = S.bgColor || "#000";
      roundRect(ctx, cx - pw / 2, baseline - fs * 1.06, pw, ph, (S.radius || 16) * k);
      ctx.fill();
      ctx.restore();
    }
    for (const it of line.items) {
      const wx = rtl ? x - it.w : x;
      x = rtl ? wx - space : wx + it.w + space;
      /* per word animation */
      let wAlpha = 1, wScale = 1, wDy = 0, wColor = fill, wX = wx;
      const wi = it.idx;
      const w = wt[wi];
      if (anim === "wordPop") {
        const t0 = cap.start + (wi / Math.max(1, wt.length)) * Math.max(0.05, (cap.end - cap.start) * (S.stagger || 0.5));
        const pp = clamp((t - t0) / Math.max(0.08, inDur), 0, 1);
        const ee = (EASE[S.easing] || EASE.outBack)(pp);
        wScale = 0.5 + 0.5 * ee; wAlpha = clamp(pp * 3, 0, 1);
        wDy = (1 - ee) * fs * 0.25;
        if (pp < 1) wColor = fill;
      } else if (anim === "karaoke" && w) {
        const active = t >= w.start && t < w.end;
        const done = t >= w.end;
        wColor = active ? (S.hl || "#FFD400") : done ? fill : withAlpha(S.color && S.color !== "transparent" ? S.color : "#ffffff", 0.72);
        wScale = active ? 1.06 : 1;
      } else if (anim === "type") {
        const totalChars = wt.reduce((a, q) => a + q.text.length, 0);
        const doneChars = wt.slice(0, wi).reduce((a, q) => a + q.text.length, 0);
        const shown = clamp(((t - cap.start) / Math.max(0.1, (cap.end - cap.start) * 0.75)) * totalChars - doneChars, 0, it.t.length);
        const part = it.t.slice(0, Math.floor(shown));
        if (!part) continue;
        ctx.save(); ctx.translate(wX + (rtl ? it.w : 0), baseline + wDy); ctx.scale(wScale, wScale);
        ctx.font = fontStr(S, fs);
        ctx.direction = rtl ? "rtl" : "ltr";
        ctx.textAlign = rtl ? "right" : "left";
        ctx.fillStyle = wColor; ctx.strokeStyle = S.stroke; ctx.lineWidth = strokeW;
        if (strokeW) ctx.strokeText(part, 0, 0);
        ctx.fillText(part, 0, 0);
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1) * wAlpha;
      ctx.translate(wX + (rtl ? it.w : 0), baseline + wDy);
      ctx.scale(wScale, wScale);
      ctx.font = fontStr(S, fs);
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.textAlign = rtl ? "right" : "left";
      ctx.textBaseline = "alphabetic";
      if (S.shadow) { ctx.shadowColor = S.shadowColor || "#000"; ctx.shadowBlur = S.shadow * k; ctx.shadowOffsetY = (S.shadow * 0.25) * k; }
      if (S.glow) { ctx.shadowColor = S.hl || "#fff"; ctx.shadowBlur = S.glow * k; }
      if (strokeW > 0) { ctx.strokeStyle = S.stroke; ctx.lineWidth = strokeW; ctx.lineJoin = "round"; ctx.miterLimit = 2; ctx.strokeText(it.t, 0, 0); }
      ctx.fillStyle = wColor;
      ctx.fillText(it.t, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

function withAlpha(color, a) {
  if (!color || color === "transparent") return "rgba(255,255,255," + a + ")";
  if (color.startsWith("#")) {
    const h = color.slice(1);
    const n = h.length === 3 ? h.split("").map((c) => parseInt(c + c, 16)) : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    return "rgba(" + n[0] + "," + n[1] + "," + n[2] + "," + a + ")";
  }
  return color;
}

;

/* ============================================================
   UI build: style cards, fonts, properties, chips
   ============================================================ */
const vid = $("vid"), ov = $("ov"), octx = ov.getContext("2d");
let previewCanvases = [];

function buildStyleGrid() {
  const grid = $("styleGrid");
  grid.innerHTML = "";
  previewCanvases = [];
  for (const st of STYLES) {
    const card = document.createElement("button");
    card.className = "scard" + (state.style && state.style.id === st.id ? " on" : "");
    card.dataset.id = st.id;
    card.innerHTML = (st.tag ? '<span class="tag">' + esc(st.tag) + "</span>" : "") +
      '<canvas width="200" height="104"></canvas><b>' + esc(st.name) + "</b>";
    card.addEventListener("click", () => pickStyle(st.id));
    grid.appendChild(card);
    const ps = makeStyle(st);
    ps.size = Math.round(215 + (st.size || 60) * 0.7);
    ps.maxW = 0.92; ps.y = 0.52;
    previewCanvases.push({ cv: card.querySelector("canvas"), style: ps, id: st.id });
  }
}
function pickStyle(id) {
  const st = STYLES.find((s) => s.id === id);
  if (!st) return;
  const keepY = state.style ? state.style.y : BASE.y;
  const mine = (state.styleEdits && state.styleEdits[id]) || null;
  state.style = makeStyle(mine ? Object.assign({}, st, mine) : st);
  state.style.y = keepY;
  document.querySelectorAll(".scard").forEach((c) => c.classList.toggle("on", c.dataset.id === id));
  $("styleName").textContent = st.name;
  buildProps();
  drawStage(true); saveProject();
}
function buildFontList() {
  const list = $("fontList");
  list.innerHTML = "";
  for (const f of FONTS) {
    const row = document.createElement("div");
    row.className = "frow" + (state.style && state.style.font === f ? " on" : "");
    row.dataset.font = f;
    row.innerHTML = '<span style="font-family:\'' + f + '\',Cairo,sans-serif">كابشن</span><i>' + esc(f) + "</i>";
    row.addEventListener("click", () => {
      state.style.font = f;
      document.querySelectorAll(".frow").forEach((r) => r.classList.toggle("on", r.dataset.font === f));
      syncProps(); drawStage(true); saveProject();
    });
    list.appendChild(row);
  }
}

/* ---------- properties panel ---------- */
function ctlRow(label, node, value) {
  const row = document.createElement("div");
  row.className = "ctl";
  const l = document.createElement("label"); l.textContent = label;
  row.appendChild(l); row.appendChild(node);
  if (value !== undefined) { const v = document.createElement("span"); v.className = "val"; v.textContent = value; row.appendChild(v); }
  return row;
}
function mkRange(min, max, step, val, onInput) {
  const r = document.createElement("input");
  r.type = "range"; r.min = min; r.max = max; r.step = step; r.value = val;
  r.addEventListener("input", () => onInput(parseFloat(r.value), r));
  return r;
}
function mkSelect(opts, val, onChange) {
  const s = document.createElement("select");
  for (const o of opts) {
    const op = document.createElement("option");
    op.value = Array.isArray(o) ? o[0] : o; op.textContent = Array.isArray(o) ? o[1] : o;
    s.appendChild(op);
  }
  s.value = val;
  s.addEventListener("change", () => onChange(s.value));
  return s;
}
function sec(t) { const d = document.createElement("div"); d.className = "sec"; d.textContent = t; return d; }
function swatchRow(target, onPick) {
  const wrap = document.createElement("div"); wrap.className = "swatches";
  const colors = ["#ffffff", "#FFD400", "#00E5FF", "#FF4D9D", "#FF7A00", "#B15CFF"];
  for (const c of colors) {
    const b = document.createElement("button");
    b.className = "sw" + (target === c ? " on" : "");
    b.style.background = c; b.title = c;
    b.addEventListener("click", () => { onPick(c); wrap.querySelectorAll(".sw").forEach((x) => x.classList.remove("on")); b.classList.add("on"); });
    wrap.appendChild(b);
  }
  return wrap;
}
let propRefs = {};
function dualRow(a, b) {
  const d = document.createElement("div");
  d.className = "dual";
  d.appendChild(a); d.appendChild(b);
  return d;
}
function buildProps() {
  const p = $("props"); p.innerHTML = ""; propRefs = {};
  const S = state.style;
  const upd = () => {
    if (!state.styleEdits) state.styleEdits = {};
    state.styleEdits[S.id] = Object.assign({}, S);
    drawStage(); saveProject();
  };
  const more = document.createElement("div");
  more.style.display = "none";

  p.appendChild(sec("الحركة"));
  p.appendChild(ctlRow("الحركة", mkSelect(ANIMS, S.anim, (v) => { S.anim = v; upd(); })));
  const rDur = mkRange(0.08, 1.6, 0.02, S.dur, (v, el) => { S.dur = v; el.parentNode.querySelector(".val").textContent = v.toFixed(2); upd(); });
  const cEas = ctlRow("النعومة", mkSelect([["outBack", "أوفرباك"], ["outCubic", "ناعم"], ["outQuint", "سريع"], ["outElastic", "مطاطي"], ["outBounce", "نطة"], ["inOutCubic", "داخل/خارج"], ["linear", "مستقيم"]], S.easing, (v) => { S.easing = v; upd(); }));
  p.appendChild(dualRow(ctlRow("المدة", rDur, S.dur.toFixed(2)), cEas));

  p.appendChild(sec("الخط"));
  p.appendChild(ctlRow("الخط", mkSelect(FONTS, S.font, (v) => { S.font = v; document.querySelectorAll(".frow").forEach((r) => r.classList.toggle("on", r.dataset.font === v)); upd(); })));
  const cW = ctlRow("السُمك", mkSelect([["400", "عادي"], ["700", "عريض"], ["800", "أعرض"], ["900", "أسمن"]], String(S.weight), (v) => { S.weight = +v; upd(); }));
  const rSize = mkRange(22, 140, 1, S.size, (v, el) => { S.size = v; el.parentNode.querySelector(".val").textContent = v; upd(); });
  p.appendChild(dualRow(cW, ctlRow("الحجم", rSize, S.size)));

  p.appendChild(sec("الألوان والتأثير"));
  const cText = document.createElement("input"); cText.type = "color"; cText.value = S.color === "transparent" ? "#ffffff" : S.color;
  cText.addEventListener("input", () => { S.color = cText.value; upd(); });
  const colorRow = document.createElement("div"); colorRow.className = "ctl";
  const colorLb = document.createElement("label"); colorLb.textContent = "لون النص";
  colorRow.appendChild(colorLb); colorRow.appendChild(cText);
  colorRow.appendChild(swatchRow(S.color, (c) => { S.color = c; cText.value = c; upd(); }));
  p.appendChild(colorRow);
  const cHl = document.createElement("input"); cHl.type = "color"; cHl.value = S.hl;
  cHl.addEventListener("input", () => { S.hl = cHl.value; upd(); });
  const cSt = document.createElement("input"); cSt.type = "color"; cSt.value = S.stroke;
  cSt.addEventListener("input", () => { S.stroke = cSt.value; upd(); });
  p.appendChild(dualRow(ctlRow("التمييز", cHl), ctlRow("الحدود", cSt)));
  const rStroke = mkRange(0, 24, 1, S.strokeW, (v, el) => { S.strokeW = v; el.parentNode.querySelector(".val").textContent = v; upd(); });
  const rShadow = mkRange(0, 40, 1, S.shadow, (v, el) => { S.shadow = v; el.parentNode.querySelector(".val").textContent = v; upd(); });
  p.appendChild(dualRow(ctlRow("سُمك الحدود", rStroke, S.strokeW), ctlRow("الظل", rShadow, S.shadow)));

  p.appendChild(sec("الموضع"));
  const segs = document.createElement("div"); segs.className = "segs";
  [["فوق", 0.2], ["وسط", 0.5], ["تحت", 0.8]].forEach(([t, y]) => {
    const b = document.createElement("div"); b.className = "seg" + (Math.abs(S.y - y) < 0.06 ? " on" : ""); b.textContent = t;
    b.addEventListener("click", () => { S.y = y; segs.querySelectorAll(".seg").forEach((x) => x.classList.remove("on")); b.classList.add("on"); upd(); });
    segs.appendChild(b);
  });
  const yRow = document.createElement("div"); yRow.className = "ctl"; yRow.appendChild(segs);
  const al = document.createElement("div"); al.className = "segs";
  [["يمين", "start"], ["وسط", "center"], ["شمال", "end"]].forEach(([t, v]) => {
    const b = document.createElement("div"); b.className = "seg" + ((S.align || "center") === v ? " on" : ""); b.textContent = t;
    b.addEventListener("click", () => { S.align = v; al.querySelectorAll(".seg").forEach((x) => x.classList.remove("on")); b.classList.add("on"); upd(); });
    al.appendChild(b);
  });
  const alRow = document.createElement("div"); alRow.className = "ctl"; alRow.appendChild(al);
  p.appendChild(dualRow(yRow, alRow));
  const rY = mkRange(0.05, 0.95, 0.01, S.y, (v, el) => { S.y = v; el.parentNode.querySelector(".val").textContent = Math.round(v * 100) + "%"; upd(); });
  const rW = mkRange(0.3, 1, 0.02, S.maxW, (v, el) => { S.maxW = v; el.parentNode.querySelector(".val").textContent = Math.round(v * 100) + "%"; upd(); });
  p.appendChild(dualRow(ctlRow("ارتفاع", rY, Math.round(S.y * 100) + "%"), ctlRow("عرض", rW, Math.round(S.maxW * 100) + "%")));

  /* --- secondary controls, folded away so nothing important sits below the fold --- */
  const rStag = mkRange(0, 1, 0.05, S.stagger, (v, el) => { S.stagger = v; el.parentNode.querySelector(".val").textContent = Math.round(v * 100) + "%"; upd(); });
  more.appendChild(ctlRow("تعاقب الكلمات", rStag, Math.round(S.stagger * 100) + "%"));
  const rGap = mkRange(1, 1.7, 0.02, S.lineGap, (v, el) => { S.lineGap = v; el.parentNode.querySelector(".val").textContent = v.toFixed(2); upd(); });
  more.appendChild(ctlRow("تباعد السطور", rGap, S.lineGap.toFixed(2)));
  const rGlow = mkRange(0, 40, 1, S.glow, (v, el) => { S.glow = v; el.parentNode.querySelector(".val").textContent = v; upd(); });
  const cBg = ctlRow("الخلفية", mkSelect([["none", "مفيش"], ["pill", "سطر"], ["block", "بلوك"]], S.bg, (v) => { S.bg = v; upd(); }));
  more.appendChild(dualRow(cBg, ctlRow("لمعة", rGlow, S.glow)));
  const rBgA = mkRange(0, 1, 0.02, S.bgAlpha, (v, el) => { S.bgAlpha = v; el.parentNode.querySelector(".val").textContent = Math.round(v * 100) + "%"; upd(); });
  more.appendChild(ctlRow("شفافية الخلفية", rBgA, Math.round(S.bgAlpha * 100) + "%"));

  const tog = document.createElement("div");
  tog.className = "sec"; tog.style.cursor = "pointer"; tog.style.marginTop = "2px";
  if (state.moreOpen) { more.style.display = "block"; tog.textContent = "أقل ▴"; } else tog.textContent = "المزيد ▾";
  tog.addEventListener("click", () => {
    state.moreOpen = more.style.display === "none";
    more.style.display = state.moreOpen ? "block" : "none";
    tog.textContent = state.moreOpen ? "أقل ▴" : "المزيد ▾";
  });
  p.appendChild(tog);
  p.appendChild(more);
}

function syncProps() { buildProps(); }

/* ---------- chips (caption list) ---------- */
function renderChips() {
  const box = $("chips");
  box.innerHTML = "";
  const add = document.createElement("div");
  add.className = "chip add"; add.textContent = "+ كابشن جديد";
  add.addEventListener("click", () => addCaption());
  box.appendChild(add);
  const t = vid.currentTime || 0;
  for (const c of state.caps) {
    const el = document.createElement("div");
    const live = t >= c.start && t < c.end;
    el.className = "chip" + (state.sel === c.id ? " on" : "") + (live ? " live" : "");
    el.innerHTML = "<b>" + esc(c.text || "(فاضي)") + "</b><i>" + fmt(c.start) + " → " + fmt(c.end) + "</i>";
    el.addEventListener("click", () => { selectCaption(c.id, true); });
    box.appendChild(el);
  }
}
function selectCaption(id, seek) {
  state.sel = id;
  const c = state.caps.find((x) => x.id === id);
  if (c) {
    $("capText").value = c.text;
    $("tStart").value = fmt(c.start);
    $("tEnd").value = fmt(c.end);
    if (seek && vid.src) { vid.currentTime = clamp(c.start + 0.02, 0, state.duration || 0); }
  } else {
    $("capText").value = ""; $("tStart").value = fmt(vid.currentTime || 0); $("tEnd").value = fmt((vid.currentTime || 0) + 2);
  }
  renderChips(); drawStage(true);
}
function addCaption(startAt) {
  const t = (typeof startAt === "number") ? clamp(startAt, 0, state.duration || 1e9) : (vid.currentTime || 0);
  const c = { id: uid(), text: "", start: t, end: Math.min((state.duration || t + 2), t + 2) };
  state.caps.push(c);
  state.caps.sort((a, b) => a.start - b.start);
  selectCaption(c.id, false);
  $("capText").focus();
  saveProject();
}
function applyEdit() {
  const typed = $("capText").value;
  let c = state.caps.find((x) => x.id === state.sel);
  if (!c) {
    if (!typed.trim()) return;
    addCaption();
    c = state.caps.find((x) => x.id === state.sel);
    if (!c) return;
    $("capText").value = typed;
    $("capText").setSelectionRange(typed.length, typed.length);
  }
  c.text = $("capText").value;
  c.start = clamp(parseTime($("tStart").value), 0, state.duration || 1e9);
  c.end = clamp(parseTime($("tEnd").value), c.start + 0.15, state.duration || 1e9);
  $("tStart").value = fmt(c.start); $("tEnd").value = fmt(c.end);
  state.caps.sort((a, b) => a.start - b.start);
  renderChips(); drawStage(true); saveProject();
}

;

/* ============================================================
   Video, playback, transcription, export
   ============================================================ */
function syncCanvasSize() {
  if (!state.hasVideo) return;
  const r = vid.getBoundingClientRect(), wr = $("vwrap").getBoundingClientRect();
  if (!r.width) return;
  ov.style.position = "absolute";
  ov.style.left = (r.left - wr.left) + "px";
  ov.style.top = (r.top - wr.top) + "px";
  ov.style.width = r.width + "px";
  ov.style.height = r.height + "px";
  const nw = vid.videoWidth || 1280, nh = vid.videoHeight || 720;
  const W = Math.min(1280, nw), H = Math.max(2, Math.round(W * nh / nw));
  if (ov.width !== W || ov.height !== H) { ov.width = W; ov.height = H; }
  ov.style.display = "block";
}
function drawStage() {
  if (!state.hasVideo || !ov.width) return;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.clearRect(0, 0, ov.width, ov.height);
  const t = vid.currentTime || 0;
  for (const c of state.caps) {
    if (t >= c.start - 0.02 && t <= c.end + 0.02) drawCaption(octx, c, t, state.style, ov.width, ov.height);
  }
  state.dirty = false;
}

/* previews on the style cards */
function drawPreviews(now) {
  const loop = (now / 1000) % 4.2;
  const pt = loop < 0.8 ? (-0.25 + loop) : 1.2;   // brief entrance, then settled so the style reads
  for (const p of previewCanvases) {
    const cx = p.cv.getContext("2d");
    const W = p.cv.width, H = p.cv.height;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, W, H);
    cx.fillStyle = "#0c0b16"; cx.fillRect(0, 0, W, H);
    const t = pt;
    if (t > 0) {
      const cap = { text: "كابشن", start: 0.15, end: 1.6 };
      drawCaption(cx, cap, t, p.style, W, H);
    }
  }
}

let rafLast = 0;
function loop(now) {
  if (!state.playing && state.dirty) drawStage();
  if (!state.playing) syncCanvasSize();
  if (now - rafLast > 60) { rafLast = now; drawPreviews(now); }
  if (state.playing) {
    syncCanvasSize();
    drawStage();
    updateScrub();
  }
  requestAnimationFrame(loop);
}
let chipTick = 0;
function updateScrub() {
  const d = state.duration || 0;
  const t = vid.currentTime || 0;
  $("seek").value = d ? Math.round((t / d) * 1000) : 0;
  $("tcNow").textContent = fmt(t);
  $("tcAll").textContent = fmt(d);
  if (state.playing && document.activeElement && document.activeElement.id !== "capText") {
    const live = state.caps.find((c) => t >= c.start && t < c.end);
    if (live && live.id !== state.sel) selectCaption(live.id, false);
  }
  if (Date.now() - chipTick > 250) { chipTick = Date.now(); renderChips(); }
}

function loadVideoFile(file) {
  if (!file) return;
  if (!/^video\//.test(file.type) && !/\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(file.name)) {
    toast("ده مش فيديو. اختار ملف فيديو (mp4 / mov / webm)."); return;
  }
  if (state.videoURL) { try { URL.revokeObjectURL(state.videoURL); } catch {} }
  state.videoURL = URL.createObjectURL(file);
  state.videoName = file.name;
  state.file = file;
  vid.src = state.videoURL;
  vid.load();
  vid.addEventListener("loadedmetadata", onVideoReady, { once: true });
  $("empty").style.display = "none";
  vid.style.display = "block";
}
function onVideoReady() {
  state.hasVideo = true;
  state.duration = vid.duration || 0;
  $("tcAll").textContent = fmt(state.duration);
  $("btnAuto").disabled = false; $("btnSrt").disabled = false; $("btnExport").disabled = false;
  syncCanvasSize();
  if (state.caps.length) { state.caps = state.caps.filter((c) => c.start < state.duration); }
  renderChips(); drawStage();
  vid.currentTime = 0.01;
  toast("الفيديو جاهز (" + fmt(state.duration) + "). دوس «اكتب الكابشن تلقائي».");
}

/* ---------- audio → wav ---------- */
async function decodeToMono16k(file) {
  const buf = await file.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  let ab;
  try { ab = await ac.decodeAudioData(buf.slice(0)); }
  catch (e) { try { ac.close(); } catch {} throw new Error("مش عارف أقرا الصوت من الفيديو ده. جرّب mp4 فيه صوت واضح."); }
  try { ac.close(); } catch {}
  if (!ab || !ab.length) throw new Error("الفيديو ملهوش صوت.");
  const sr = 16000, len = Math.max(1, Math.ceil(ab.duration * sr));
  const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, len, sr);
  const src = off.createBufferSource(); src.buffer = ab; src.connect(off.destination); src.start();
  const rendered = await off.startRendering();
  return rendered;
}
function wavBase64(audioBuffer) {
  const ch = audioBuffer.getChannelData(0);
  const n = ch.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); ws(8, "WAVE"); ws(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, audioBuffer.sampleRate, true); v.setUint32(28, audioBuffer.sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, "data"); v.setUint32(40, n * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++, o += 2) { const s = clamp(ch[i], -1, 1); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  const bytes = new Uint8Array(buf);
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}
function parseSegments(raw, offset) {
  let txt = String(raw || "").trim().replace(/```json/gi, "").replace(/```/g, "").trim();
  let arr = null;
  try { arr = JSON.parse(txt); } catch {}
  if (!Array.isArray(arr)) {
    const a = txt.indexOf("["), b = txt.lastIndexOf("]");
    if (a >= 0 && b > a) { try { arr = JSON.parse(txt.slice(a, b + 1)); } catch {} }
  }
  const out = [];
  if (Array.isArray(arr)) {
    for (const it of arr) {
      if (!it || typeof it !== "object") continue;
      const s = Number(it.start), e = Number(it.end), text = String(it.text || "").trim();
      if (!text || !isFinite(s) || !isFinite(e) || e <= s) continue;
      out.push({ start: s + offset, end: e + offset, text });
    }
  } else if (txt) {
    // plain text fallback: split into sentences and spread over the chunk
    const parts = txt.split(/(?<=[.!؟?،])\s+/).filter((x) => x.trim());
    const step = 20 / Math.max(1, parts.length);
    parts.forEach((p, i) => out.push({ start: offset + i * step, end: offset + (i + 1) * step - 0.05, text: p.trim() }));
  }
  return out;
}
function splitLong(segs, dur) {
  const out = [];
  for (const seg of segs) {
    const words = seg.text.split(/\s+/).filter(Boolean);
    const span = Math.max(0.2, seg.end - seg.start);
    const totalChars = words.reduce((a, w) => a + w.length + 1, 0) || 1;
    const parts = [];
    let cur = [], curChars = 0;
    for (const w of words) {
      const next = curChars + w.length + 1;
      if (cur.length && (cur.length >= 7 || next > 40)) { parts.push(cur); cur = [w]; curChars = w.length + 1; }
      else { cur.push(w); curChars = next; }
    }
    if (cur.length) parts.push(cur);
    let t = seg.start;
    for (const p of parts) {
      const chars = p.reduce((a, w) => a + w.length + 1, 0);
      const d = Math.max(0.35, (chars / totalChars) * span);
      out.push({ start: t, end: Math.min(dur || 1e9, t + d), text: p.join(" ") });
      t += d;
    }
  }
  return out.filter((c) => c.end > c.start);
}

async function transcribe() {
  if (!state.hasVideo || state.busy) return;
  if (!state.file) { toast("الملف مش متسجل. ارفع الفيديو تاني."); return; }
  state.busy = true; state.cancel = false;
  $("btnAuto").disabled = true;
  const old = state.caps.slice();
  try {
    job("بفك صوت الفيديو…", 4);
    const ab = await decodeToMono16k(state.file);
    const CHUNK = 20, total = ab.duration;
    const n = Math.max(1, Math.ceil(total / CHUNK));
    const segs = [];
    for (let i = 0; i < n; i++) {
      if (state.cancel) throw new Error("cancel");
      const s = i * CHUNK, e = Math.min(total, s + CHUNK);
      const from = Math.floor(s * ab.sampleRate), to = Math.floor(e * ab.sampleRate);
      const slice = new AudioBuffer({ length: Math.max(1, to - from), sampleRate: ab.sampleRate, numberOfChannels: 1 });
      slice.copyToChannel(ab.getChannelData(0).slice(from, to), 0);
      job("بسمع الصوت… جزء " + (i + 1) + " من " + n, 6 + (i / n) * 86);
      let res = null, tries = 0;
      while (tries < 7) {
        if (state.cancel) throw new Error("cancel");
        try { res = await api("/api/transcribe", { audio: wavBase64(slice), mime: "audio/wav", hint: "ar" }); break; }
        catch (err) {
          if (err instanceof Quota || err instanceof NeedAuth) throw err;
          if (err.gap) {                       // the server asks for a short pause between calls
            const wait = Math.min(30, Math.max(2, err.gap));
            job("السيرفر طلب استراحة " + Math.ceil(wait) + " ثانية…", 6 + (i / n) * 86);
            await new Promise((r) => setTimeout(r, wait * 1000 + 600));
            continue;
          }
          tries++;
          if (tries >= 7) throw err;
          await new Promise((r) => setTimeout(r, 1800 * tries));
        }
      }
      await new Promise((r) => setTimeout(r, 700));
      const got = parseSegments(res && res.text, s);
      for (const g of got) segs.push(g);
    }
    if (!segs.length) throw new Error("مفيش كلام اتسمع في الفيديو ده. اتأكد إن فيه كلام واضح وجرّب تاني.");
    job("برتّب الكابشن على الفيديو…", 94);
    const caps = splitLong(segs.sort((a, b) => a.start - b.start), state.duration);
    state.caps = caps.map((c) => ({ id: uid(), text: c.text, start: Math.max(0, c.start), end: Math.min(state.duration || c.end, c.end) }));
    state.sel = state.caps.length ? state.caps[0].id : null;
    renderChips();
    selectCaption(state.sel, true);
    drawStage();
    saveProject();
    job("تم", 100);
    setTimeout(() => job(null), 1200);
    toast("كتبت " + state.caps.length + " كابشن على الفيديو. عدّل أي واحد من تحت.");
  } catch (err) {
    job(null);
    if (String(err.message) === "cancel") { toast("اتلغى."); }
    else if (err instanceof Quota) {
      state.caps = old;
      toast("خلصت حصة الكتابة التلقائية النهاردة. تقدر تكتب الكابشن بإيدك من تحت.", 6000);
    } else if (err instanceof NeedAuth) { state.caps = old; openGate("انتهت الجلسة. اكتب كلمة السر تاني."); }
    else { state.caps = old; toast("الكتابة التلقائية وقفت: " + (err.message || "خطأ") + " — تقدر تكتب بإيدك من تحت.", 6000); }
    renderChips();
  } finally {
    state.busy = false; state.cancel = false;
    $("btnAuto").disabled = false;
  }
}

/* ---------- export ---------- */
function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function baseName() { return (state.videoName || "video").replace(/\.[^.]+$/, ""); }
function downloadSrt() {
  if (!state.caps.length) { toast("مفيش كابشن تتنزّل."); return; }
  const body = state.caps.slice().sort((a, b) => a.start - b.start)
    .map((c, i) => (i + 1) + "\r\n" + fmtSrt(c.start) + " --> " + fmtSrt(c.end) + "\r\n" + c.text + "\r\n").join("\r\n");
  downloadBlob(new Blob(["\uFEFF" + body], { type: "text/plain;charset=utf-8" }), baseName() + ".srt");
  toast("نزل ملف SRT.");
}

let mediaSourceNode = null, audioCtx = null;
function pickMime() {
  const list = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch {} }
  return "";
}
async function exportVideo() {
  if (!state.hasVideo || state.busy) return;
  if (typeof MediaRecorder === "undefined") { toast("المتصفح ده مش بيسجل فيديو. استخدم Chrome."); return; }
  state.busy = true; state.cancel = false;
  $("btnExport").disabled = true;
  const wasMuted = vid.muted;
  try {
    const nw = vid.videoWidth || 1280, nh = vid.videoHeight || 720;
    const W = Math.min(1280, nw), H = Math.round(W * nh / nw);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const cx = cv.getContext("2d");
    const stream = cv.captureStream(30);
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (!mediaSourceNode) { mediaSourceNode = audioCtx.createMediaElementSource(vid); mediaSourceNode.connect(audioCtx.destination); }
      const dest = audioCtx.createMediaStreamDestination();
      mediaSourceNode.connect(dest);
      const at = dest.stream.getAudioTracks()[0];
      if (at) stream.addTrack(at);
    } catch (e) {}
    const mime = pickMime();
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
    const parts = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    const done = new Promise((res) => { rec.onstop = res; });
    vid.pause(); vid.currentTime = 0; vid.muted = false;
    await new Promise((r) => setTimeout(r, 300));
    rec.start(250);
    await vid.play();
    const t0 = performance.now();
    let cancelled = false;
    const paint = () => {
      if (state.cancel && !cancelled) { cancelled = true; try { vid.pause(); } catch {} }
      cx.drawImage(vid, 0, 0, W, H);
      const t = vid.currentTime;
      for (const c of state.caps) if (t >= c.start - 0.02 && t <= c.end + 0.02) drawCaption(cx, c, t, state.style, W, H);
      const pct = Math.min(99, (t / Math.max(0.1, state.duration)) * 100);
      job("بسجّل الفيديو… " + Math.round(pct) + "%", pct);
      if (!vid.ended && !vid.paused) requestAnimationFrame(paint);
    };
    paint();
    await new Promise((res) => {
      const iv = setInterval(() => { if (cancelled) { clearInterval(iv); res(); } }, 200);
      vid.addEventListener("ended", () => { clearInterval(iv); res(); }, { once: true });
    });
    rec.stop();
    await done;
    if (cancelled) { job(null); toast("اتلغى التسجيل، والفيديو ما اتنزّلش."); return; }
    job(null);
    const blob = new Blob(parts, { type: mime.split(";")[0] || "video/webm" });
    const ext = (mime || "").includes("mp4") ? "mp4" : "webm";
    downloadBlob(blob, baseName() + "-كابشن." + ext);
    toast("الفيديو نزل بالكابشن (" + ext + "). لو هترفعه على يوتيوب، يوتيوب بيقبله عادي.", 5000);
  } catch (err) {
    job(null);
    toast("التسجيل وقف: " + (err.message || "خطأ"));
  } finally {
    state.busy = false;
    vid.muted = wasMuted;
    $("btnExport").disabled = false;
  }
}

;

/* ============================================================
   Gate, wiring, init
   ============================================================ */
function openGate(msg) {
  $("gate").classList.add("on");
  $("gerr").textContent = msg || "";
  setTimeout(() => $("gpass").focus(), 60);
}
async function checkSession() {
  const t = getToken();
  if (!t) return false;
  try {
    /* 8s cap, and only a real 401 means "not signed in". A 500, a 429 or a stalled
       request is the server having a bad moment, not a logout - do not trap him on the gate. */
    const c = new AbortController(), timer = setTimeout(() => c.abort(), 8000);
    const r = await fetch(workerUrl() + "/api/session", { headers: authHeaders(), signal: c.signal });
    clearTimeout(timer);
    if (r.status === 401) { setToken(""); return false; }
    return true;
  } catch { return true; }
}
async function login() {
  const pass = $("gpass").value.trim();
  if (!pass) return;
  $("gbtn").disabled = true; $("gerr").textContent = "";
  try {
    const r = await fetch(workerUrl() + "/api/login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pass })
    });
    if (r.status === 429) { $("gerr").textContent = "محاولات كتير. استنى شوية وجرّب تاني."; return; }
    if (r.status === 401) { $("gerr").textContent = "كلمة السر غلط."; return; }
    const j = await r.json().catch(() => null);
    const tok = j && typeof j.token === "string" ? j.token : "";
    if (!tok) { $("gerr").textContent = "السيرفر مش راضي يدخل. جرّب تاني."; return; }
    setToken(tok);
    $("gate").classList.remove("on");
    $("gpass").value = "";
  } catch (e) {
    $("gerr").textContent = "مش قادر أوصل للسيرفر. اتأكد من النت.";
  } finally { $("gbtn").disabled = false; }
}

/* ---------- wiring ---------- */
function wire() {
  const pick = () => $("file").click();
  $("btnPick").addEventListener("click", pick);
  $("btnPick2").addEventListener("click", pick);
  $("file").addEventListener("change", (e) => { const f = e.target.files && e.target.files[0]; if (f) loadVideoFile(f); e.target.value = ""; });
  const wrap = $("vwrap");
  ["dragenter", "dragover"].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.add("drag"); }));
  ["dragleave", "drop"].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.remove("drag"); }));
  wrap.addEventListener("drop", (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadVideoFile(f);
  });

  $("btnAuto").addEventListener("click", transcribe);
  $("jobCancel").addEventListener("click", () => { state.cancel = true; job(null); });
  $("btnSrt").addEventListener("click", downloadSrt);
  $("btnExport").addEventListener("click", exportVideo);

  $("btnPlay").addEventListener("click", () => {
    if (!state.hasVideo) return;
    if (vid.paused) vid.play().catch(() => {}); else vid.pause();
  });
  vid.addEventListener("play", () => { state.playing = true; $("btnPlay").innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>'; });
  vid.addEventListener("pause", () => { state.playing = false; state.dirty = true; $("btnPlay").innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'; });
  vid.addEventListener("timeupdate", () => { if (!state.playing) { updateScrub(); state.dirty = true; drawStage(); } });
  vid.addEventListener("seeked", () => { state.dirty = true; drawStage(); });
  vid.addEventListener("loadeddata", () => { state.dirty = true; drawStage(); });
  vid.addEventListener("ended", () => { state.playing = false; state.dirty = true; });
  vid.addEventListener("loadeddata", syncCanvasSize);
  $("seek").addEventListener("input", (e) => {
    if (!state.hasVideo) return;
    vid.currentTime = (e.target.value / 1000) * (state.duration || 0);
    $("tcNow").textContent = fmt(vid.currentTime);
    drawStage();
  });
  $("btnFs").addEventListener("click", () => {
    document.body.classList.toggle("fs");
    setTimeout(syncCanvasSize, 120);
  });
  window.addEventListener("resize", () => setTimeout(syncCanvasSize, 80));

  $("capText").addEventListener("input", applyEdit);
  $("capText").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      applyEdit();
      const cur = state.caps.find((x) => x.id === state.sel);
      addCaption(cur ? cur.end + 0.02 : undefined);
    }
  });
  $("tStart").addEventListener("change", applyEdit);
  $("tEnd").addEventListener("change", applyEdit);
  $("btnSetStart").addEventListener("click", () => { $("tStart").value = fmt(vid.currentTime || 0); applyEdit(); });
  $("btnSetEnd").addEventListener("click", () => { $("tEnd").value = fmt(vid.currentTime || 0); applyEdit(); });
  $("btnAdd").addEventListener("click", addCaption);
  $("btnDel").addEventListener("click", () => {
    const i = state.caps.findIndex((c) => c.id === state.sel);
    if (i < 0) return;
    state.caps.splice(i, 1);
    state.sel = state.caps.length ? state.caps[Math.max(0, i - 1)].id : null;
    selectCaption(state.sel, false); saveProject();
  });
  $("btnSplit").addEventListener("click", () => {
    const c = state.caps.find((x) => x.id === state.sel);
    if (!c) return;
    const t = vid.currentTime || 0;
    if (t <= c.start + 0.1 || t >= c.end - 0.1) { toast("حرّك المؤشر جوّه الكابشن الأول."); return; }
    const words = c.text.split(/\s+/);
    const half = Math.max(1, Math.round(words.length / 2));
    const first = { id: uid(), text: words.slice(0, half).join(" "), start: c.start, end: t };
    const second = { id: uid(), text: words.slice(half).join(" ") || "…", start: t, end: c.end };
    state.caps = state.caps.filter((x) => x.id !== c.id).concat([first, second]).sort((a, b) => a.start - b.start);
    selectCaption(second.id, false); saveProject();
  });
  $("btnDistribute").addEventListener("click", () => {
    if (!state.caps.length) { toast("مفيش كابشن يتوزّع."); return; }
    const d = state.duration || 0;
    if (!d) { toast("ارفع فيديو الأول."); return; }
    const n = state.caps.length, step = d / n;
    state.caps.sort((a, b) => a.start - b.start).forEach((c, i) => { c.start = i * step; c.end = (i + 1) * step - 0.04; });
    selectCaption(state.sel, false); saveProject();
    toast("اتوزّعت على طول الفيديو.");
  });

  document.querySelectorAll(".ptab").forEach((t) => t.addEventListener("click", () => {
    document.querySelectorAll(".ptab").forEach((x) => x.classList.toggle("on", x === t));
    const pane = t.dataset.pane;
    $("paneStyles").style.display = pane === "styles" ? "block" : "none";
    $("paneFonts").style.display = pane === "fonts" ? "block" : "none";
  }));
  $("gbtn").addEventListener("click", login);
  $("gpass").addEventListener("keydown", (e) => { if (e.key === "Enter") login(); });

  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.code === "Space") { e.preventDefault(); $("btnPlay").click(); }
    const cur = state.caps.find((c) => c.id === state.sel);
    if (cur && (e.key === "]" || e.key === "[")) {
      e.preventDefault();
      const d = e.shiftKey ? 0.5 : 0.1;
      const step = e.key === "]" ? d : -d;
      cur.start = Math.max(0, cur.start + step); cur.end = Math.max(cur.start + 0.1, cur.end + step);
      selectCaption(cur.id, false);
      return;
    }
    if (e.code === "ArrowRight" && state.hasVideo) { vid.currentTime = clamp(vid.currentTime + 0.5, 0, state.duration); drawStage(); }
    if (e.code === "ArrowLeft" && state.hasVideo) { vid.currentTime = clamp(vid.currentTime - 0.5, 0, state.duration); drawStage(); }
  });
}

/* ---------- init ---------- */
async function init() {
  state.style = makeStyle(STYLES[0]);
  const saved = loadProject();
  if (saved) {
    if (saved.style) state.style = makeStyle(Object.assign({}, STYLES.find((s) => s.id === saved.style.id) || {}, saved.style));
    if (Array.isArray(saved.caps)) state.caps = saved.caps;
    state.sel = saved.sel || (state.caps[0] ? state.caps[0].id : null);
    if (saved.styleEdits && typeof saved.styleEdits === "object") state.styleEdits = saved.styleEdits;
    state.videoName = saved.name || "";
  }
  buildStyleGrid();
  buildFontList();
  buildProps();
  $("styleName").textContent = (STYLES.find((s) => s.id === state.style.id) || STYLES[0]).name;
  renderChips();
  if (state.sel) selectCaption(state.sel, false);
  wire();
  requestAnimationFrame(loop);
  if (saved && state.caps.length) toast("رجّعت شغلك اللي قبل كده (" + state.caps.length + " كابشن). ارفع نفس الفيديو.", 5000);
  const ok = await checkSession();
  if (!ok) openGate("");
  // warm the fonts so the first frame is not drawn with a fallback face
  try { for (const f of FONTS.slice(0, 6)) document.fonts.load('900 40px "' + f + '"'); } catch {}
}
init();
