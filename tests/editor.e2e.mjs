// The editor in a real browser (Edge headless, clicks and touches through the DevTools protocol; not in `npm test`):
//  - the rail's Rope armed in the 3D view: post, landing, next post, next landing; the tool stays armed; the same tool
//    again disarms it; an undo while the landing is asked leaves the tool armed, nothing stuck
//  - a drag in 3D moves a rope post (its landing stays) and a landing; one undo step each; Esc cancels a drag
//  - one edit model: a marker placed in 3D is on the 2D pane at once, on its floor, with no Share; one deleted in 2D is
//    gone from the 3D view when it shows again
//  - 2D + 3D side by side: a rope placed in 3D is drawn on the 2D pane at once; the views move together both ways
//  - a phone: the rope tool stays armed after each pair (2D, taps); a touch drag moves a post in 3D
//   node tests/editor.e2e.mjs [--shots DIR]
import assert from "node:assert/strict";
import { launch, sleep, ASSETS } from "./harness.mjs";
import { encode, saveState } from "../maplink.js";

const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const PAGE = `?lang=en&at=-238,174&zoom=1.3${ASSETS}`;
let failed = false, B;
const passed = [];
const ok = (what) => { passed.push(what); console.log("ok:", what); };
const state = () => B.js("window.__state()");
const v3 = () => B.js("window.__v3d.state()");
const scr = (x, z, floor = "s") => B.js(`window.__v3d.screenOf(${x}, ${z}, ${JSON.stringify(floor)})`);
// a click on the 3D canvas at a cell (the view's own cards sit over the canvas: the cell must be clear of them)
const click3 = async (x, z, floor = "s") => {
  const p = await scr(x, z, floor);
  assert.ok(p, `(${x}, ${z}) on the screen`);
  assert.equal(await B.js(`document.elementFromPoint(${p.x}, ${p.y})?.className`), "v3d-canvas", `the canvas is under (${x}, ${z})`);
  await B.click(p.x, p.y);
  await sleep(250);
};
const railBtn = async (name) => B.js(`(() => { const b = document.querySelector('#tools [data-tool=${name}]'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
const viewBtn = (v) => B.js(`document.querySelector('[data-view="${v}"]').click()`);

try {
  B = await launch({ shots });

  // ---- 1. the rail's Rope in 3D: two pairs in a row, the tool armed between them, the same tool again: off
  await B.open(`${PAGE}&view=3d`);
  await B.ready3d();
  const rope = await railBtn("rope");
  await B.click(rope.x, rope.y);
  let s = await state(), v = await v3();
  assert.equal(s.tool, "rope", "the page's tool: rope");
  assert.equal(v.tool, "rope", "the 3D view armed the same tool");
  await click3(-234, 175);
  s = await state(); v = await v3();
  assert.equal(s.markers.length, 1);
  assert.equal(s.tool, "dest", "the landing is asked");
  assert.equal(v.pending, s.markers[0].id, "the 3D view waits for the same landing");
  await B.shot("a1_rope_post_3d.png");
  await click3(-237, 178);
  s = await state(); v = await v3();
  assert.deepEqual(s.markers[0].dest, { x: -237, z: 178, floor: "s" });
  assert.equal(s.tool, "rope", "armed again after the landing");
  assert.equal(v.tool, "rope");
  assert.equal(v.pending, null, "nothing pending: the next click starts a new pair");
  await click3(-232, 176);
  await click3(-235, 172);
  s = await state();
  const ropes = s.markers.filter((m) => m.kind === "rope");
  assert.equal(ropes.length, 2, "two ropes in a row: " + JSON.stringify(s.markers));
  assert.deepEqual(ropes[1].dest, { x: -235, z: 172, floor: "s" });
  assert.equal(s.tool, "rope");
  await B.shot("a2_two_ropes_armed_3d.png");
  ok("3D, the rail's Rope: two posts and landings in a row, armed between them");

  // undo while the landing is asked: the rope tool stays armed, nothing stuck
  await click3(-230, 175);
  assert.equal((await state()).tool, "dest");
  await B.key("z", "KeyZ", 90, 2);
  s = await state(); v = await v3();
  assert.equal(s.markers.length, 2, "the post undone");
  assert.equal(s.tool, "rope", "the rope tool still armed after the undo");
  assert.equal(v.pending, null, "no landing asked for a post that is gone");
  await click3(-230, 175);
  assert.equal((await state()).markers.length, 3, "the next click places a post");
  await B.key("Escape", "Escape", 27);   // (the landing later: Esc ends the tool)
  s = await state(); v = await v3();
  assert.equal(s.tool, "select", "Esc: off");
  assert.equal(v.tool, null);
  await B.key("z", "KeyZ", 90, 2);   // (that third post away again)
  assert.equal((await state()).markers.length, 2);
  // the same tool again disarms (the 3D card's button, then the rail's)
  await B.js(`document.querySelector('[data-place=rope]').click()`);
  assert.equal((await state()).tool, "rope", "the 3D card's Rope post arms the page's rope tool");
  await B.click(rope.x, rope.y);
  assert.equal((await state()).tool, "select", "the rail's Rope again: off");
  assert.equal((await v3()).tool, null);
  ok("3D: an undo while the landing is asked keeps the tool armed; Esc and the tool again disarm it");

  // ---- 2. a drag in 3D: the first post 3 cells east; its landing stays; one undo step
  const r0 = (await state()).markers[0];
  const from = await scr(r0.x, r0.z), to = await scr(r0.x + 3, r0.z - 1);
  const view0 = await v3();
  await B.mouse("mouseMoved", from.x, from.y);
  await B.mouse("mousePressed", from.x, from.y);
  for (let i = 1; i <= 8; i++) { await B.mouse("mouseMoved", from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8, { buttons: 1 }); await sleep(40); }
  await sleep(200);
  v = await v3();
  assert.ok(v.dragging && v.dragAt && v.dragAt.to.x === r0.x + 3, "dragging, drawn at the cell under the pointer: " + JSON.stringify(v.dragAt));
  await B.shot("a3_dragging_post_3d.png");
  await B.mouse("mouseReleased", to.x, to.y);
  await sleep(300);
  s = await state(); v = await v3();
  const r1 = s.markers.find((m) => m.id === r0.id);
  assert.deepEqual([r1.x, r1.z, r1.floor], [r0.x + 3, r0.z - 1, "s"], "the post moved by the drag");
  assert.deepEqual(r1.dest, r0.dest, "its landing stayed");
  assert.ok(Math.abs(v.x - view0.x) < 1e-9 && Math.abs(v.z - view0.z) < 1e-9, "the view did not pan");
  await B.shot("a4_dragged_post_3d.png");
  await B.key("z", "KeyZ", 90, 2);
  const r2 = (await state()).markers.find((m) => m.id === r0.id);
  assert.deepEqual([r2.x, r2.z], [r0.x, r0.z], "one undo takes the drag back");
  await B.key("y", "KeyY", 89, 2);
  // the landing dragged
  const lf = await scr(r0.dest.x, r0.dest.z), lt = await scr(r0.dest.x - 1, r0.dest.z + 2);
  await B.drag(lf, lt);
  const r3 = (await state()).markers.find((m) => m.id === r0.id);
  assert.deepEqual(r3.dest, { x: r0.dest.x - 1, z: r0.dest.z + 2, floor: "s" }, "the landing moved: " + JSON.stringify(r3));
  assert.deepEqual([r3.x, r3.z], [r0.x + 3, r0.z - 1], "the post stayed");
  // Esc in the middle of a drag: nothing moves
  const ef = await scr(r3.x, r3.z), et = await scr(r3.x - 2, r3.z);
  await B.mouse("mouseMoved", ef.x, ef.y);
  await B.mouse("mousePressed", ef.x, ef.y);
  for (let i = 1; i <= 5; i++) { await B.mouse("mouseMoved", ef.x + ((et.x - ef.x) * i) / 5, ef.y + ((et.y - ef.y) * i) / 5, { buttons: 1 }); await sleep(40); }
  await B.key("Escape", "Escape", 27);
  await B.mouse("mouseReleased", et.x, et.y);
  await sleep(250);
  const r4 = (await state()).markers.find((m) => m.id === r0.id);
  assert.deepEqual([r4.x, r4.z], [r3.x, r3.z], "Esc cancelled the drag");
  // a spawn inside the house (floor -5, under its roof): placed with the view cut at that floor; with all floors shown a
  // press where it hides under the roof pans the view, it doesn't grab the hidden marker
  await B.js(`[...document.querySelectorAll('.v3d-stops button')].find((b) => /-5/.test(b.textContent)).click()`);
  await sleep(500);
  await B.js(`document.querySelector('[data-place=spawn]').click()`);
  await click3(-228, 179, "-5");
  await B.key("Escape", "Escape", 27);
  const inHouse = (await state()).markers.find((m) => m.kind === "spawn" && m.x === -228 && m.z === 179);
  assert.ok(inHouse && inHouse.floor === "-5", "a spawn inside the house: " + JSON.stringify((await state()).markers.slice(-1)));
  await B.key("0", "Digit0", 48);   // all floors: the roof over it again
  await sleep(400);
  const hf = await scr(-228, 179, "-5"), vh0 = await v3();
  await B.drag(hf, { x: hf.x - 70, y: hf.y });
  const inHouse2 = (await state()).markers.find((m) => m.id === inHouse.id), vh1 = await v3();
  assert.deepEqual([inHouse2.x, inHouse2.z], [-228, 179], "the hidden spawn was not grabbed through the roof");
  assert.ok(Math.abs(vh1.x - vh0.x) > 0.5, "the press panned the view instead: " + JSON.stringify([vh0.x, vh0.z, vh1.x, vh1.z, vh0.floor, vh1.floor, hf, vh1.dragging, vh1.hint]));
  await B.key("z", "KeyZ", 90, 2);   // (the house's spawn away)
  assert.ok(!(await state()).markers.some((m) => m.id === inHouse.id));
  ok("3D drag: a post (its landing stays), a landing; one undo step; Esc cancels; a marker hidden under a roof is not grabbed");

  // ---- 3. one edit model: a spawn placed in 3D, then 2D at once (no Share): on the pane, on its floor, in view
  await B.js(`document.querySelector('[data-place=spawn]').click()`);
  await click3(-236, 170);
  await B.key("Escape", "Escape", 27);
  s = await state();
  const sp = s.markers.find((m) => m.kind === "spawn");
  assert.ok(sp, "a spawn placed in 3D");
  await viewBtn("2d");
  await sleep(600);
  s = await state();
  assert.ok(s.panes[0].spots.includes(sp.id), "the 2D pane draws the 3D's spawn: " + JSON.stringify(s.panes));
  assert.equal(s.panes[0].floor, sp.floor);
  const inView = await B.js(`(() => { const r = document.querySelector('.pane .map').getBoundingClientRect(); return [...document.querySelectorAll('.pane .leaflet-marker-icon')].filter((n) => { const q = n.getBoundingClientRect(); return q.x > r.x && q.x < r.right && q.y > r.y && q.y < r.bottom; }).length; })()`);
  assert.ok(inView >= 3, `the markers in the pane's view (zoomed to about what the 3D view showed): ${inView}`);
  await B.shot("a5_back_in_2d.png");
  // deleted in 2D (selected, Delete), then 3D again: gone from the 3D view too
  await viewBtn("3d");
  await sleep(500);
  v = await v3();
  assert.ok(v.drawn.includes(sp.id), "the 3D view draws the spawn");
  await viewBtn("2d");
  await sleep(300);
  // (selected by a click on its icon on the pane)
  const spAt = await B.js(`window.__cellOnPane(${sp.x}, ${sp.z})`);
  await B.click(spAt.x, spAt.y);
  assert.equal((await state()).selected, sp.id, "the spawn selected on the 2D pane");
  await B.key("Delete", "Delete", 46);
  assert.ok(!(await state()).markers.some((m) => m.id === sp.id), "deleted in 2D");
  await viewBtn("3d");
  await sleep(500);
  v = await v3();
  assert.ok(!v.drawn.includes(sp.id), "gone from the 3D view at once: " + JSON.stringify(v.drawn));
  ok("one edit model: placed in 3D shows on the 2D pane (its floor, in view) with no Share; deleted in 2D is gone from 3D");

  // ---- 4. 2D + 3D side by side: an edit in 3D drawn on the 2D pane at once; the views move together. The 3D camera
  // moved first (W): switching to 2D + 3D keeps it where it is
  await B.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "w", code: "KeyW", windowsVirtualKeyCode: 87, text: "w" });
  await sleep(300);
  await B.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
  await sleep(300);
  const camA = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  await viewBtn("both");
  await sleep(600);
  const camB = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  assert.ok(Math.abs(camA[0] - camB[0]) < 1e-6 && Math.abs(camA[1] - camB[1]) < 1e-6, `the 3D camera stayed when 2D + 3D opened: ${camA} ${camB}`);
  await B.js("window.__v3d.goTo(-238, 174)");   // (back on the street for the clicks below; the 2D pane follows)
  await sleep(500);
  await sleep(800);
  assert.equal(await B.js("document.body.classList.contains('vboth')"), true);
  const vis = await B.js(`(() => { const a = document.querySelector('#panesBox').getBoundingClientRect(), b = document.getElementById('view3d').getBoundingClientRect(); return { a: [a.x, a.width], b: [b.x, b.width], vis: getComputedStyle(document.querySelector('#panesBox')).visibility }; })()`);
  assert.ok(vis.vis === "visible" && vis.a[1] > 300 && vis.b[1] > 300 && vis.b[0] >= vis.a[0] + vis.a[1] - 2, "both shown side by side: " + JSON.stringify(vis));
  const cam0 = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  await B.click(rope.x, rope.y);
  await click3(-237, 172);
  await click3(-236, 176);
  const cam1 = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  assert.ok(Math.abs(cam1[0] - cam0[0]) < 1e-6 && Math.abs(cam1[1] - cam0[1]) < 1e-6, `the 3D camera stayed through the pair (the panel docking resizes the pane): ${cam0} ${cam1}`);
  s = await state();
  const r5 = s.markers.filter((m) => m.kind === "rope").pop();
  assert.deepEqual([r5.x, r5.z, r5.dest?.x], [-237, 172, -236], "a rope pair placed in 3D, side by side");
  assert.ok(s.panes[0].spots.includes(r5.id), "drawn on the 2D pane at once (no Share, no switch): " + JSON.stringify(s.panes));
  assert.ok((await v3()).drawn.includes(r5.id), "and in the 3D view beside it");
  await B.key("Escape", "Escape", 27);
  // deleted on the 2D pane: gone from the 3D view beside it at once; Ctrl+Z: back in both
  const r5At = await B.js(`window.__cellOnPane(${r5.x}, ${r5.z})`);
  await B.click(r5At.x, r5At.y);
  assert.equal((await state()).selected, r5.id, "the rope selected on the 2D pane");
  await B.key("Delete", "Delete", 46);
  assert.ok(!(await v3()).drawn.includes(r5.id), "deleted on the 2D pane: gone from the 3D view at once");
  await B.key("z", "KeyZ", 90, 2);
  assert.ok((await v3()).drawn.includes(r5.id) && (await state()).panes[0].spots.includes(r5.id), "Ctrl+Z: back in both views");
  await B.shot("a6_side_by_side.png");
  // the 3D view moves (W held): the 2D pane's centre follows
  const c0 = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  await B.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "w", code: "KeyW", windowsVirtualKeyCode: 87, text: "w" });
  await sleep(500);
  await B.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
  await sleep(400);
  const c1 = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  const pc = await B.js("window.__paneCentre()");
  assert.ok(c1[1] - c0[1] > 1, "the 3D view moved north");
  assert.ok(Math.abs(pc[0] - Math.round(c1[0])) <= 1 && Math.abs(pc[1] - Math.round(c1[1])) <= 1, `the 2D pane followed: 3D ${c1} 2D ${pc}`);
  // the 2D pane dragged: the 3D view follows
  // (from a point of bare map: a press on a marker or a shape would drag that instead of the map)
  const mr = await B.js(`(() => { const r = document.querySelector('.pane .map').getBoundingClientRect();
    for (const [u, v] of [[0.5, 0.75], [0.3, 0.75], [0.7, 0.75], [0.3, 0.3], [0.7, 0.3], [0.5, 0.85], [0.2, 0.6], [0.8, 0.6]]) {
      const x = r.x + r.width * u, y = r.y + r.height * v, e = document.elementFromPoint(x, y);
      if (e && !e.closest('.leaflet-marker-icon, .leaflet-tooltip, .leaflet-control') && !e.classList.contains('leaflet-interactive')) return { x, y }; }
    return null; })()`);
  assert.ok(mr, "a point of bare map on the pane");
  await B.drag(mr, { x: mr.x - 120, y: mr.y });
  await sleep(400);
  const pc2 = await B.js("window.__paneCentre()");
  const c2 = await B.js(`(() => { const v = window.__v3d.state(); return [v.x, v.z]; })()`);
  assert.ok(pc2[0] - pc[0] > 3, "the 2D pane moved east");
  assert.ok(Math.abs(Math.round(c2[0]) - pc2[0]) <= 1 && Math.abs(Math.round(c2[1]) - pc2[1]) <= 1, `the 3D view followed: 2D ${pc2} 3D ${c2}`);
  await B.shot("a7_side_by_side_moved.png");
  ok("2D + 3D side by side: a rope placed in 3D is on the 2D pane at once; 3D moves, 2D follows; 2D dragged, 3D follows");

  // ---- 2D, the redraw that keeps each marker's layers: after selections, an edit and its undo, and a drag that changes
  // nothing, the pane is the same as a full redraw (the shapes in the same order, the markers in the same places), and a
  // route over an area still takes the click
  {
    const cellsOf = (x0, x1, z0, z1) => { const c = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) c.push([x, z]); return c; };
    const ms = [
      { id: 0, kind: "area", floor: "s", locked: false, cells: cellsOf(-240, -228, 170, 180), fields: { label: "A" } },
      { id: 1, kind: "route", floor: "s", locked: false, points: [[-242, 175], [-226, 175]], fields: { label: "R" } },
      { id: 2, kind: "area", floor: "s", locked: false, cells: cellsOf(-232, -230, 177, 179), fields: { label: "S", color: 2 } },
      { id: 3, kind: "spawn", floor: "s", locked: false, x: -236, z: 172, fields: { monster: "Rat", count: 2, radius: 2 } },
      { id: 4, kind: "rope", floor: "s", locked: false, x: -238, z: 178, dest: { x: -239, z: 179, floor: "s" }, fields: {} },
    ];
    const frag = await encode(saveState({ markers: [] }, ms, { x: -234, z: 175, zoom: 4, floors: ["s"] }, "", 5, ""));
    await B.open(`?lang=en${ASSETS}#${frag}`);
    await sleep(800);
    const at = (x, z) => B.js(`window.__cellOnPane(${x}, ${z})`);
    const clickCell = async (x, z) => { const q = await at(x, z); await B.click(q.x, q.y); };
    await clickCell(-233, 175);
    assert.equal((await state()).selected, 1, "the route over the area takes the click");
    await clickCell(-238, 171);
    assert.equal((await state()).selected, 0, "the area selected");
    await B.key("Escape", "Escape", 27);
    await clickCell(-233, 175);
    assert.equal((await state()).selected, 1, "after the area was drawn again (selected, then not), the route over it still takes the click");
    await clickCell(-238, 171);
    await B.key("d", "KeyD", 68, 2);
    assert.equal((await state()).markers.length, 6, "Ctrl+D");
    await B.key("z", "KeyZ", 90, 2);
    assert.equal((await state()).markers.length, 5, "Ctrl+Z");
    await B.key("Escape", "Escape", 27);
    // the spawn dragged 5 px: its own cell (nothing changes), drawn back on its cell
    const sp = await at(-236, 172);
    await B.drag(sp, { x: sp.x + 5, y: sp.y + 3 }, 4);
    const m3 = (await state()).markers.find((m) => m.id === 3);
    assert.deepEqual([m3.x, m3.z], [-236, 172]);
    // (after a redraw Leaflet removes the old labels a moment later, on main too: the pane settles first)
    const snap = async () => { await sleep(900); return B.js(`(() => { const pane = document.querySelector('.pane');
      const paths = [...pane.querySelectorAll('.leaflet-overlay-pane path')].map((n) => [n.getAttribute('d'), n.getAttribute('stroke'), n.getAttribute('fill'), n.getAttribute('fill-opacity'), n.getAttribute('stroke-width'), n.getAttribute('stroke-dasharray')].join('|'));
      const icons = [...pane.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')].map((n) => n.style.transform + '|' + n.innerHTML.replace(' hov', '')).sort();   // (hov: the mouse over it now)
      const tips = [...pane.querySelectorAll('.leaflet-tooltip')].map((n) => n.style.transform + '|' + n.textContent).sort();
      return { paths, icons, tips }; })()`); };
    const kept = await snap();
    // a full redraw: another tool and back (the tool is part of every marker's drawing)
    const spawnBtn = await railBtn("spawn"), selBtn = await railBtn("select");
    await B.click(spawnBtn.x, spawnBtn.y);
    await B.click(selBtn.x, selBtn.y);
    const full = await snap();
    assert.ok(kept.paths.length > 4 && kept.icons.length >= 3, "something drawn: " + JSON.stringify({ p: kept.paths.length, i: kept.icons.length }));
    assert.deepEqual(kept.paths, full.paths, "the shapes in the same order as a full redraw");
    assert.deepEqual(kept.icons, full.icons, "the markers in the same places as a full redraw");
    assert.deepEqual(kept.tips, full.tips, "the labels the same as a full redraw");
    ok("2D: the kept layers match a full redraw after selections, an edit and its undo and a drag that changed nothing; a route over an area takes the click");
  }

  // ---- 5. a phone: the rope tool (Objects menu) stays armed after each pair, by taps on the 2D map
  await B.phone();
  // (a link with nothing on it, its view on the street; ?at= is the 3D view's)
  const frag = await encode(saveState({ markers: [] }, [], { x: -234, z: 175, zoom: 4, floors: ["s"] }, "", 0, ""));
  await B.open(`?lang=en${ASSETS}#${frag}`);
  await sleep(500);
  const things = await B.js(`(() => { const b = document.querySelector('#tools [data-tool=things]'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await B.tap(things.x, things.y);
  const ropeRow = await B.js(`(() => { const b = document.querySelector('#thingsMenu [data-kind=rope]'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await B.tap(ropeRow.x, ropeRow.y);
  assert.equal((await state()).tool, "rope");
  const at2d = (x, z) => B.js(`window.__cellOnPane(${x}, ${z})`);
  for (const [a, b] of [[[-234, 175], [-236, 178]], [[-231, 176], [-232, 172]]]) {
    let q = await at2d(...a); await B.tap(q.x, q.y);
    assert.equal((await state()).tool, "dest", "the landing asked (phone)");
    q = await at2d(...b); await B.tap(q.x, q.y);
    s = await state();
    assert.equal(s.tool, "rope", "armed again after the landing (phone)");
    assert.equal(s.selected, null, "no drawer over the map while armed (phone)");
  }
  s = await state();
  assert.deepEqual(s.markers.filter((m) => m.kind === "rope").map((m) => [m.x, m.z, m.dest.x, m.dest.z]), [[-234, 175, -236, 178], [-231, 176, -232, 172]]);
  await B.shot("a8_phone_two_ropes.png");
  // Done in the bar ends it
  const done = await B.js(`(() => { const b = [...document.querySelectorAll('#subtools button')].find((x) => x.classList.contains('primary')); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  assert.ok(done, "Done in the bar");
  await B.tap(done.x, done.y);
  assert.equal((await state()).tool, "select");
  ok("phone: the rope tool stays armed after each pair (taps), no drawer in the way, Done ends it");
  // the phone's 3D view: a touch drag moves a post
  await viewBtn("3d");
  await B.ready3d();
  await sleep(500);
  const pf = await scr(-234, 175), pt = await scr(-233, 177);
  assert.ok(pf && pt, "the post on the phone's 3D screen");
  await B.touchDrag(pf, pt);
  const rp = (await state()).markers.find((m) => m.x === -233 && m.z === 177);
  assert.ok(rp, "a touch drag moved the post in 3D (phone): " + JSON.stringify((await state()).markers.map((m) => [m.x, m.z])));
  assert.equal((await state()).selected, null, "no drawer over the phone's 3D view after the drag");
  await B.shot("a9_phone_3d_touch_drag.png");
  ok("phone 3D: a touch drag moves a post");
  // the phone's 2D + 3D: one over the other; the 3D part keeps clear canvas to work on
  await viewBtn("both");
  await sleep(800);
  const clear = await B.js(`(() => { const r = document.getElementById('view3d').getBoundingClientRect(); let n = 0, all = 0;
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { all++; if (document.elementFromPoint(r.x + r.width * i / 10, r.y + r.height * j / 10)?.className === "v3d-canvas") n++; } return n / all; })()`);
  const pb = await B.js(`(() => { const a = document.querySelector('#panesBox').getBoundingClientRect(), b = document.getElementById('view3d').getBoundingClientRect(); return { a: [a.y, a.height], b: [b.y, b.height] }; })()`);
  assert.ok(pb.a[1] > 150 && pb.b[1] > 250 && pb.b[0] >= pb.a[0] + pb.a[1] - 2, "phone: 2D over 3D: " + JSON.stringify(pb));
  assert.ok(clear >= 0.3, `phone 2D + 3D: at least 30% of the 3D part is canvas to click (${Math.round(clear * 100)}%)`);
  await B.shot("a10_phone_side_by_side.png");
  ok(`phone 2D + 3D: one over the other, ${Math.round(clear * 100)}% of the 3D part clear to work on`);
  assert.equal(B.errors.length, 0, "no page errors: " + B.errors.join(" | "));
  console.log(`ok: all ${passed.length} sections`);
} catch (e) {
  failed = true;
  console.error("FAIL", e);
  try { await B?.shot("FAIL.png"); } catch { /* the page is gone */ }
} finally {
  await B?.close();
  process.exit(failed ? 1 : 0);
}
