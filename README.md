# Mermaid Diagram Studio

A self-contained local diagram editor. Start with Mermaid, let Mermaid/ELK arrange it, then edit the diagram on the canvas. libavoid reroutes connections around the objects you position manually.

## Run

From this directory:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the editor](http://127.0.0.1:8000/viewer.html). No npm install, build, CDN, account, or internet connection is needed to run it. Use HTTP rather than opening the HTML directly: the browser loads local modules, WebAssembly, and example files. Stop the server with Ctrl+C.

## Use any agent without a browser connection

1. Choose **File → Copy Drawing Skill**, optionally write a brief, and paste the skill into your chosen agent. It contains the format and a worked example, not your current diagram by default.
2. Ask for an **.imagined.json** file or one JSON block.
3. Use **File → Open Imagined Layout** to choose the file or paste JSON. Ordinary **Open** also recognises .imagined.json. Studio validates positions and paths and opens a new unsaved editable tab, without running code or overwriting the original.

For a revision of an Imagined Layout with exact paths, explicitly include the current geometry in the skill. IDs are replaced with anonymous aliases; labels and notes are separate opt-ins. Inspect the preview before sharing. Return the revision token and aliases unchanged. In the same browser tab, Studio can restore original IDs and private text using its local in-memory snapshot, then **Review → Compare** can compare layouts. If the snapshot is no longer available, the file still opens with the returned data. The snapshot is not written to disk or sent to the agent.

For agents without an interactive browser, share the [standalone Markdown guide](https://deepbluedave.github.io/mermaid-viewer/agent.md) and ask for an `.imagined.json` file.

Repository agents can use [the Drawing Skill](.agents/skills/studio-imagined-drawing/SKILL.md), with the same worked example. Maintainers regenerate it with `npm run build:drawing-skill`; tests check it agrees with the in-app skill.

## Agent-authored layouts (WebMCP)

An agent can call `llm_imagined_diagram_guide` for the format and two worked layouts. After `get_diagram`, it can call `submit_llm_imagined_diagram` with its own complete geometry: box positions and dimensions, zones and complete orthogonal connector paths. No app-hosted AI, user-facing Generate button, auto-layout, or route solver makes those decisions. Submission validates the data and opens an unsaved, editable tab; it never replaces or saves the current tab. The agent can then use SVG export or route readability checks to review its drawing.

In agent-authored layouts, collapsing a container hides its contents without resizing its outline or changing any visible route. Connections to hidden children reappear unchanged when expanded. Ordinary diagrams keep their compact collapse view.

Exact connector paths are preserved in the Studio JSON project. Portable Mermaid conveys topology, not exact paths. Changing an attachment, explicitly resetting a route, or moving an endpoint so its exact route no longer attaches returns that connector to normal routing. Auto-layout replaces the authored routing. Copy/paste and Insert step also use normal routing for the new connections.

## Reviewing architecture changes

- **Insert step here** (right-click a connector) previews a new step on or near that route. Choose which segment retains the label and associated notes. The existing outer attachment sides are retained; if the step cannot fit without moving surrounding objects, insertion is refused. One Undo restores the original connection.
- In **Review → Trace**, use **Pick on canvas** or search by label, ID or zone. The canvas highlights all relevant routes; the summary reads out one directed route. **Check route readability** in Commands or View highlights long stretches that look like a zone border or cross an unrelated zone, without rerouting anything. It checks visible orthogonal routes and reports possible issues, not model errors.
- **Export → Preview PowerPoint slide** reports text size in the actual editable slide and previews its fit. Choose the entire diagram, the selection, or an active traced flow. The preview shows layout and artwork; Office's exact text rendering can differ. Existing quick exports remain.
- **Review → Compare** compares the working diagram against another open diagram tab, a local Studio JSON project or a public GitHub Studio JSON file at a branch, tag or commit. For an open tab, it reads the current canvas, including unsaved edits but not unapplied Mermaid source, without switching tabs. It uses stable IDs and separates layout-only changes from changes to the architecture, routes and metadata. It does not replace the working diagram. WebMCP exposes the same read-only comparison and route checks as `compare_diagram` and `check_route_readability`.

## GitHub Pages

The [hosted editor](https://deepbluedave.github.io/mermaid-viewer/) uses GitHub Pages. In repository **Settings → Pages**, choose **Deploy from a branch**, **main**, and **/(root)**. The root `index.html` opens `viewer.html`; `.nojekyll` publishes the static files directly. No build workflow is required. Assets use relative URLs so the viewer also works beneath the `/mermaid-viewer/` project path.

## Edit a diagram

- **Format Painter** copies appearance between nodes. Select a source, click the paintbrush, then click a target (or focus it and press Enter). Double-click or Shift-click the brush to keep it active across targets; Escape exits. Content, metadata, geometry and saved routing settings stay with the target. If a different shape or icon would need extra room, the target keeps its shape but receives the colours and border styling. WebMCP's `copy_appearance` applies a batch in one undoable edit and reports any retained shapes.
- On desktop, **Insert** shows shapes, zones, common AWS icons and recent insertions. Click a tile and then the canvas, or drag the tile onto the canvas. Search immediately for shapes, zones, or any bundled icon (try “decision” or “AWS S3”). **Search all icons** also opens the full catalogue. Recents stay in this browser and are not part of the diagram file.
- **Connect and create:** Select a node, then drag its **+** handle to an existing object to connect normally, or to open canvas to choose the next shape or icon. The guide marks where it will land. Enter on the focused handle offers the same chooser; Escape cancels without edits. Undo removes the new node and connection together.
- **Review** opens a canvas-first, read-only workspace with Find, Trace, Fit, Present and Export. Pan and zoom freely. **Back to Edit** restores your camera and panel layout. Presentation remains the separate, full-window view. Compatible agents can read and export in Review but cannot change the diagram.
- Open **Commands** or press **Ctrl/Cmd+K** to find actions by name, including selection-specific tools and editable PowerPoint. The document header distinguishes an example, a Git import and a connected local project. Saving an import does not update its original; pan and zoom alone do not count as edits.
- The desktop toolbar changes with selection: node Shape/Icon/Colour, connector Line/Arrows/Route, zone Fit and padding, or multi-selection Align/Distribute/Match size. **Match size** sizes standalone nodes to the largest compatible dimensions, keeping centres fixed; it refuses when clearance would be lost. At narrower desktop widths, use **Selection** for actions that do not fit. **Find**, **Trace**, **Theme**, **Present** and **Export** use the same tools as the menus; **More** holds shortcuts that do not fit.
- Select an object to use the **quick actions in Properties** (or the mobile header **Selection actions** button). Change shapes, colors, line styles, arrows, padding, or routes there. Use **More** for all actions, or right-click the object. Double-click a label to edit it. Edit popovers preview changes; **Apply** or a valid click-away makes one Undo step. **Cancel** or Escape restores the opening state. Invalid values keep the editor open.
- Click a selected connection's endpoint to open **Side** and **Move up/down** controls beside it. Top/bottom sides use **Move left/right**. Source and Target tabs identify the end you are editing. Dragging an endpoint still reconnects it.
- **File** contains New diagram, Open, Recent files, Save as, Download a copy, Autosave and Export; **Edit** contains Undo, Redo, Copy and Paste; **Open** and **Save** stay together in the compact header. **View** switches Hierarchy, Mermaid source and Properties. **Diagram** contains Theme, flow direction, layout style, Auto layout and Text size. Menus support arrows, typeahead and keyboard focus return; flyouts keep the parent menu visible; Left/Escape returns to it without moving selected objects.
- On a phone or narrow window, the header has a tool chooser, Undo/Redo, **Selection actions** and **Properties**. Properties opens as a sheet with a Close button. All object actions remain available through Selection actions, right-click or long-press. Touch controls retain 44px targets. Dragging cancels a pending long-press; Shift+F10 opens selection actions from the canvas.
- Choose **File → New diagram** for an empty canvas, paste Mermaid into the source panel and choose **Apply source**, or use **File → Open** for `.mmd`, `.mermaid`, `.txt`, or a saved project. **New** and **+** make a blank diagram tab; **Open**, Recent, Examples and GitHub open their own editable tab instead of replacing an existing diagram. A pristine empty tab can be reused by Open. The editor starts blank; local sample files remain in `diagrams/`.
- Select and drag nodes. Drag a zone or container node to move its nested contents. Dropping an object into a container adopts it; dropping it out releases it to an enclosing container or top level. The destination is highlighted during the drag. Shift-click extends selection; Shift-drag the background selects objects inside a box.
- **Node** and **Zone** place new objects where you click, or drag either toolbar button onto the canvas. Drag placement shows a preview and returns to Select after release; Escape or releasing outside the canvas cancels it. Objects created inside a zone or enabled container node join the innermost container. **Connect** lets you press anywhere on a source node or zone, drag to a highlighted target and release to connect. Clicking a source and then a target still works. Contextual handles remain available for explicit attachment sides. Empty drops and Escape cancel the pending connection without recording an edit. Each completed connection returns to **Select**, with the new edge selected; click **Connect** again to create another. Select an edge to edit it or drag either endpoint to reconnect it.
- Properties puts Label, Description and Notes first, with text areas that grow as you type. Compact appearance controls pair Fill/Text and Width/Height; resets appear only for custom colors. The panel also edits shapes, parent membership, edge endpoints, arrow direction, line style, and straight/orthogonal routing. Choosing a parent visibly places the object inside that container; Top level moves it outside the former root container. The canvas reveals the moved object if necessary. Connections sharing a side use separate attachment points, with 12-unit spacing where room allows, and libavoid separates parallel route segments. Orthogonal connections to zones and parent nodes meet the chosen border side cleanly, using outward approaches for external peers and inward approaches for contained objects; container bodies and titles remain traversable. Nodes and zones have eight corner/side resize handles and Width/Height fields. Circles stay round; circle and diamond labels wrap and unwrap as their dimensions change, including short labels. Labels wrap only at whitespace and retain explicit line breaks. Whole words stay intact; an oversized word grows the shape instead of being split. Labels and container contents define minimum sizes. Resizing stops at neighbouring nodes. **Fit to label** restores automatic node sizing.
- Pick **Fill** and **Text** colors for nodes and zones in Properties, using a swatch or hex value. The diagram previews valid values immediately while the field stays focused; picker input updates the preview without waiting for click-away. Child zones default to a slightly darker shade of their parent unless explicitly colored. Title bars use a darker shade of the selected background. Nodes, zones, and edges all have Description and Notes fields.
- Drop a node or zone onto an ordinary node, enable **Container node**, or choose an ordinary node in a child’s **Parent** field, to let a node contain other nodes or zones. All five shapes support nesting, while keeping their IDs, shapes, labels, and connections. Children occupy the usable interior beneath the parent title. Moving the parent carries its descendants; resizing respects them. When its final child leaves or is deleted, the parent returns to an ordinary node and restores its earlier manual size. Empty zones remain zones. Deleting or disabling a parent node promotes its children to the enclosing parent or top level.
- **Diagram → Text size** sets every diagram label to 10–48px. It preserves pan/zoom, grows shapes and zones where needed, and keeps manual size preferences. Use a larger value when presenting; **Fit diagram** is a separate command.
- **Guides** shows dark purple side alignment lines while moving/resizing nodes or zones. Guides work with or without Snap grid, stay consistent at different zooms, and are excluded from exports. Resize handles also keep a constant screen size.
- **Hierarchy** shows nested zones/nodes and the diagram's connections. Click an item to select it on the canvas and in Properties; collapse containers to focus the tree. **View → Mermaid source** switches to Mermaid editing.
- Use **Zone** and drag objects in or out to organize the diagram. Drag a zone from its body or title to move its contents together, just like a node. Child objects still drag independently; Shift-drag inside a zone selects objects with a marquee. Group/Ungroup have been removed. Deleting a zone or container node retains its contents. **Align** and **Distribute** arrange selected objects. Deleting a node also removes its incident edges.
- Select zones with Shift-click on the canvas or in Hierarchy, then use **Align** or **Distribute** in the selection actions. Properties retains shortcuts for these actions. Each selected root moves with all its descendants, preserving internal positions, membership, and size. Selecting a parent and child moves the child once. Clearance moves whole groups along the other axis, retaining the alignment and leaving stationary objects in place.
- **Fit zone to contents** tightens the frame around its immediate children without moving them. Nested zone frames count as content; they retain their manual sizes unless also selected for fitting. **Fit selected zones to contents** fits selected descendants before their ancestors. Empty zones keep their position and fit to title/padding minima. **Content padding** controls each side separately, with Below title reserving space after the title bar. Existing projects retain 20 units at the sides/bottom and 14 below the title; values from 0 to 1,000 are supported. Padding survives project save/open, matching-ID source edits and Auto layout.
- Zone frames grow when their children need room and retain that extra room when children move back. Shrink explicitly with Fit, Width/Height, or a resize handle. Handles stop at the title, padding and content boundary while preserving their opposite sides; numeric size changes anchor the upper-left corner. These actions preserve child positions and are undoable.
- Auto layout, distribution and new-node insertion keep their spacing assistance. Dragging, nudging and resizing existing objects respect your placement, even inside the automatic 24-unit gap. Snap to grid remains optional, and container edits still keep children inside. Save keeps these manual positions on reopen. Crossing connections have small bridges, including in exported images.
- Background dragging pans. Scroll zooms; **Fit diagram** includes the complete current diagram. **Snap grid** enables a 20-unit grid. Grid dots follow pan and zoom; distant views show coarser multiples of the same grid.
- Direction and layout preferences take effect through **Auto layout**. Mermaid/ELK factors in zones and node containers; a final clearance pass accounts for expanded shapes/titles and keeps unrelated sibling objects at least 24 units from container borders. Ordinary edits retain manual placement. Moves, structural edits, source application, and automatic layout support Undo/Redo.

Shortcuts: **V** Select, **H** Pan, **N** Node, **C** Connect, **Z** Zone; hold **Space** on the canvas to pan. Arrow keys nudge by 10 units (20 with snapping), Shift+arrow by 50. **Option/Alt+arrow** moves selected nodes and zones by 1 diagram unit, even with Snap grid on. **Escape** cancels a gesture/tool, **Delete** removes the selection, **Ctrl/Cmd+Z** undoes, **Ctrl/Cmd+Shift+Z** redoes, **Ctrl/Cmd+C/V** copies/pastes diagram selections, and **Ctrl/Cmd+S** saves. Text fields keep their usual clipboard behaviour.

## Trace a flow

Choose **View → Trace a flow**, then select a source and target (nodes or zones).
The canvas highlights connections you can follow from source to target and dims
other objects. It follows the arrows (both ways for double arrows); arrowless
connections are skipped. A loop counts when you can take it and still reach the
target. The trace runs on actual connections, even through collapsed containers;
the canvas highlights the visible container and tells you when the trace is
partly hidden. **Close trace** removes the highlight. It does not change the
diagram, its Undo history, or exports.

WebMCP's read-only `trace_flow` accepts `sourceId` and `targetId`. It returns
`found`, `nodeIds` (including zones), and `edgeIds` in project order, plus the
diagram revision. It uses the same rules as the editor and does not enumerate
individual paths.

### Node links
Select any node and enter an HTTP or HTTPS address in **Properties → Link**. The small ↗ opens the site in a new tab without sending a referrer; clicking anywhere else still selects the node. Follow a link with Enter when it has keyboard focus. Links also work in Review and Presentation. Studio does not visit or preview links until you open them. Clear the field to remove the link.

Links are kept in native projects and supported by the Drawing Skill and WebMCP (`link` on nodes only). **Copy Drawing Skill** will not include existing link destinations unless you select **Include node links**. Matching nodes in a private local revision keep their links even when excluded. PDF and editable draw.io exports retain supported node links. Mermaid source and static image exports do not.

### Find and node attributes

Use **View → Find in diagram** or **Ctrl/Cmd+Shift+F** to search labels, descriptions, notes and node attributes. Click a match to see it on the canvas, even inside a collapsed container. Closing Find restores the prior view; **Select in editor** opens that object for editing, and **Expand and select** explicitly expands its ancestors when needed.

Select a node and open **Properties → Attributes** to add unique name–value pairs, such as `Owner: IAM`. Find matches plain text or a specific attribute via `Owner: IAM`. Attributes stay in Studio project JSON (not on the canvas or in Mermaid exports); matching-ID source edits retain them. WebMCP exposes read-only `find_in_diagram` and accepts `properties.attributes` on node edits, using an array of `{"name":"Owner","value":"IAM"}` rows or `null` to clear it.

## Open several diagrams or a ZIP

Use **Open** (or **File → Open…**) and select several local files at once, or choose a ZIP with Studio projects, Imagined Layout JSON or Mermaid source. Each supported diagram opens in its own tab and existing edits stay in place. ZIP entries open as local copies; save them separately if you change them. Folder paths are not extracted or written, and nested ZIPs, encrypted entries and unrelated files are skipped. A selection supports up to 16 diagrams, 4 MiB per diagram and 16 MiB total diagram data (Imagined Layouts retain their 512 KiB limit). ZIPs can be up to 16 MiB. Unreadable items are reported without blocking other valid diagrams.

## Open from GitHub

Choose **File → Open from GitHub…** and enter a public GitHub repository, folder, or file link. A repository or folder opens a list of its immediate Mermaid/Studio JSON files and subfolders. A file link shows an **Open editable copy** button. Studio JSON preserves positions, manual routes, styles and notes; Mermaid source is imported and laid out as usual. The editable copy opens in its own tab, or reuses a pristine blank tab. It is disconnected from GitHub and saving it does not modify the repository.

Only anonymous, read-only GitHub requests are used. Private repos, other hosts and files larger than 1 MiB are not supported. For branches with slashes, use a GitHub commit permalink or encode slashes in the ref as `%2F`. GitHub may limit anonymous requests. WebMCP can inspect the same links with `inspect_github_diagram` and open a file with `open_github_diagram`. Opening requires the current revision and rejects dirty or blocked editor state instead of discarding work.

## Manual connection routes

Select a connection, then drag a **+** handle on a segment to add a waypoint, or choose **Add waypoint** in Properties and click the canvas. Drag the waypoint circles to refine the route. Adding a waypoint changes a straight connection to orthogonal routing. Select a point and use the arrow keys to nudge it or Delete to remove it; the Properties list also has removal buttons. Snap grid applies to waypoint placement and movement. Escape cancels placement or an in-progress drag.

Waypoints use fixed diagram coordinates when only one endpoint moves. When both endpoints move by the same amount in one action, their waypoints travel with them, including movement through nested zones or node containers. Moving one endpoint's container leaves external waypoints fixed. Resizing endpoints and Auto layout preserve manual points. Undo/Redo and project save/open retain them; SVG and PNG exports show the resulting route without editing handles. Mermaid exports retain structure and omit manual routing coordinates.

**Source attachment** and **Target attachment** force a side independently of the waypoints; connections spread their pins along that side. **Reset route** removes all manual points while retaining those side choices. Reset the route before switching back to Straight. Up to 100 waypoints are supported per connection.

Connections sharing a side start in an automatic order. The router can swap neighboring attachments when their nearby paths cross, accepting a native reroute only if it reduces that crossing without introducing crossings, contacts, overlaps, extra detours, or changes to unrelated connections. It holds the settled order during node, resize, and waypoint drags, then evaluates the arrangement on release. Automatic trials are bounded; ambiguous or conflicting arrangements retain the baseline.

Select an edge and use **Move up/down** under Source/Target order, or **Move left/right** on a top/bottom side, to choose the order yourself. This sets the whole side's stack; spacing remains automatic. The chosen order survives movement, resizing, undo, source edits with matching endpoints, and project save/open. New connections append after the chosen attachments; deleted or reconnected ends are removed from the saved stack. Side preferences remain available when an edge temporarily connects elsewhere. **Reset side order** releases the whole active side. **Reset route** keeps the order choice.

A manual order is authoritative, including a choice that creates a crossing. Fixed waypoints can still require adjustment: if moving a node makes two paths share a corridor, reorder the attachments and move the relevant waypoint to give them separate paths. For reordered outgoing terminals, the native router can arrive sideways at the first waypoint to avoid a new backtrack; actual waypoint coordinates remain unchanged. Mermaid export omits attachment-order preferences; project files retain them and image exports show the resulting paths.

A waypoint covered by, or within eight units of, an ordinary node shows a red conflict marker. The route temporarily skips that point and avoids the node, while retaining the point in the project. Select the connection to move the waypoint, or select and move the blocking node to restore the route. Zones and node-container interiors remain traversable.

The router checks for accidental backtracking where waypoint spans meet. It tries one local turn and accepts it only when the route gets no longer, all waypoint and attachment constraints remain intact, obstacles stay clear, and untouched spans and connections keep their paths. Otherwise it retains the original route. Explicit waypoint reversals remain supported. A small alignment step can still be necessary when a fixed waypoint and its target attachment are at different heights. Crossing bridges remain visible at waypoints within straight segments.

## Manual connection labels

Drag a connection's label to place it yourself, or click it and use the arrow keys to nudge it. Snap grid applies to the label centre. Each drag is one undoable edit; Escape cancels it. **Reset label position** in Properties restores automatic placement without changing the route or waypoints.

The label follows its connection when nodes move or the route changes. It retains its position along the route and its offset from the nearby route direction, including when the route turns. Manual placement respects your chosen position even when it overlaps another object; automatic labels avoid manual labels. Select an overlapping node or zone through Hierarchy to move it, or select the connection to drag its label again.

A dotted leader appears whenever the label's attachment point on the route lies outside the label box. It ends at the box border, with a dot on the route. Bringing the label back over that point removes the leader. Automatic labels retain the same collision avoidance and leader behavior.

Project save/open, Undo/Redo, Auto layout, and source changes with matching edge IDs and endpoints retain manual label preferences. SVG and PNG preserve the labels and leaders; Mermaid exports omit manual placement.

## Export a PowerPoint slide

Both PowerPoint entries under **File → Export** fit the diagram on one 16:9 slide with margins, regardless of the editor zoom or selection.

- **PowerPoint – editable shapes** exports native shapes, grouped node parts, text boxes and editable freeform connection paths. Edit the labels and colors in PowerPoint. Paths are not attached to the nodes for automatic rerouting; complex curves and icons may be simplified.
- **PowerPoint – exact picture** embeds one vector picture with a PNG fallback. Choose this to preserve the exact appearance.
- **Preview PowerPoint slide…** supports both formats and can include optional **speaker notes**. Check **Include node details in speaker notes** to add the visible nodes’ descriptions, notes, attributes, and source links. The notes follow the chosen export scope and exclude folded descendants. Quick exports stay visual-only. Check the notes before sharing: they may contain details that are not printed on the slide.

## Example designs for people and agents

Click **Examples** in the header or use **File → Examples…**. The gallery explains how each layout supports a task. **Open example copy** opens a detached editable project in its own tab, or reuses a pristine blank tab. The bundled originals stay unchanged.

| Purpose | Example | What to try |
| --- | --- | --- |
| Walk a process | [Stormwatch preview](diagrams/examples/stormwatch.svg) | Trace the verified path, then fold away operator detail. |
| Explain a risk | [The Field Notes Boundary preview](diagrams/examples/field-notes.svg) | Find restricted records by attribute; export an editable slide. |
| Compare options | [The Reading Room preview](diagrams/examples/reading-room.svg) | Reuse a card style or edit several cards at once. |

In an agent-enabled WebMCP browser, call `explore_designs` before drafting. Omit `purpose` to see all examples, or pass `process`, `risk`, or `compare`. The tool returns visual previews, editable projects, design rationale, and exercises without changing the active diagram. No model or API key is needed to serve the catalogue.

## Edit a selection together

Shift-select objects to see the settings they share in **Properties**. Nodes and zones can show their own descriptions together, and selected connections can share arrow and line styles. Common colors and line width can be changed across a selection; **Mixed** means the selected objects currently differ. Edits affect only the selected objects, one Undo step at a time.

## Diagram themes

Use **Diagram → Theme**. Choose Clean, Blueprint, Botanical, or Paper. Each card shows a small diagram preview. Clean retains the original white nodes and soft grey zones. Other themes use quiet node fills and coordinated stage colors. Stage colors follow object IDs, so moving, renaming or reordering a zone does not change its color. Nested zones shade their parent, including a parent's custom fill.

Themes set defaults. Each object's background and text color can be overridden independently in **Color** or **Properties**. **Theme** means the color follows the defaults; **Custom** means the object has an override. **Reset to theme** clears only that color. Changing a fill does not create a text override. Automatic text adjusts for readable contrast; explicit text colors remain your choice.

To recolor the whole diagram, tick **Replace custom colors in this diagram**, then choose a theme card. This clears custom colors on nodes, zones and connections (including connection label colors), even when you choose the current theme. Normal theme selection keeps custom colors, and Undo restores them.

A theme change is one Undo step. It changes no positions, sizes, routes, waypoints or label placements. Project JSON stores the optional `settings.theme` ID and explicit object color overrides. Older projects use Clean. Applying source preserves the theme and matching-ID overrides. New diagrams and newly opened Mermaid files start with Clean. SVG and PNG exports retain the theme; Mermaid source contains the structure.

## Source, saving, and exports

The editable model becomes authoritative after import. Visual edits generate normalized Mermaid; original comments, whitespace, and shorthand are not preserved. Property labels preview on every input, including node, zone, and edge labels. Labels, colors, Description and Notes preview valid typing while keeping one Undo entry for a continuous input session. Size fields commit when you leave the field or perform a canvas, toolbar, save, or export action. Invalid final hex values restore the previous color. An unapplied source draft remains separate and is retained through canvas edits, Undo, and Auto layout. Applying valid source preserves existing object centres by ID; a completely new diagram fits the viewport. Invalid or unsupported source retains the last valid diagram and draft.

**Diagram tabs.** Click a tab to switch diagrams without losing the canvas position, selection, draft source, or Undo/Redo. Review mode is remembered separately for each diagram. With a tab focused, use the arrow keys or Home/End to switch; Delete closes that tab. The amber dot means there are unsaved edits or unapplied Mermaid source. Closing a dirty tab asks before discarding; Save and Continue is available when the Mermaid draft has already been applied. Save and WebMCP document tools target only the active diagram. The open tab workspace is not restored as a group after reload; browser recovery keeps available unsaved copies separately.

**Open** connects a JSON project to its original disk file in browsers with the [File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access), using a secure origin such as this localhost server. **Save** or **Ctrl/Cmd+S** writes that working file; a new diagram asks for a location. **Save as…** chooses and connects another file only after a successful write. **Download a copy** retains the current connection and unsaved state. Opening Mermaid or an example imports a new diagram; its first project save creates JSON and does not overwrite the source.

**File → Autosave** is a browser preference, initially off. Your choice persists across New, Open, recovery and browser sessions, and is shared by tabs on the same origin. You can turn it on before choosing a file; it starts writing once a working file is connected. It saves after one second of idle time, including valid focused label, Description and Notes typing and Undo/Redo. Completed gestures save; cancelled gestures and unapplied popup previews do not. Saving keeps the editor usable and preserves the original typing session's Undo boundary. The footer shows the filename and **Unsaved changes**, **Saving…**, **Saved**, or a paused state. Changes made during a write remain unsaved until their own write succeeds.

File permission or write failures retain your edits and offer retry or a copy. An externally changed file pauses writing and offers **Reload file**, **Save as…**, or explicit **Overwrite**. Reload confirms replacement and validates the disk project before changing the current tab. Closing a dirty tab offers Save, Discard or Cancel. New and Open keep the previous tab intact, and new tabs and explicit reloads start fresh Undo histories. Opening an already-connected file switches to its existing diagram tab instead of reloading it. An explicit write finishes before another file action starts.

Browsers without direct file access use the existing upload/download flow. Save downloads a `.mermaid-project.json` and reports **Downloaded copy**; it cannot update the original file. The autosave preference remains available for use in a compatible browser. A blocked native picker downloads a copy for that attempt; the next click retries the picker without requiring a refresh. Existing working files keep using their retained handles. A failed Save as that downloads a copy keeps the original connection and unsaved state.

**File → Recent files…** lists the ten most recently opened or saved files. Local files reopen their current disk content through retained handles, subject to browser permission. Where handles cannot be retained, the list identifies a **Browser copy** and reopens its last imported content without claiming an original-file connection. Remove an entry with its × button. Cancelled and invalid imports are excluded. Recent history uses browser IndexedDB; blocked storage retains a list for the current session.

Project JSON remains version 1 and retains the evolved structure, membership, positions, dimensions, routes, appearance, context, settings and canvas view. Open restores it without Auto layout. Legacy crowded geometry is repaired and marked for saving. File handles, autosave preferences and Undo history are separate from project JSON.

The browser also keeps a recovery copy of unsaved valid edits and any unapplied Mermaid draft. After refresh/crash, **Restore recovery** restores those edits with your autosave preference retained and no assumed disk permission. Use Save to choose or reconnect the original working file. **File → Browser recovery…** exposes available copies when reopening a tab/session without its previous tab identity. A new tab does not automatically offer another active tab's recovery; restoring such a copy retains the other tab's record. Restore returns a copy to its own diagram tab and offers the next available recovery from the same window. Recovery is explicitly labelled and is never treated as a disk save. It depends on available browser storage and is separate per tab; private browsing, cleared storage or quota limits can prevent recovery.

Nodes and zones have a **Show description** checkbox in Properties and object actions. It displays the description on the canvas while retaining the label in the hierarchy and Mermaid source. Descriptions wrap at spaces; parent nodes and zones reserve a taller header above their children. The toggle persists in JSON, clipboard sections and SVG/PNG exports. Shape menus include small shape previews.

## Copy and paste

Select one or more objects and use **Ctrl/Cmd+C/V**, **Edit → Copy/Paste**, or the object/canvas menu. **Paste here** centres the section on the chosen canvas point. Keyboard paste offsets repeated copies and reveals sections whose original coordinates are offscreen. The system clipboard carries a versioned diagram fragment, so whole sections can move between projects and tabs; if a browser blocks menu clipboard access, use the keyboard shortcuts on the canvas.

Copying a zone or parent node includes every descendant, including collapsed children. Selecting an ancestor and child copies the child once. Connections between copied endpoints are included automatically; connections to uncopied objects stay behind. Each paste remaps object IDs, parents, endpoints and attachment-order keys, preserving relative arrangement, explicit styles, context, dimensions, nesting, waypoints and manual label preferences. Inherited styles follow the destination theme/font. Existing routing and clearance apply. The pasted section is selected, is one Undo step and participates in autosave. Copy itself creates no edit.

A connection-only selection can be duplicated between the same existing endpoints in its original open diagram. Include its endpoint nodes to paste it into another diagram. Clipboard operations in Source, Properties and other text fields retain normal text behaviour.

**Export** offers:

- **SVG**, **PNG**, and **JPEG (high quality)** use the complete current arrangement, with embedded styling and no editing handles. JPEG uses a white background and renders at up to 3× scale; choose PNG for lossless images.
- **PDF (one page)** fits the visible diagram to A4, choosing portrait or landscape to suit the layout. Open node links directly from the page. The drawing is a high-resolution image on the PDF page, not editable PDF shapes. A collapsed branch remains hidden, just as on the canvas.
- **Editable draw.io** downloads a `.drawio` project. Open it in draw.io or diagrams.net to edit the nodes, groups, labels and attached connections. It includes the full diagram, with groups expanded so children hidden in Studio remain editable. Some specialised styles look different in draw.io; retain the Studio project if you need an exact round trip.
- **PowerPoint deck from tabs…** selects and orders open diagrams, one fitted widescreen slide per tab. Choose editable shapes or exact pictures and optionally include visible node details in each slide’s speaker notes. Includes unsaved canvas edits, not unapplied Mermaid source. Existing tabs and files are not changed.
- **HTML (view-only)** downloads one self-contained web page with the visible diagram as a sharp, fitted vector image. No editor, scripts, clickable node links, or separate assets. Open it offline, send it as a file, or host it on a static web server. Only share diagrams appropriate for the audience.
- **HTML (with links and full context)** is a standalone, read-only review page. Linked nodes open their sources, and the details list includes descriptions, notes, attributes and connections. It embeds the same complete project JSON as a native save, including collapsed or visually hidden content, for agents or later import. No app, scripts or separate assets are needed. Use the plain view-only option when recipients should only see the visible drawing.
- These downloads are produced in the browser. Exporting does not send your diagram to a conversion service.
- **Mermaid** describing the current supported structure. Container nodes become nested Mermaid subgraphs, with reserved `%% diagram-studio-container` comments recording their shapes for this editor. Standard Mermaid renders these as subgraphs; reopening a project retains the exact parent-node appearance and manual arrangement. Importing a Mermaid export generates a fresh initial layout and restores the container shapes. Empty labels use a zero-width entity in generated Mermaid.

## Supported scope

Editable `flowchart` and `graph` definitions; nested subgraphs as zones; rectangle, rounded rectangle, diamond, circle, and database-cylinder nodes; normal/dashed/thick edges; directed, undirected, and bidirectional arrows; parallel connections and self-loops. The editor supports node/zone background and font colors and a shared diagram font size. Imported custom Mermaid styling is outside the supported subset. Unsupported shapes, custom styles/classes, Markdown formatting, accessibility metadata, callbacks/links, advanced assets, HTML other than line breaks, and other diagram types are rejected with an explanation.

Projects support up to 500 nodes/zones and 1,000 connections. Orthogonal paths avoid ordinary node bounds and pass freely through zones and parent-node interiors, including their titles. Titles sit above connections with translucent backing, keeping crossing lines visible but subdued. Automatic edge labels avoid nodes, titles, arrowheads, and other labels; displaced labels use a stronger dotted leader to identify their connection. Exports preserve these appearances. Layers, collaboration, and other Mermaid diagram types are deferred as specified in [SPEC.md](SPEC.md).

## Libraries and distribution

All runtime assets are in `vendor/`. See [third-party licences](vendor/THIRD-PARTY-LICENSES.md), [libavoid source/build/replacement instructions](vendor/libavoid/SOURCE.md), and [ELK source notices](vendor/source/README.md). Preserve licence files, notices, and included source archives when redistributing this app. Library documentation/source links are attribution, not runtime dependencies.

The application modules are ordinary HTML/CSS/JavaScript. To reproduce the Mermaid bundle during development, use Node.js 22.12 or later:

```sh
npm ci --ignore-scripts
npm run build:vendor
```

This development command downloads the pinned dependencies and bundles Mermaid 12.0.0 with its ELK implementation. It also collects contributing package licences and writes a build manifest. libavoid-js 0.5.0-beta.5 is distributed separately as its unmodified wrapper and WASM.

## Verify

```sh
npm test
```

These model and routing tests use Node's built-in test runner and the local WASM; no installed npm dependencies are needed. With the local server running, open [browser regression tests](http://127.0.0.1:8000/tests/browser.html) , [UI acceptance tests](http://127.0.0.1:8000/tests/ui.html), and [file/clipboard acceptance tests](http://127.0.0.1:8000/tests/storage.html). All pages report results automatically. The file/clipboard harness supplies controlled file handles and clipboard permission results while exercising the actual UI handlers, including failure, conflict, recovery and concurrency paths. The UI harness exercises real app handlers and inspects generated project/export blobs; it substitutes capture for synthetic pointer gestures and suppresses repeated test downloads. Native pointer and file-picker checks are recorded separately in [tests/ACCEPTANCE.md](tests/ACCEPTANCE.md).

Earlier native automation scripts are retained for the preceding controls revisions. With Playwright and Chromium available, run `DIAGRAM_URL=http://127.0.0.1:8000 node tests/native-controls.cjs` for selection bars, menus, popup editors, attachment controls, mobile layouts, keyboard access, and native touch gestures. It builds an orchard supply diagram through the UI and saves evidence in `tests/artifacts/controls/`. Run `tests/native-attachments.cjs` for attachment checks or `tests/native-zones.cjs` for zone alignment, fitting, padding and resize checks. All use native input, file pickers, save/reopen, and image exports. `CHROMIUM_PATH` can select a browser executable.

Run `DIAGRAM_URL=http://127.0.0.1:8000 node tests/native-themes.cjs` for theme and override user sessions. It builds a Moonlight seed library from Mermaid, edits it through the UI, and checks desktop, keyboard, mobile touch, Undo, source edits, layout, save/open and exports. Screenshots and results are saved in `tests/artifacts/themes/`.

The [Southartica architecture diagram](diagrams/architecture/README.md) maps the application with Blueprint, complete project descriptions and working notes. Its editable JSON retains context and arrangement; the companion Mermaid file retains the structure.


## Mermaid extensions and agent tools

Human and Agent actor presets use the local `studio` icon pack. The Shape menu also
includes stadium, hexagon, document, cloud, Mermaid person and configurable icons.
For a rectangle or rounded rectangle, use **Properties → Appearance → Icon beside label**. Choose a bundled icon or remove it without replacing the box or its attachment points.

Choose **Shape → Icon**, then click the icon preview in Properties to open the
searchable picker. Browse all packs or filter Studio, Tabler, Lucide, Carbon, Phosphor,
Fluent Color and SVG Logos. The six full Iconify packs provide 23,729 icons, alongside
our five Studio icons. Search names or references, such as `tabler:ai-agent`,
`lucide:bot` or `logos:redis`. Human/person and agent/robot searches find actor icons.
Keyboard arrows navigate the results; Enter selects, Escape cancels. **Show more**
extends browsing without creating thousands of preview elements at once.

All pack data is bundled in `vendor/icons/`; only the required packs load from app
assets. No icon API or CDN is contacted, including on GitHub Pages. Wide logos retain
their proportions, monochrome icons follow Text color, and coloured icons retain their
original palette. SVG/PNG exports embed the artwork. Unknown references show a question
mark. Properties retains a manual reference field, background, size and label position.
Actor containers keep a small icon in the header. Pack versions, sources and full
licenses are in [vendor/icons/README.md](vendor/icons/README.md). Rebuild with
`npm ci` and `npm run build:icons`.

Select **Text format → Markdown** to use **bold**, *italic* or ***both*** in labels
and displayed descriptions. Line breaks and escaped markers are supported; plain
text stays literal. HTML, links, lists and code are intentionally outside this scope.

Mermaid imports accept common `classDef`, `class`, `style` and `linkStyle` properties:
fill, text color, stroke color, width and solid/dashed lines. Exports carry resolved
colors from the theme and custom appearance. **Portable Mermaid** replaces newer
shapes/icons with traditional labeled shapes; editor comments restore those fields
on reimport. Standard icon syntax needs a Mermaid version supporting icons; renderers
without the referenced pack use Mermaid’s native missing-icon fallback. Portable
exports keep readable labels and traditional shapes without needing any icon pack.

Use the canvas chevron or **Collapse/Expand container** in Properties/actions to hide
children. To hide the canvas chevron and keep the container expanded, select it and turn off **Properties → Structure → Collapsible**. This does not ungroup children or remove the independent Hierarchy tree toggle. External connections attach to the collapsed group, while the project keeps
real endpoints, expanded dimensions, positions and nested collapse settings. Selecting
a hidden item in Hierarchy expands its ancestors. Expand a group before adjusting a
hidden node’s attachment order. JSON and clipboard copies retain all hidden content.

On browsers that expose WebMCP, the editor registers its tools automatically. Start with **explore_designs** for layout ideas and previews, or **get_diagram** for the current file:
`get_diagram`, `edit_diagram`, `apply_mermaid`, `arrange_diagram`, `export_diagram`.
An agent reads the current revision before editing. Batches commit as one Undo step;
stale, invalid, cancelled and conflicting requests leave the project intact. Tools
respect source drafts, active edits and file conflicts, and successful changes follow
the existing autosave preference. Export tools return content without triggering a
download. No JavaScript execution or filesystem handles are exposed.

WebMCP remains an experimental browser API and requires a compatible agent-enabled
browser in a secure context (HTTPS or localhost). Ordinary editing works when the API
is absent. The implementation feature-detects `document.modelContext` and the legacy
navigator interface. See [Chrome’s imperative API documentation](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
and the [WebMCP draft](https://webmachinelearning.github.io/webmcp/).

The acceptance specification is [EXTENSIONS-SPEC.md](EXTENSIONS-SPEC.md). Run `npm test`
for model/routing/tool tests. With the local server running, open `tests/browser.html`,
`tests/ui.html`, `tests/storage.html`, `tests/extensions.html` and
`tests/extensions-ui.html` and `tests/icons.html` for real Mermaid, UI, persistence,
local icon packs and native WebMCP tests.
The native WebMCP cases need a browser providing `modelContext.getTools/executeTool`.

### Present or make room to edit

Use **View → Presentation Mode** for a read-only, full-window view. Drag or use arrow keys to pan; scroll, pinch or use the zoom buttons to zoom. **Fit diagram** resets the view, **Full screen** hides browser chrome when supported, and **Back to editor** (or Escape) returns to the unchanged editor.

In the editor, the arrows in the panel headers hide each panel independently. Use the arrow in its slim side dock to reopen it without placing buttons over the drawing. The left arrow remembers whether you were using Hierarchy or Mermaid source, including an unapplied source draft. On phones, use the Properties toolbar button to open the inspector sheet.

### Find an example by category

Open **Examples** to see all three expandable categories and their counts at once: **Design patterns**, **AWS architectures**, and **Kanban workflows**. Expand a category to browse compact tiles, or use the filter to jump directly to it. The AWS examples adapt named Well-Architected figures and link to the official sources; review notes distinguish observations from the reference design. The Kanban boards document a process and its handoffs; they are not live queues. Each example opens as an editable copy.

In WebMCP, use read-only `explore_designs({category:"aws-architecture"})` or
`explore_designs({category:"kanban-workflows"})`. The existing `purpose` filter still works,
and can be combined with `category`. Omit both for the whole catalogue.

### Draw with a browser agent without WebMCP

Give the agent the normal editor link and your drawing brief. **Imagine a diagram** shows a complete JSON example and a labelled **Diagram JSON** input. The agent can author one complete layout and select **Draw diagram** to open an editable draft. Link directly to `viewer.html#imagine` to open the panel on arrival. No account integration, clipboard permission or developer tools required.

**Revise the current diagram** exposes an Imagined Layout on demand, with anonymous IDs and no real labels, notes or links unless selected. Keep the revision token and IDs for objects being revised. The result opens beside the original by default. For an eligible local Edit tab without a pending source draft, explicitly select **Replace current tab** to commit the revision as one Undo step.

In **Imagine a diagram → Icons**, use the exact `pack:name` references shown beside common roles, or filter **Browse or search all icon packs**. Add `"shape":"icon"` and `"icon":"studio:agent"` (for example) to a node; no file uploads, extensions or WebMCP are needed. Choose the **Agent reviews a document** example for ready-to-draw icon JSON.

For technical diagrams, choose **Technical metadata · identity gateway** for a worked example. Use `description` and `notes` for useful context and `attributes` on nodes for searchable facts such as `Access: Read only`. Existing labels, notes, attributes and links stay out of shared revision context unless explicitly selected.

### Dedicated agent entry point

Use [`agent.html`](https://deepbluedave.github.io/mermaid-viewer/agent.html) when you can give the agent a direct link. The example, form, optional icon lookup, and [JSON schema](imagined-layout.schema.json) are all available from the same page before the editor loads. Submit one layout, then view the editable draft in the Studio frame. To revise a supported authored layout, read the current JSON and retain its revision token; every submission opens a separate draft tab. Closing or reloading the page is not a substitute for saving an editable project.

The [Drawing Playbook](https://deepbluedave.github.io/mermaid-viewer/agent.html#drawing-playbook) teaches agents to solve graph semantics and geometry before submitting. It includes verified worked layouts for icons, decision workflows and physical plans. Invalid midpoint routes report the actual ports and, when appropriate, a candidate elbow to check for clearance.
