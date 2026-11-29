// A headless browser over a static server of the repo, driven through the DevTools protocol: the page's browser tests
// share it (tests/editor.e2e.mjs). Needs Microsoft Edge (or Chrome: BROWSER=path).
// OG_GPU=1: the GPU instead of the software renderer; OG_ASSETS=<a local assets site>: the 3D looks from there.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BROWSER = process.env.BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".bin": "application/octet-stream", ".glb": "model/gltf-binary" };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ASSETS = process.env.OG_ASSETS ? `&assets=${encodeURIComponent(process.env.OG_ASSETS)}` : "";

// the browser and the server; { width, height, shots, root }: the window, where pictures go, the folder served (another
// checkout of the page: a benchmark's "before")
// patch(path, text): a served file's text changed on the fly (a benchmark's counters; never the files on disk)
export async function launch({ width = 1440, height = 900, shots = null, root = ROOT, patch = null } = {}) {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    try {
      let body = await readFile(join(root, path));
      if (patch && /\.(js|html)$/.test(path)) { const t = patch(path, body.toString()); if (t != null) body = Buffer.from(t); }
      res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const profile = await mkdtemp(join(tmpdir(), "map-e2e-"));
  const dbg = 9300 + Math.floor(Math.random() * 500);
  const GL = process.env.OG_GPU === "1" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
  const browser = spawn(BROWSER, ["--headless=new", ...GL, "--ignore-certificate-errors", `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${profile}`, `--window-size=${width},${height}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  if (shots) await mkdir(shots, { recursive: true });

  let ws, seq = 0;
  const waiting = new Map();
  const cdp = (method, params = {}) => {
    const id = ++seq;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, no) => waiting.set(id, { ok, no }));
  };
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find((t) => t.type === "page"); } catch { /* starting */ }
    if (!target) await sleep(200);
  }
  assert.ok(target, "the browser's page");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  const errors = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text; errors.push(d); console.error("page:", d); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.error("page error:", m.params.args.map((a) => a.value ?? a.description).join(" "));
    if (m.method === "Page.javascriptDialogOpening") cdp("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
  });
  await cdp("Page.enable");
  await cdp("Runtime.enable");

  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(expr.slice(0, 200) + ": " + JSON.stringify(r.exceptionDetails).slice(0, 400));
    return r.result.value;
  };
  const B = {
    port, cdp, js, errors,
    url: (q) => `http://127.0.0.1:${port}/${q}`,
    async open(q) {
      const nav = await cdp("Page.navigate", { url: B.url(q) });
      if (nav.errorText) throw new Error("navigate: " + nav.errorText);
      await sleep(800);
      for (let i = 0; i < 100 && !(await js("!!window.__state").catch(() => false)); i++) await sleep(100);
    },
    // the 3D view up (opened by the address or by the 2D | 3D switch) and its first chunks drawn
    async ready3d() {
      const up = await js(`(async () => { for (let i = 0; i < 300 && !window.__v3d; i++) await new Promise((r) => setTimeout(r, 100));
        if (!window.__v3d) return false; await window.__v3d.ready; return true; })()`);
      assert.equal(up, true, "the 3D view opened");
    },
    async mouse(type, x, y, { button = "left", modifiers = 0, buttons } = {}) {
      await cdp("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && buttons == null ? "none" : button, buttons: buttons ?? (type === "mousePressed" || (type === "mouseMoved" && buttons) ? 1 : 0), clickCount: type === "mouseMoved" ? 0 : 1, modifiers });
    },
    async click(x, y, modifiers = 0) {
      await B.mouse("mouseMoved", x, y, { modifiers });
      await B.mouse("mousePressed", x, y, { modifiers });
      await B.mouse("mouseReleased", x, y, { modifiers });
      await sleep(180);
    },
    // a press at a, moved in steps to b, released there (the left button held between)
    async drag(a, b, steps = 8) {
      await B.mouse("mouseMoved", a.x, a.y);
      await B.mouse("mousePressed", a.x, a.y);
      for (let i = 1; i <= steps; i++) {
        await B.mouse("mouseMoved", a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps, { buttons: 1 });
        await sleep(30);
      }
      await sleep(80);
      await B.mouse("mouseReleased", b.x, b.y);
      await sleep(250);
    },
    async tap(x, y) {
      await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await sleep(40);
      await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(250);
    },
    async touchDrag(a, b, steps = 8) {
      await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x, y: a.y }] });
      for (let i = 1; i <= steps; i++) {
        await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }] });
        await sleep(30);
      }
      await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(300);
    },
    async key(k, code, vk, modifiers = 0) {
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, modifiers, ...(k.length === 1 && !modifiers ? { text: k } : {}) });
      await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk, modifiers });
      await sleep(150);
    },
    async shot(name) {
      if (!shots) return null;
      const r = await cdp("Page.captureScreenshot", { format: "png" });
      const p = join(shots, name);
      await writeFile(p, Buffer.from(r.data, "base64"));
      console.log("shot", p);
      return p;
    },
    // a phone: its width, touch, the page's phone layout
    async phone(w = 390, h = 844) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
    },
    async close() {
      try { ws?.close(); } catch { /* closed */ }
      browser.kill();
      server.close();
      await sleep(300);
      await rm(profile, { recursive: true, force: true }).catch(() => {});
    },
  };
  return B;
}
