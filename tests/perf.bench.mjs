// The editor's speed, headless (Edge through tests/harness.mjs; not in `npm test`). For each proposal link (a file
// holding the link): the 2D page (time to a usable map: the link's markers drawn, every tile in view loaded; an edit,
// Ctrl+D and Ctrl+Z, timed to the frame after it; a marker dragged), the 3D view (ready; the Complete look in front of
// the camera; frames while panning and turning; a marker dragged; memory, GPU objects and 5 repaints of the markers),
// 2D + 3D side by side, and a phone with its CPU slowed 4x. Each case in a fresh browser (a first visit), --runs times:
// the median with min and max. Long tasks and the marker repaints (how many, how long) are counted in every case.
//   node tests/perf.bench.mjs --link FILE [--link FILE ...] [--root DIR] [--label L] [--runs 5] [--only 2d,3d,both,phone2d,phone3d] [--out out.json]
//   --prof: one run with the CPU profiler on (self time, and each sample charged to the page's own function nearest it
//   on the stack) for finding the costs; its timings are inflated by the sampling, so headline numbers come without it.
// --root: the page's folder to serve (a checkout of main: the "before"); OG_GPU=0: the software renderer for 3D.
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { launch, sleep, ROOT } from "./harness.mjs";

const args = process.argv.slice(2);
const many = (k) => args.flatMap((a, i) => (a === "--" + k ? [args[i + 1]] : []));
const one = (k, d) => many(k)[0] ?? d;
const root = one("root", ROOT), label = one("label", "run"), only = one("only", "2d,3d,both,phone2d,phone3d").split(",");
const PROF = args.includes("--prof"), runs = PROF ? 1 : +one("runs", 5), PAN_MS = +one("pan-ms", 2500);
if (process.env.OG_GPU == null) process.env.OG_GPU = "1";
const links = [];
for (const f of many("link")) { const u = (await readFile(f, "utf8")).trim(); links.push({ name: f.replace(/^.*[\\/]/, "").replace(/_link\.txt$|\.txt$/, ""), frag: u.slice(u.indexOf("#")) }); }

// counters added to the served page (the files on disk are never changed): the marker repaints of the 3D view (how
// many, how long), its renderer (GPU objects). The same lines exist before and after the changes measured.
function patch(path, text) {
  if (!path.endsWith("map3d/view3d.js")) return null;
  const a = "function paintMarkers() {", b = "const canvas = renderer.domElement;";
  if (!text.includes(a) || !text.includes(b)) throw new Error("the bench's counters no longer fit view3d.js");
  return text.replace(a, "function paintMarkers() { const __t = performance.now(); try { return __paintMarkers(); } finally { const p = (window.__pm ||= { n: 0, ms: 0 }); p.n++; p.ms += performance.now() - __t; } }\n  function __paintMarkers() {")
    .replace(b, b + " window.__r3 = renderer;");
}
const EARLY = `(() => { window.__perf = { long: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: "longtask", buffered: true }); } catch {} })();`;
const FRAMES = (ms) => `new Promise((ok) => { const d = []; let last = performance.now(); const t0 = last;
  const f = (t) => { d.push(t - last); last = t; if (t - t0 < ${ms}) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); })`;
const frameStats = (d) => {
  if (!d?.length) return null;
  const s = [...d].sort((a, b) => a - b), sum = d.reduce((a, b) => a + b, 0);
  return { fps: +(1000 / (sum / d.length)).toFixed(1), p95ms: +s[Math.floor(s.length * 0.95)].toFixed(1), maxms: +s[s.length - 1].toFixed(1) };
};
const longSince = async (B, from) => { const l = (await B.js("window.__perf.long")).filter(([t]) => t >= from); return { longN: l.length, longMs: l.reduce((a, [, d]) => a + d, 0), longMax: l.reduce((a, [, d]) => Math.max(a, d), 0) }; };
const repaints = async (B) => B.js("(() => { const p = window.__pm || { n: 0, ms: 0 }; return { n: p.n, ms: Math.round(p.ms) }; })()");
const heapMB = async (B) => { const m = (await B.cdp("Performance.getMetrics")).metrics; return +((m.find((x) => x.name === "JSHeapUsedSize")?.value || 0) / 1e6).toFixed(1); };
const now = (B) => B.js("performance.now()");

function selfTime(profile, top = 16) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map(), self = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (profile.timeDeltas[i] || 0) / 1000));
  const OURS = /\/(app|maplink|floors|review|edits|draft|pick|lever|placetool|goto|i18n|schedule)\.js$|\/map3d\/[a-z0-9-]+\.js$/;
  const fns = new Map(), ours = new Map();
  for (const [id, ms] of self) {
    let n = byId.get(id);
    const c = n.callFrame;
    if (!c.url && /idle|program/.test(c.functionName)) continue;
    const k = `${c.functionName || "(anonymous)"} ${(c.url || "").replace(/^.*\//, "") || "(native)"}${c.url ? ":" + (c.lineNumber + 1) : ""}`;
    fns.set(k, (fns.get(k) || 0) + ms);
    while (n && !OURS.test(n.callFrame.url || "")) n = byId.get(parent.get(n.id));
    const o = n ? `${n.callFrame.functionName || "(anonymous)"} ${n.callFrame.url.replace(/^.*\//, "")}:${n.callFrame.lineNumber + 1}` : "(the browser and libraries on their own)";
    ours.set(o, (ours.get(o) || 0) + ms);
  }
  const r = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, ms]) => [k, Math.round(ms)]);
  return { fns: r(fns), ours: r(ours) };
}

async function start(opt) {
  const B = await launch({ root, patch });
  if (opt.phone) await B.phone();
  if (opt.cpu > 1) await B.cdp("Emulation.setCPUThrottlingRate", { rate: opt.cpu });
  await B.cdp("Page.addScriptToEvaluateOnNewDocument", { source: EARLY });
  await B.cdp("Performance.enable");
  if (PROF) { await B.cdp("Profiler.enable"); await B.cdp("Profiler.setSamplingInterval", { interval: 250 }); }
  return B;
}
const profStart = async (B) => { if (PROF) await B.cdp("Profiler.start"); };
const profStop = async (B) => (PROF ? selfTime((await B.cdp("Profiler.stop")).profile) : undefined);

// a point marker of the pane's floor whose icon is what the screen shows at its cell (the floors card or a panel may
// cover others)
const PANE_MARKER = (locked = false) => `(() => { const s = window.__state(), p = s.panes[0];
  for (const m of s.markers) { if (!('x' in m) || m.floor !== p.floor || (m.locked && !${locked})) continue; const at = window.__cellOnPane(m.x, m.z);
    if (document.elementFromPoint(at.x, at.y)?.closest('.leaflet-marker-icon')) return { id: m.id, x: at.x, y: at.y, mx: m.x, mz: m.z }; } return null; })()`;

async function case2d(link, opt) {
  const B = await start(opt);
  try {
    await profStart(B);
    await B.cdp("Page.navigate", { url: B.url(`?lang=pt${link.frag}`) });
    let usable = null;
    for (let i = 0; i < 900 && !usable; i++) {
      await sleep(40);
      usable = await B.js(`(() => { const s = window.__state && window.__state(); if (!s || !s.panes.length) return null;
        const tiles = [...document.querySelectorAll('.pane .leaflet-tile')]; if (!tiles.length || tiles.some((t) => !t.complete || !t.classList.contains('leaflet-tile-loaded'))) return null;
        const shown = s.panes.reduce((a, p) => a + p.spots.length, 0); if (s.markers.length && !shown) return null;
        return { usableMs: Math.round(performance.now()), markers: s.markers.length, spots: shown }; })()`).catch(() => null);
    }
    assert.ok(usable, "the 2D page became usable");
    await sleep(800);
    const load = { ...usable, ...(await longSince(B, 0)), heapMB: await heapMB(B), prof: await profStop(B) };
    // the floor holding most of the proposal's own markers (a link's context markers are locked), shown by its floors-card row
    const f = await B.js(`(() => { const c = {}; for (const m of window.__state().markers) if ('x' in m && !m.locked) c[m.floor] = (c[m.floor] || 0) + 1;
      return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; })()`);
    if (f != null && f !== (await B.js("window.__state().panes[0].floor"))) { await B.js(`document.querySelector('#floorCard [data-floor="${f}"]')?.click()`); await sleep(700); }
    // an edit: the marker selected by a click, Ctrl+D then Ctrl+Z, each timed in the page from the key to the frame after
    // (a link of context markers only: a locked one, whose copy is the proposer's own)
    const mk = (await B.js(PANE_MARKER())) || (await B.js(PANE_MARKER(true)));
    assert.ok(mk, "a marker to edit on the pane");
    if (opt.phone) await B.tap(mk.x, mk.y); else await B.click(mk.x, mk.y);
    assert.ok((await B.js("window.__state()")).selected != null, "a marker selected (on a crowded spot, the one the click takes)");
    const edit = await B.js(`(async () => {
      const n0 = window.__state().markers.length;
      const key = async (k) => { const t = performance.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, ctrlKey: true, bubbles: true }));
        const t1 = performance.now(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [t1 - t, performance.now() - t]; };
      const d = await key('d'), n1 = window.__state().markers.length, u = await key('z'), n2 = window.__state().markers.length;
      return { editSyncMs: +((d[0] + u[0]) / 2).toFixed(1), editFrameMs: +((d[1] + u[1]) / 2).toFixed(1), ok: n1 === n0 + 1 && n2 === n0 };
    })()`);
    assert.ok(edit.ok, "Ctrl+D added a marker and Ctrl+Z took it back");
    delete edit.ok;
    if (opt.phone) await B.js(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);   // (the drawer away)
    await sleep(300);
    // the marker dragged on the pane: its frames (it must land elsewhere: a pan is not a drag)
    const m2 = await B.js(PANE_MARKER());
    if (!m2) return { load, edit, drag: null };   // (nothing of the proposer's own to drag)
    const t0 = await now(B), fr = B.js(FRAMES(1500));
    if (opt.phone) await B.touchDrag(m2, { x: m2.x + 90, y: m2.y + 40 }, 30); else await B.drag(m2, { x: m2.x + 90, y: m2.y + 40 }, 30);
    const after = await B.js(`(() => { const q = window.__state().markers.find((x) => x.id === ${m2.id}); return [q.x, q.z]; })()`);
    const drag = { ...frameStats(await fr), ...(await longSince(B, t0)), moved: after[0] !== m2.mx || after[1] !== m2.mz ? 1 : 0 };
    return { load, edit, drag };
  } finally { await B.close(); }
}

async function case3d(link, opt, view) {
  const B = await start(opt);
  try {
    await profStart(B);
    await B.cdp("Page.navigate", { url: B.url(`?lang=pt&view=${view}${link.frag}`) });
    let readyMs = null, fullMs = null;
    for (let i = 0; i < 1500 && fullMs == null; i++) {
      await sleep(80);
      const r = await B.js(`(() => { const v = document.getElementById('view3d'); if (!v || !window.__v3d) return null; return { ready: v.dataset.ready === '1', left: v.dataset.fullLeft, t: Math.round(performance.now()) }; })()`).catch(() => null);
      if (r?.ready && readyMs == null) readyMs = r.t;
      if (r?.ready && r.left === "0") fullMs = r.t;
    }
    assert.ok(readyMs != null, "the 3D view became ready");
    await sleep(800);
    const gpu = await B.js(`(() => { const g = window.__r3.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
    const st = await B.js("(() => { const v = window.__v3d.state(); return { chunks: v.chunks, drawn: v.drawn.length }; })()");
    const pm0 = await repaints(B);
    const load = { readyMs, fullMs, ...st, ...(await longSince(B, 0)), repaints: pm0.n, repaintMs: pm0.ms, heapMB: await heapMB(B), prof: await profStop(B) };
    await profStart(B);
    // a clear point of the canvas (no card over it)
    const clear = await B.js(`(() => { const r = document.querySelector('.v3d-canvas').getBoundingClientRect();
      for (const [u, v] of [[0.5, 0.45], [0.5, 0.6], [0.4, 0.5], [0.6, 0.5], [0.5, 0.35], [0.35, 0.4], [0.65, 0.4], [0.5, 0.25]]) { const x = r.x + r.width * u, y = r.y + r.height * v;
        if (document.elementFromPoint(x, y)?.className === 'v3d-canvas') return { x, y, h: r.height }; } return null; })()`);
    assert.ok(clear, "a clear point on the 3D canvas");
    const cam = () => B.js("(() => { const v = window.__v3d.state(); return [v.x, v.z, v.yaw]; })()");
    const home = await cam();   // (the link's place: the drag below starts from it again)
    // panning (2.5 s, --pan-ms: the frames counted that long): W held (a phone: two touch drags)
    let c0 = await cam(), pm = await repaints(B), t0 = await now(B), fr = B.js(FRAMES(PAN_MS));
    if (opt.phone) for (let k = 0; k < 2; k++) await B.touchDrag({ x: clear.x, y: clear.y + 50 }, { x: clear.x, y: clear.y - 50 }, 30);   // (twice the same way: the camera ends elsewhere)
    else { await B.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "w", code: "KeyW", windowsVirtualKeyCode: 87, text: "w" }); await sleep(2400); await B.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 }); }
    const pan = { ...frameStats(await fr), ...(await longSince(B, t0)), repaints: (await repaints(B)).n - pm.n };
    let c1 = await cam();
    if (!opt.phone) assert.ok(Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 1, "the camera moved while panning: " + JSON.stringify([c0, c1]));
    else pan.moved = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 0.5 || (await B.js("window.__v3d.state().x")) !== c0[0] ? 1 : 0;
    // turning 2 s: a right-drag across (computer only)
    let turn = null;
    if (!opt.phone) {
      c0 = await cam(); pm = await repaints(B); t0 = await now(B); fr = B.js(FRAMES(2000));
      await B.mouse("mouseMoved", clear.x - 150, clear.y);
      await B.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: clear.x - 150, y: clear.y, button: "right", buttons: 2, clickCount: 1 });
      for (let i = 1; i <= 40; i++) { await B.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: clear.x - 150 + i * 7, y: clear.y + Math.sin(i / 6) * 30, button: "right", buttons: 2 }); await sleep(40); }
      await B.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: clear.x + 130, y: clear.y, button: "right", buttons: 0, clickCount: 1 });
      turn = { ...frameStats(await fr), ...(await longSince(B, t0)), repaints: (await repaints(B)).n - pm.n };
      c1 = await cam();
      assert.ok(c1[2] !== c0[2], "the camera turned");
    }
    // back to the link's place and the game's camera, then a marker on a clear point of the screen dragged about 4 cells
    await B.js(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }))`);
    await B.js(`window.__v3d.goTo(${home[0]}, ${home[1]})`);
    await sleep(600);
    // (the proposer's own point markers, each brought to the view's centre in turn until one is clear of the cards)
    const own = await B.js("window.__state().markers.filter((q) => 'x' in q && !q.locked).slice(0, 12).map((q) => [q.x, q.z])");
    const findMarker = () => B.js(`(() => { const r = document.querySelector('.v3d-canvas').getBoundingClientRect(), pad = 30;
      const ok = (x, y) => x > r.x + pad && x < r.right - pad && y > r.y + pad && y < r.bottom - pad && document.elementFromPoint(x, y)?.className === 'v3d-canvas';
      for (const q of window.__state().markers) { if (!('x' in q) || q.locked) continue; const s = window.__v3d.screenOf(q.x, q.z, q.floor);
        if (s && ok(s.x, s.y) && ok(s.x + 70, s.y + 20) && window.__v3d.pick(s.x, s.y)) return { id: q.id, x: s.x, y: s.y, mx: q.x, mz: q.z }; } return null; })()`);
    let m = await findMarker();
    for (const [x, z] of own) { if (m) break; await B.js(`window.__v3d.goTo(${x}, ${z})`); await sleep(700); m = await findMarker(); }
    let drag = null;
    if (m) {
      pm = await repaints(B); t0 = await now(B); fr = B.js(FRAMES(1800));
      if (opt.phone) await B.touchDrag(m, { x: m.x + 70, y: m.y + 20 }, 30); else await B.drag(m, { x: m.x + 70, y: m.y + 20 }, 30);
      const q = await B.js(`(() => { const q = window.__state().markers.find((x) => x.id === ${m.id}); return [q.x, q.z]; })()`);
      const p2 = await repaints(B);
      drag = { ...frameStats(await fr), ...(await longSince(B, t0)), repaints: p2.n - pm.n, repaintMs: p2.ms - pm.ms, moved: q[0] !== m.mx || q[1] !== m.mz ? 1 : 0 };
    }
    const prof = await profStop(B);
    // 5 repaints of every marker (the check toggled: C); GPU objects before and after (a leak grows them)
    const info = () => B.js("(() => { const i = window.__r3.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: (i.programs || []).length }; })()");
    const g0 = await info(); pm = await repaints(B);
    const rp = await B.js(`(async () => { const t = performance.now(); for (let k = 0; k < 5; k++) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true })); await new Promise((r) => requestAnimationFrame(r)); } return performance.now() - t; })()`);
    await sleep(300);
    const g1 = await info(), p3 = await repaints(B);
    const stress = { repaints: p3.n - pm.n, msPerRepaint: +((p3.ms - pm.ms) / Math.max(1, p3.n - pm.n)).toFixed(1), wallMs: Math.round(rp),
      geometriesAdded: g1.geometries - g0.geometries, texturesAdded: g1.textures - g0.textures, programs: g1.programs, heapMB: await heapMB(B) };
    return { gpu, load, pan, turn, drag, stress, prof };
  } finally { await B.close(); }
}

// numbers: the median of the runs (with min and max); the rest: the first run's
function summarize(list) {
  const first = list[0];
  if (typeof first === "number") { const s = [...list].sort((a, b) => a - b); return { med: s[Math.floor(s.length / 2)], min: s[0], max: s[s.length - 1] }; }
  if (first && typeof first === "object" && !Array.isArray(first)) {
    const o = {};
    for (const k of Object.keys(first)) o[k] = k === "prof" ? first[k] : summarize(list.map((x) => x?.[k]).filter((x) => x != null));
    return o;
  }
  return first;
}

const CASES = { "2d": (l) => case2d(l, {}), "3d": (l) => case3d(l, {}, "3d"), both: (l) => case3d(l, {}, "both"),
  phone2d: (l) => case2d(l, { phone: true, cpu: 4 }), phone3d: (l) => case3d(l, { phone: true, cpu: 4 }, "3d") };
const out = { label, root, runs, prof: PROF, at: new Date().toISOString(), results: {} };
for (const link of links) {
  out.results[link.name] = {};
  for (const c of only) {
    const list = [];
    for (let k = 0; k < runs; k++) {
      try { list.push(await CASES[c](link)); }
      catch (e) { console.error(`${label} ${link.name} ${c} run ${k + 1}: ${e.message}`); }
    }
    out.results[link.name][c] = list.length ? { runs: list.length, ...summarize(list) } : { failed: true };
    const show = JSON.stringify(out.results[link.name][c], (k, v) => (k === "prof" ? undefined : v && typeof v === "object" && "med" in v ? v.med : v));
    console.log(label, link.name, c, show);
    if (one("out")) await writeFile(one("out"), JSON.stringify(out, null, 1));
  }
}
console.log("done", one("out") || "");
