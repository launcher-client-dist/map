// Dragging a marker in the 3D view (no DOM, no three.js: the view and its tests share it).

// the marker under the pointer: the candidates are where each marker's post and landing are drawn on the screen
// ({id, end: "at" | "dest", sx, sy, sel}); the nearest within r pixels, a tie (within 2 px) to the selected one, a post
// before its own landing; null when none is that close
export function nearestHit(cands, x, y, r) {
  let best = null, bd = Infinity;
  for (const c of cands) {
    const d = Math.hypot(c.sx - x, c.sy - y);
    if (d > r) continue;
    const better = !best || d < bd - 2 || (Math.abs(d - bd) <= 2 && ((c.sel && !best.sel) || (c.sel === best.sel && c.end === "at" && best.end === "dest")));
    if (better) { best = c; bd = Math.min(bd, d); }
  }
  return best ? { id: best.id, end: best.end } : null;
}

// two cells on a floor ({x, z, floor} or null) the same
export const sameSpot = (a, b) => (!a && !b) || (!!a && !!b && a.x === b.x && a.z === b.z && a.floor === b.floor);

// the markers as drawn while one is dragged (drag: {id, end, to: {x, z, floor}} or null): that one where it would go,
// its post or its landing; the list itself when nothing is dragged (the page's own markers are never changed here)
export function withDrag(list, drag) {
  if (!drag?.to) return list;
  return list.map((m) => {
    if (m.id !== drag.id) return m;
    if (drag.end === "dest") return m.dest ? { ...m, dest: { ...drag.to } } : m;
    return { ...m, x: drag.to.x, z: drag.to.z, floor: drag.to.floor };
  });
}
