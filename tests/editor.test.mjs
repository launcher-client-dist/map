// The editor's steps without a browser: the armed place tool (placetool.js), a marker dragged to a cell (edits.js),
// the 3D view's drag (map3d/drag.js). The same steps in a real browser: tests/editor.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as PT from "../placetool.js";
import * as ED from "../edits.js";
import * as DG from "../map3d/drag.js";
import { parseLever, leverCode } from "../lever.js";

const SEL = { tool: "select", destFor: null, destBack: null };

test("the rope tool stays armed: post, landing, the next post, the next landing", () => {
  let s = PT.pressed(SEL, "rope");
  assert.deepEqual(s, { tool: "rope", destFor: null, destBack: null });
  s = PT.placed(s, "rope", 7, true);   // the post: its landing is asked
  assert.deepEqual(s, { tool: "dest", destFor: 7, destBack: "rope" });
  s = PT.landed(s);   // the landing: the rope tool again, nothing pending (no stuck state)
  assert.deepEqual(s, { tool: "rope", destFor: null, destBack: null });
  s = PT.placed(s, "rope", 8, true);
  assert.equal(s.destFor, 8);
  assert.equal(PT.landed(s).tool, "rope");
});

test("a kind that leads nowhere stays armed with nothing asked", () => {
  assert.deepEqual(PT.placed(PT.pressed(SEL, "spawn"), "spawn", 3, false), { tool: "spawn", destFor: null, destBack: null });
  assert.deepEqual(PT.placed(PT.pressed(SEL, "door"), "door", 4, false), { tool: "door", destFor: null, destBack: null });
});

test("the same tool again disarms it, also while its landing is asked; another tool switches", () => {
  assert.equal(PT.pressed({ tool: "rope", destFor: null, destBack: null }, "rope").tool, "select");
  assert.equal(PT.pressed({ tool: "dest", destFor: 7, destBack: "rope" }, "rope").tool, "select");
  assert.deepEqual(PT.pressed({ tool: "dest", destFor: 7, destBack: "rope" }, "portal"), { tool: "portal", destFor: null, destBack: null });
  assert.equal(PT.pressed({ tool: "rope", destFor: null, destBack: null }, "select").tool, "select");
  assert.deepEqual(PT.escaped(), SEL);
});

test("a landing asked for the selected rope (no place tool) ends in Select", () => {
  assert.deepEqual(PT.landed({ tool: "dest", destFor: 2, destBack: null }), SEL);
});

test("the rope undone while its landing is asked: the rope tool stays armed, nothing pending", () => {
  const s = { tool: "dest", destFor: 9, destBack: "rope" };
  assert.deepEqual(PT.checked(s, () => false), { tool: "rope", destFor: null, destBack: null });
  assert.equal(PT.checked(s, () => true), s);
  assert.deepEqual(PT.checked({ tool: "dest", destFor: 9, destBack: null }, () => false), SEL);
});

test("a marker dragged alone: it moves, its landing stays, a lever's walls stay put", () => {
  const rope = { id: 1, kind: "rope", floor: "s", x: 10, z: 20, fields: {}, dest: { x: 12, z: 23, floor: "-2" } };
  const n = ED.placedAt(rope, 14, 21, "1");
  assert.deepEqual([n.x, n.z, n.floor], [14, 21, "1"]);
  assert.deepEqual(n.dest, rope.dest, "the landing stays where it leads");
  assert.equal(rope.x, 10, "the marker given is not changed");
  assert.equal(ED.placedAt(rope, 10, 20, "s"), null, "the same cell: nothing");
  const lever = { id: 2, kind: "lever", floor: "s", x: 0, z: 0, fields: { pull: leverCode({ act: "walls", cells: [[0, 1], [0, 2]] }) } };
  const before = parseLever(lever.fields.pull);
  const moved = ED.placedAt(lever, 3, -1, "s");
  const after = parseLever(moved.fields.pull);
  assert.equal(before.cells.length, 2);
  assert.deepEqual(after.cells.map(([x, z]) => [x + 3, z - 1]), before.cells, "its walls stay on the same cells");
});

test("a landing dragged: only the destination changes", () => {
  const p = { id: 3, kind: "portal", floor: "s", x: 1, z: 1, fields: {}, dest: { x: 5, z: 5, floor: "s" } };
  const n = ED.destAt(p, 6, 4, "-1");
  assert.deepEqual(n.dest, { x: 6, z: 4, floor: "-1" });
  assert.deepEqual([n.x, n.z, n.floor], [1, 1, "s"]);
  assert.equal(ED.destAt(p, 5, 5, "s"), null);
  assert.equal(ED.destAt({ ...p, dest: undefined }, 1, 1, "s"), null);
});

test("3D: the marker under the pointer, its post or its landing; a tie to the selected one", () => {
  const c = [
    { id: 1, end: "at", sx: 100, sy: 100, sel: false },
    { id: 1, end: "dest", sx: 160, sy: 100, sel: false },
    { id: 2, end: "at", sx: 101, sy: 100, sel: true },
  ];
  assert.deepEqual(DG.nearestHit(c, 100, 100, 26), { id: 2, end: "at" }, "a tie: the selected one");
  assert.deepEqual(DG.nearestHit(c, 158, 103, 26), { id: 1, end: "dest" });
  assert.equal(DG.nearestHit(c, 300, 300, 26), null, "nothing near: a drag pans");
  assert.deepEqual(DG.nearestHit([{ id: 4, end: "dest", sx: 50, sy: 50 }, { id: 4, end: "at", sx: 51, sy: 50 }], 50, 50, 26), { id: 4, end: "at" }, "a post before its own landing");
});

test("3D: the dragged marker drawn where it would go; the page's list untouched", () => {
  const list = [{ id: 1, kind: "rope", x: 0, z: 0, floor: "s", dest: { x: 2, z: 2, floor: "s" } }, { id: 2, kind: "spawn", x: 5, z: 5, floor: "s" }];
  assert.equal(DG.withDrag(list, null), list);
  const a = DG.withDrag(list, { id: 1, end: "at", to: { x: 3, z: 1, floor: "-1" } });
  assert.deepEqual([a[0].x, a[0].z, a[0].floor], [3, 1, "-1"]);
  assert.deepEqual(a[0].dest, { x: 2, z: 2, floor: "s" });
  const b = DG.withDrag(list, { id: 1, end: "dest", to: { x: 9, z: 9, floor: "s" } });
  assert.deepEqual([b[0].x, b[0].dest.x], [0, 9]);
  assert.equal(list[0].x, 0);
  assert.equal(a[1], list[1]);
  assert.ok(DG.sameSpot({ x: 1, z: 2, floor: "s" }, { x: 1, z: 2, floor: "s" }) && !DG.sameSpot({ x: 1, z: 2, floor: "s" }, null) && DG.sameSpot(null, null));
});
