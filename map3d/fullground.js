// Which parts of a full-look chunk are the ground a player stands on (the 3D view's clicks and heights), which are
// water, and which are props (decor, grass cards, tree crowns: a click goes through them, and a marker never stands on
// them). No DOM here: the page and the tests (node) share it.
//
// A full chunk (the assets site's full/<sha16>.glb.gz) draws each material as one primitive; a material names one
// texture, tex/<name>. The assets site's render file (latest.json "render") lists the textures the chunks' own ground
// and caves draw with (pieces.ground), each by its 16-hex name.

const nameOf = (uri) => (uri || "").split("/").pop().split(".")[0];

// the render file -> { ground: Set } of texture names
export function textureSets(render) {
  return { ground: new Set(render?.pieces?.ground || []) };
}

// a chunk's glTF JSON -> one role a material: "ground" | "water" | "props"
//   "water": the water's sheet (its material is named so); "props": a tree crown, or any texture the ground and caves
//   don't draw with (decor, grass cards, a fountain's water); "ground": the rest (a texture of the ground or caves).
//   sets null (no render file): every material but the crowns and the water is ground.
export function materialRoles(json, sets) {
  return (json.materials || []).map((m) => {
    if (m.name === "water") return "water";
    if (m.name === "crown") return "props";
    if (!sets) return "ground";
    const t = m.pbrMetallicRoughness?.baseColorTexture;
    if (!t) return "props";
    const img = json.images?.[json.textures?.[t.index]?.source];
    return sets.ground.has(nameOf(img?.uri)) ? "ground" : "props";
  });
}
