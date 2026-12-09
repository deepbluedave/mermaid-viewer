# Diagram Studio QA examples

Three fictional diagrams for quick editor checks. Start the local server as
described in the [main README](../../README.md). In Diagram Studio, use
**File → Open…** to open a downloaded example; the two Mermaid sources can
also be pasted into **View → Mermaid source** and applied. Edit a copy if you
want to keep the fixture unchanged.

| Example | What to try | Expected result |
| --- | --- | --- |
| [Library book drop](library-book-drop.mmd) | Open the Mermaid file; rename “Check at the desk” in Properties; Undo, then Redo. | Six nodes and five connections. The decision has Yes/No routes; the catalogue connection is dashed. Undo and Redo affect only the rename. |
| [Repair café handoff](repair-cafe-handoff.mermaid-project.json) | Expand “Repair bench,” inspect “Check condition” in Properties, then collapse the bench again. Save a JSON copy and reopen it. | Five model nodes, two nested zones and four connections. A collapsed bench hides two nodes and their internal connection, but the edge to “Ready to lend” stays visible. The hidden description, Notes, custom colours and collapsed state survive JSON reopen. |
| [Weather station routing](weather-station-routing.mmd) | Open the Mermaid file; use Fit diagram; select the two mast-to-relay edges in turn and inspect the relay self-loop. Try Auto layout, Undo, then SVG export. | Five nodes, eight labelled connections. The solid/dashed parallel paths and retry loop remain distinct. Auto layout can be undone; the SVG contains the routes without editor controls. |

The browser regression suite opens/imports the fixtures, checks their
structure and verifies the routed scene in Chrome. It does not write to the
original fixture files.
