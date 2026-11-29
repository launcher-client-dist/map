// map3d/heights.js: the drawn ground's height at a cell's centre, as a ray down from just over the layer would meet it
import { test } from "node:test";
import assert from "node:assert/strict";
import { heightGrid, surfaceAt } from "../map3d/heights.js";

// two triangles making a square from (0, 0) to (4, 4), its height y = 1 + x / 4 (a slope); a flat roof over it at y = 6
const slope = [0, 1, 0, 4, 2, 0, 4, 2, 4, 0, 1, 0, 4, 2, 4, 0, 1, 4];
const roof = [0, 6, 0, 4, 6, 0, 4, 6, 4, 0, 6, 0, 4, 6, 4, 0, 6, 4];

test("a slope's height at each cell centre inside it, its edges included", () => {
  const g = heightGrid(slope);
  assert.equal(g.size, 25);
  for (const [x, z] of [[0, 0], [2, 3], [4, 4], [1, 2]]) assert.ok(Math.abs(surfaceAt(g, x, z, 1) - (1 + x / 4)) < 1e-9, `${x},${z}`);
  assert.equal(surfaceAt(g, 5, 2, 1), null, "outside: no ground drawn");
});

test("the first ground under f + 1.6, not a roof above it, nor ground more than 1.4 under f", () => {
  const g = heightGrid([...slope, ...roof]);
  assert.ok(Math.abs(surfaceAt(g, 2, 2, 1) - 1.5) < 1e-9, "the slope, under the roof");
  assert.equal(surfaceAt(g, 2, 2, 5), 6, "standing on the roof's layer: the roof");
  assert.equal(surfaceAt(g, 0, 0, 3), null, "the slope 2 under the layer: too deep for the ray");
});

test("a wall seen edge-on (no area) is no ground", () => {
  assert.equal(heightGrid([0, 0, 0, 0, 5, 0, 2, 3, 0]).size, 0);
});
