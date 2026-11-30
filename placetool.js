// The armed place tool, in steps (no DOM: the page, the 3D view and their tests share it). One state for both views:
// { tool, destFor, destBack }. A place tool stays armed after each placement; a rope, two-way rope, hole, portal or
// elevator asks where it leads first ("dest": destFor is the marker, destBack the tool to arm again), then the tool is
// armed again, so the next click starts the next pair. Esc, Select or the same tool again disarms it.
const SELECT = { tool: "select", destFor: null, destBack: null };

// the tool a press of tool button `name` leaves armed: the same tool again (also while its landing is asked) disarms
export function pressed(s, name) {
  if (name === "select") return { ...SELECT };
  if (s.tool === name || (s.tool === "dest" && s.destBack === name)) return { ...SELECT };
  return { tool: name, destFor: null, destBack: null };
}

// after a marker of `kind` (id) was placed with the armed tool: a kind that leads somewhere (`asks`: the page's
// leads(kind)) asks for its destination, then comes back
export function placed(s, kind, id, asks) {
  if (asks) return { tool: "dest", destFor: id, destBack: kind };
  return { tool: kind, destFor: null, destBack: null };
}

// the destination was set (or skipped): the place tool again, else Select
export function landed(s) {
  if (s.tool !== "dest") return { ...s };
  return s.destBack ? { tool: s.destBack, destFor: null, destBack: null } : { ...SELECT };
}

// Esc: everything off
export const escaped = () => ({ ...SELECT });

// the marker whose destination is asked is gone or locked now (an undo, a delete): the place tool stays armed (no
// stuck "where does it lead?" for a marker that isn't there), else Select
export function checked(s, editable) {
  if (s.tool === "dest" && !editable(s.destFor)) return s.destBack ? { tool: s.destBack, destFor: null, destBack: null } : { ...SELECT };
  return s;
}
