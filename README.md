# Opengea Map

The map page at https://map.opengea.tech: the game's map in its minimap colours, floor by floor, with a small marker
editor. Staff send a link with markers already on it; a player moves, edits, adds or removes markers, presses **Save**
and posts the new link (with its list of changes) back in their ticket.

## Using it

- **The page:** the bar on one line (the map's name, **Go to**, Edit / Review, undo, redo, language, open a file,
  **Share**); the tools in a rail on the left (on a phone: Select, Spawn, Objects, Note, More at the bottom); the
  marker's panel docked on the right (on a phone a drawer); the status bar at the bottom. `app.js` builds all of it, so
  an older cached `index.html` still works.
- **Floors:** the floors card over the maps lists every floor with markers and how many, the floors each one's ropes
  and portals join (⇅), a preview on hover, "+ N floors without markers", and 1 / 2 / 3 floors side by side (a new
  pane opens on the next floor down with markers, else the next with map in view). A click shows the floor in the pane
  last clicked and brings its markers into view. Each pane's selector shows the counts too; its ▲ ▼ go up or down by
  height (the surface between floor 0 and floor 1) to the next floor that matters (markers, or a rope's end), else the
  next with map in view, and their tooltip names it; Shift goes to every floor with map. Keys: PageUp/PageDown or `]`
  `[`. A link opens on its saved floors, any of them without markers swapped for the busiest one.
- **Go to** (Ctrl+K or `/`): paste the game's `/pos` line (or the page's, or `x, z`, or `x, y, z`): go there on the floor
  it names (the game prints "floor N" on the surface too, so the page offers that floor first when it has map at the
  spot, and the surface), **Mark here**, and the markers near it. Also a floor ("andar -4"), a marker by name or
  monster, or a map link to open.
- **Labels:** Auto (on hover, the selected marker, wide areas, and every name from zoom 4 in), Always, Never (on
  hover); this browser remembers it. A spawn of several monsters shows ×N on its marker.
- **Title:** the box in the bar names the map; the browser tab shows it ("Title - Opengea Map"). A link carries it;
  `?title=...` gives one to a link that has none.
- **Coordinates:** the status bar shows the cell under the cursor (a click on it copies its `/pos`-style line); a click
  on the map in Select copies it too.
- **Link size:** the status bar shows the link's length live (and Share's message's), amber from 1,800 characters and
  red past Discord's 2,000. Past it, **Share** offers **Download file**: a `.txt` with the message and the whole change
  list, to attach in the ticket. **Open a file** (or a file dropped on the page) opens the link in it.
- **Stamp mode:** a place tool stays armed after each click (Esc, Select, **Done** or the same tool again ends it). For
  spawns the bar over the map holds what the next one gets: the monster (typed, or a chip of the ones on this map), how
  many and the radius; editing or tapping a spawn sets them too. A rope, hole or portal asks where it leads, then the
  tool is armed again: pick the rope, click the post, click where it lands, and the next click starts the next rope
  (phone too). An undo while the landing is asked takes the post back and leaves the tool armed. The 2D map and the 3D
  view share this one tool (`placetool.js`). On a phone the bar sits at the bottom and a placed spawn opens no drawer.
- **Several at once:** Shift+click adds or takes off a marker, Shift+drag selects a box (locked context markers stay
  out). The panel then offers **Move** (then a tap: the group's middle goes there, on that pane's floor), **Duplicate**
  (also Ctrl+D, for one marker too: copies a little apart, selected), **To floor** and **Delete**; dragging one of them
  moves them all. Each is one undo step.
- **Selecting and deleting:** several markers on one spot: each click again on it takes the next one (the panel says
  "1 of 3" and has **Next**); with the mouse, the one a click would take gets a dashed ring and its name. Right-click
  (a long press on a touch screen) on a marker: **Delete**, **Duplicate**, **To floor**. A Delete that can't (a locked
  context marker, nothing selected, a drawing tool on, Review, typing in a field) says why in a short note, and so does
  a click on a marker that a drawing tool ignores. A marker of the opened link that was deleted leaves a red ✕ where it
  was (and where it led, for a rope, hole, portal or elevator) until undo brings it back: drawing only, never in the link.
- **Review** (for everyone): look only (nothing moves or changes). The panel sums up what the map proposes (monsters,
  spawns, species, floors, the locked context apart; monsters by species with a bar per floor; objects) and what to
  check before sending (ropes, holes and portals without a destination, notes next to a spawn, levers with no action
  or whose area is gone; **show** goes to each). On the map, what changed against the link this one was saved from:
  a green halo on the new ones, amber on the moved or edited, the removed ones faded where they were; **Only changes**
  hides the rest; the floors card counts the changes per floor; the **Changes** tab lists them (a click goes there).
- **Share:** the map's name (editable there), the message as Discord shows it, summary first: the name as the link,
  what it proposes and its objects, its changes counted (the list opens in the link's "View"); the meter; what to check.
- **Nothing is lost:** after each edit the address bar holds the edited map (a reload keeps it), and this browser keeps
  it as a draft of the link it was opened from (the newest 30 drafts). Opening that link again, from Discord or a
  player's own saved link of it, offers the draft back: "Recover the draft from 18:20?" (**Recover** / **Discard**).
  Closing or leaving the page with edits not yet copied or downloaded from Share asks first.
- **Can't walk here** (the switch over the labels; on a phone in **More**; this browser remembers it): over each floor,
  dark where a player can't stand (rocks, walls, props that block, void) and pink where the ground is closed: no walk,
  rope, portal or ladder in from open ground, on today's map (its date in the key). Water stays as the map shows it. A
  spawn, a rope's end or a portal's landing on pink or dark needs a way in, or another spot.
- **Problems to fix:** staff can mark any marker with what to fix there (`?staff=1`: the panel's "Problem to fix"
  field; the staff tools write the same). The page rings it in red with "!", writes the problem under its label (always
  shown), says it in its panel (**Done** takes the mark off, the marker stays) and lists them all in Review's **Problems
  to fix** (a click goes to each); opening such a link says how many there are. A mark is a note, never a change: the
  change list and Share's counts leave it out.
- **Markers:** monster spawn (the monster typed, or picked from the ones already on this map; how many, − / +; the
  radius as buttons, the circle and a sentence saying what it means; how many of that monster the map holds; an
  **observation**, shown under its name with ✎ on the marker), boss (picked from the game's bosses or any name typed, when
  it comes, a note: a crown in a ringed disc, the schedule under its name), point, area (paint cells: brush, rectangle,
  erase; a **colour** from swatches), route, note. Select one to drag it, change its fields or delete it. Undo/redo: the
  buttons, Ctrl+Z, Ctrl+Y.
- **Map things:** rope, two-way rope, lever, hole, door, portal, elevator, NPC (name, when it is there, what it sells
  or does) (in the rail, one click each; on a phone the **Objects** menu; **Legend** shows what each marker is). A two-way rope (goes and comes back) is
  drawn with a head at both ends of its arrow and ↔ on its label; a rope's panel turns it two-way and back.
- **Schedules** (boss, NPC): a picker, Always / Every hour at minute :MM (real clock) / Game time from HH to HH (Day,
  Night), with the words it will show under it (one game day is one real hour: the game window's real minutes too).
  A listed boss with one fixed window fills it in (still editable). In the link: "" always, `h05`, `g18-06`; a free text
  from an older link shows as "Custom: ..." until the picker replaces it.
- **Combat lock** (rope, two-way rope, lever, hole, portal, elevator): a checkbox; ⚔ on the marker and its label: it
  can't be used while the player is in battle. A rope, hole, portal or elevator can say **where it leads**: place it and the page asks at once (tap the
  spot, on any floor: change the floor above the map first (▲ ▼), or show floors side by side; **Skip** leaves it for
  later). Later: select it, then
  **Change**, **View**, **Remove**, or its destination floor in the panel; drag the small end marker to move it. Same
  floor: a dashed arrow. Another floor: "leads to floor N" on its label, the end marker on that floor, and an arrow
  across the panes when both floors are shown. A portal can wear the game's purple, blue or red (its marker and arrow).
- **A lever's action** ("When pulled"): Not said / **Opens walls** / **Takes the player**. Walls: the cells marked on the
  map (each tap adds or takes off one, at most 32) or an area of the map, and **Toggle** (open until pulled again, the
  game's default) or **Timed** (10 / 30 / 60 / 120 s or another number); drawn as hatched cells with a line from the
  lever. Takes the player: a tap on any floor shown; drawn like a rope's arrow. A sentence says what it does.
- **Locked markers** (🔒) are context: shown, but they can't be moved or changed.
- **The change list** (the banner's "View", Review's Changes tab, the file) says what changed against the link you
  opened: added, moved (from → to), edited (field: old → new; a lever's action and a colour in words), removed, a
  destination set, moved or removed, and a rope made two-way (or one-way).
- **Language:** Português, English, Español, 中文 (`?lang=pt|en|es|zh`, else the browser's).

## The 3D edit view

**2D | 2D + 3D | 3D** in the bar opens the 3D view of the same map (`map3d/view3d.js`, loaded on the first switch; three.js
0.170.0 from cdnjs, pinned with SRI through the page's import map). It is an editor of the same markers: what is
placed there is a marker of the page (undo, the panel, Share and the link work as in 2D), so the link a mapper sends
is the one the 2D page makes.

- **Ground:** the server's own blocks (what the server walks on), the game's camera.
- **Look:** **Placement check** (C: the cell under the cursor green / yellow / red with the reason; the markers checked,
  the bad ones seen through what hides them); **Invisible walls** (I: the hidden blocks, and in pink the walls'
  insides the server refuses); **Height and floor** (H: every block's top green where a player can stand, lighter the
  higher, amber on an edge or a slope, hatched red where nobody can; a red strip on each side the walk can't step
  over; the tip says the height).
- **Objects** (M): **Markers** (a shaped marker per kind in its colour; a spawn shows the cells its radius covers, the
  monster's icon and how many) or **Models** (the game's own models of the rope post, hole, portal, lever, every
  monster a spawn or a boss can name, a figure for an NPC, with a ring and a label; markers again when zoomed out).
  Areas are drawn as their cells, routes as a line.
- **Camera:** W A S D or the arrows move (held: it glides; W is always up the screen, whatever Q / E turned; Shift
  moves faster); ⟲ ⟳ 90° (Q, E), + / −, the wheel; drag to move; right-drag (or Shift-drag) turns and tilts (F: free
  view); **See as the player** (P) goes back.
- **Floor:** a slider (PageUp / PageDown, `]` / `[`, 0 for all floors), its stops beside it: everything above the
  floor is cut away, as the game hides what is over its character. **Cut** (`,` / `.`): the height the blocks are
  sliced at inside the floor, like a section, to look into walls and rooms.
- **Place** (1 rope post, 2 portal pair, 3 landing, 4 spawn): Rope post (then a click where the player lands), Portal
  pair (the portal, then where it takes the player), Landing (for the selected rope, hole or portal), Spawn (the
  stamp's monster, count and radius). The rail's tools work here too (hole, door, lever, NPC, ...; an area or a route
  goes to the 2D map): it is the page's one armed tool, so it stays armed after each pair and the landing asked can be
  clicked in 3D or on a 2D pane. A click where nobody can stand says so (the tool stays armed). A marker takes the
  floor of the layer clicked (the floor the 2D page and `/pos` call it).
- **Drag:** press on a marker's post or on its landing and drag: it follows the pointer cell by cell, the cell coloured
  by the check (green, yellow, red) with its tip; released, it moves there on that cell's floor (one undo step; its
  landing stays, a lever's walls stay put; one of a group moves the group). Esc while dragging, or a release where
  there is no ground, leaves it where it was. Locked markers don't move, and neither does one hidden from view (under a
  roof, or on a floor the cut hides). A drag from empty ground pans as before.
- **2D + 3D:** the 2D map and the 3D view side by side (on a phone one over the other): the same markers, so an edit
  in either shows in the other at once, no Share needed. They move together: the 2D pane follows the 3D camera (its
  centre, about as much in view, the floor the 3D view is cut at) and a drag of the 2D pane moves the 3D view; a marker
  placed or moved in 3D brings the pane to its floor; the pane's zoom changes only when the 3D view zooms. On a phone
  the 3D part shows the place tools only (the look, camera and floors are in the full 3D view). `?view=both` opens it. Switching back to 2D lands on the 3D
  view's place, floor and about the same zoom, every marker drawn as it is now.
- **Copy, paste:** Ctrl+C copies the selected markers (one, or several with Shift+click), Ctrl+V puts a copy at the
  cell under the cursor, on its floor (one undo step).
- **The map's blocks:** a click on a wall, an object or a roof shows the whole thing (its blocks, size and heights);
  Alt+click one block. They are shown, not edited.
- **Problems:** each marker's spot and landing checked against the grid (water, inside a wall or an object, an
  invisible wall, lava, void, a roof, closed in; edges and slopes in yellow), **Go to ›** each, and what passed
  counted. The corner map is the 2D map (a click goes there). **?** lists the keys.
- **Address:** `?view=3d&at=x,z` opens it there; `objects=a`, `check=0`, `walls=1`, `tops=1`, `floor=-6`, `cut=-4`,
  `yaw=90`, `zoom=1.5`, `pitch=40` (free view), `tool=rope`, `hover=x,z` (the check's tip on that cell), `help=1`,
  `clean=1` (the canvas alone: for pictures).
- **Data** (`map3d/`, written by the staff tools' exporter): `meta.json` (the codes, the floors, the chunks there
  are); `c/<a>_<b>.bin.gz` the server's blocks of chunk (a, b) (16 x 16 cells: x in [16a - 8, 16a + 8)) and each
  standing layer's verdict, gzipped (the format at the top of `map3d/cdata.js`; the page unpacks it); `objects/`:
  `objects.json`, the models (`<kind>.glb.gz`, `a<actor type>.glb.gz`: glTF binary, positions quantized, a colour per
  vertex, gzipped) and a 64 px icon per monster. Files: `map3d/cdata.js` (the grid and the check, no DOM),
  `map3d/glb.js` (the models' reader, no DOM), `map3d/objects3d.js` (markers and models), `map3d/drag.js` (a drag's
  hit test and where it draws the marker, no DOM), `map3d/heights.js` (the drawn ground's height at each cell, from a
  chunk's triangles walked once: where markers and spawn areas stand, no DOM; `tests/heights.test.mjs`),
  `map3d/words3d.js` (the words), `tests/map3d.test.mjs` (in `npm test`), `tests/map3d.e2e.mjs` (Edge, clicks: `npm run
  e2e3d`).
- **Speed:** a chunk's meshes are fixed in place once loaded (each frame skips their matrices); the blocks' mesh, the
  invisible walls and the heights are built the first time they are shown; the markers are drawn again when a chunk
  they touch arrives (not every chunk), and the models, labels and a ramp's or bridge's pieces are kept between
  repaints. The 2D panes keep each marker's layers and redraw only those an edit changed. `tests/perf.bench.mjs`
  (Edge headless, not in `npm test`) measures a link's 2D, 3D, 2D + 3D and a phone with its CPU slowed 4x: the time to
  a usable map, long tasks, frames while panning, turning and dragging, the markers' repaints and GPU memory; `--root`
  serves another checkout (main) for a before / after.

## The link

Everything is in the URL `#fragment` (never sent to the server): `#2.` + base64url(the payload), `2` being the format
version. The format is documented at the top of `maplink.js`. Kinds of markers only get added, never renumbered, and
markers of a kind a page doesn't know are kept unchanged, so old links keep working.

**Format 2** (what Save writes) packs the markers as bits, about half the length of format 1 for the same map:
- an area is its outlines (a start and the length of each side, holes and islands as more loops), not its rows;
- a spawn's monster is its place in `monsters.js` (append only), other names stay text;
- each point is written from the one before it, and a value the same as the previous marker's costs one bit;
- only the text (labels, notes, the title) is deflated; deflate made the packed bits longer.

**Format 1** links (`#1.`, from before) still open as they were; saving one writes it as format 2.

Map things (rope .. elevator) came later as new kinds, ropes, holes, portals and elevators with an optional destination,
and a link may end with its own fields (the title); still format 1: a page from before them keeps such a marker
unchanged and ignores the title. The two-way rope, the boss and the NPC (codes 11..13) came after format 2: each is
a length and a format-1 body, so the page before them keeps such a marker unchanged too. The combat lock is an
"extra" field of the core kinds: in format 2 the records end with link flag 1's extra fields (every format-2 page reads
past them; one from before drops only the lock), in format 1 a field key an older page skips; unset, a link is byte
for byte what it was. A spawn's observation, an area's and a portal's colour (an index in `COLORS`) and a lever's
action (`lever.js`: a short code with its cells relative to the lever, so moving or duplicating it carries the action)
are extra fields the same way: a map that uses none of them keeps its exact bytes; each costs a few characters when
used (a colour about 4, a lever's area about 8, an observation its deflated text). A problem to fix (`flag`, text)
is the last extra field of every kind the same way: a page from before it opens the map without the marks.

Two made-up format-1 examples, which still open (a locked area "A", a spawn, a point and a note):
`https://map.opengea.tech/?lang=en#1.Y2QIKGdhZGBhYWFiYGTgZU63YWJiACFGRkegAANvVCMjI0t4fk4aEwcLGyMTAwNHSi4jS0ZqUSoLMwMDv1s3IyNXcUFieZ5CZkpqIgMA`

Another, made up too, with a title: one of each map thing, a rope from the surface to floor -4, a portal back up and an
elevator to floor 2:
`https://map.opengea.tech/?lang=en#1.Hci7DoJAEAXQO8AuA_HRWu4XELCwMMbCREJBYWFhO8I2ZnEIEuLnm3jKQ6Ys9kV1uiUR2FprAGwO9ywhSjudenGVJfDq0hBLkEXenaQRENcPcEycnVsyo06zZAl4Xda0ysn-I-QGvG1aCxD74BfpdQLtrl8_jEGPTp8vP-vH9eoGGeUH`

The same two maps saved as format 2:
`https://map.opengea.tech/?lang=en#2.AgBQdwQBAAQEBAAAnMozMrfEJGMdE0FLZmxS0mN0ZMlILUrlKi5ILM9TyExJTQQA`
`https://map.opengea.tech/?lang=en#2.AgUwLjIuMTxQBAIACAYGBgAAaDdjcuLBELUQTQOYoLwWKhjqLkrhJug0ImNPzi9KSVQw5EjMSSxLzEtOZC3ILypJZAOTORypOalliSn5RYwSrhWpuQU5-VYK-UlZqSX5xQop-Qq5iQWJAA`

## Files

- `index.html`, `style.css`, `app.js`: the page (Leaflet 1.9.4 from cdnjs, pinned with SRI).
- `maplink.js`: the link format, no DOM (`npm test` runs `tests/` under Node).
- `i18n.js`: the words; `monsters.js`: monster names for spawn markers; `bosses.js`: the bosses' names (and a fixed
  window to prefill); `schedule.js`: the schedule codes and their words (no DOM).
- `floors.js`: which floor a step, a new pane or an opened link goes to, the counts and the rope links per floor;
  `goto.js`: what a text in Go to means (a `/pos`, `x, z`, a floor, a search). No DOM; `tests/ui.test.mjs`.
- `lever.js`: a lever's action code and its words; `review.js`: the summary, the checks, the diff and Share's
  message; `edits.js`: moving (one marker dragged, or several), duplicating and boxing markers. No DOM;
  `tests/review.test.mjs`.
- `placetool.js`: the armed place tool in steps (armed, the landing asked, armed again, off), one state for the 2D map
  and the 3D view. No DOM; `tests/editor.test.mjs` (with `edits.js` and `map3d/drag.js`). The same in a real browser
  (rope pairs in a row, drags in 3D, 2D and 3D in step, side by side, a phone): `tests/editor.e2e.mjs` (`npm run e2e`,
  Edge headless through `tests/harness.mjs`).
- `draft.js`: the drafts this browser keeps (their key: the opened link's baseline; when one is offered). No DOM;
  `tests/draft.test.mjs`.
- `tiles/<client version>/<floor>/<zoom>/<x>_<y>.png`: the map, one set per game client version so an old link opens
  on its own map; `tiles/index.json` lists the sets, `tiles/<version>/meta.json` the floors and tiles. Floor `s` is the
  surface; the others are slices by height. Only the coloured pictures are published, and the walk layer:
- `reach/<version>/<floor>/<x>_<y>.png`: "Can't walk here", zoom 0 only (the page scales it), a 4-colour palette picture
  per tile, one class per cell the coloured tiles draw (0 nothing, 1 can't stand, 2 closed, 3 water); tiles with nothing
  in them left out; `reach/<version>/meta.json`: the floors, the tiles present, when the data was made, the colours.
  Map geometry only, like the tiles: no heights, no ids, no counts, nothing of anyone.
- `tiles/<version>/owner/<floor>/<x>_<y>.png`: which floor each cell of a floor's view belongs to, zoom 0 only. A
  floor's view also shows the ground up to two cubes above it; where that ground is another floor's (a ledge two or
  more above, which the coloured tile draws dimmed), red = that floor's link code + 1 (`maplink.js` `floorCode`),
  transparent elsewhere; `meta.json` `owner` lists the tiles. A marker put or moved on such a cell takes that floor
  (`floors.js` `ownerTile`, `cellFloor`), so its /pos matches the game. Map geometry only, like the tiles.

## Running it locally

```
python -m http.server 8000
```
then open http://localhost:8000/ (a module page: opening `index.html` as a file doesn't work).
