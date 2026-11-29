// The drawn ground's heights at each cell's centre, from a chunk's Simplified meshes (no DOM, no three.js: the view and
// its tests share it). The 3D view stands its markers, spawn areas and monsters on what is drawn (a swamp's smoothed
// ground sits up to a cube over the server's cube tops). It used to find that height with a ray down at each cell, and
// a ray tests every triangle of the chunk: a long proposal's spawn areas took seconds. Here each chunk's triangles are
// walked once (the cells under each one), then a height is a lookup.

// tris: the ground's triangles as game coordinates, 9 numbers each (x, y, z of 3 corners; z north); out: Map
// "x,z" -> heights at that cell's centre, highest first
export function heightGrid(tris) {
  const grid = new Map();
  const E = 1e-6;
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const ax = tris[i], ay = tris[i + 1], az = tris[i + 2], bx = tris[i + 3], by = tris[i + 4], bz = tris[i + 5], cx = tris[i + 6], cy = tris[i + 7], cz = tris[i + 8];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-12) continue;   // (a wall seen edge-on: no ground at a point)
    const x0 = Math.ceil(Math.min(ax, bx, cx) - E), x1 = Math.floor(Math.max(ax, bx, cx) + E);
    const z0 = Math.ceil(Math.min(az, bz, cz) - E), z1 = Math.floor(Math.max(az, bz, cz) + E);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
      if (l1 < -E || l2 < -E || l3 < -E) continue;
      const k = x + "," + z, y = l1 * ay + l2 * by + l3 * cy;
      const list = grid.get(k);
      if (list) list.push(y); else grid.set(k, [y]);
    }
  }
  for (const list of grid.values()) list.sort((p, q) => q - p);
  return grid;
}

// the height a ray from just over a standing layer (its floor's cube top f) going down would meet first: the highest
// drawn ground from f + 1.6 down to f - 1.4 at the cell's centre; null when none (the cube top stands then)
export function surfaceAt(grid, x, z, f) {
  const list = grid?.get(x + "," + z);
  if (!list) return null;
  for (const y of list) if (y <= f + 1.6 && y >= f - 1.4) return y;
  return null;
}
