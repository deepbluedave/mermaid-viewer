# Diagram Studio examples

The [agent guide](https://deepbluedave.github.io/mermaid-viewer/agent.md) is sufficient to author without a browser. Use examples when a technique is useful, not as templates or constraints.

## Bundled icons

AI agent: `studio:agent`; reviewer: `studio:human`; document: `lucide:file-text`; repository: `logos:github-icon`; system: `studio:server`; cloud: `studio:cloud`. Other IDs use a pack prefix and icon name from the [bundled manifest](https://deepbluedave.github.io/mermaid-viewer/vendor/icons/manifest.json).

An icon-shaped node uses a 48 × 48 default glyph. With its label below, the glyph top-left is (x + (width − 48)/2, y + 8); calculate ports on that glyph, not the card’s full bounds. In the icon turn example, west (296,652) and south (120,496) meet at (120,652).

### Worked examples: ready-to-import JSON

- [Two icons · straightforward handoff](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-starter.imagined.json): icon-shaped nodes with a straight connection and sample metadata.
- [Label icons · repository and agent](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-label-icons.imagined.json): an icon beside the label inside each rounded card.
- [Canvas text · highlight an approval rule](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-canvas-text.imagined.json): one Markdown description on the canvas, with plain labels and off-canvas detail on neighboring nodes.
- [Icon turn · restore prior release](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-icon-turn.imagined.json): a precise elbow between icon-shaped nodes.
- [Decision workflow · invoice exception](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-decision.imagined.json): a decision with a main path and an exception branch.
- [Physical layout · two workshop floors](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agent-floor.imagined.json): rooms inside two floor plans, joined by a stair route. For a scaled plan, use consistent canvas units per metre. After opening it, choose **View → Graph Paper view**, then **Units…** on the toolbar, and save a native Studio project to keep that calibration.
- [Release review JSON](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/release-review.imagined.json): wrapped labels and a separate return lane. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/release-review.svg).

### Larger design references: Studio project JSON

These show more detailed layouts. Inspect them as data to learn from their geometry and styling. They are Studio projects, not the standalone format you should return.

- [AWS three-zone architecture project JSON](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/aws-multi-az.mermaid-project.json): nested cloud boundaries and shared regional services. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/aws-multi-az.svg).
- [Invoice exception workflow project JSON](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-invoice-exceptions.mermaid-project.json): stages, ownership and outcomes. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-invoice-exceptions.svg).
- [Kanban instance board · museum website release](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-museum-release.mermaid-project.json): a worked snapshot with named owners, human capacity limits with dashed open slots, an in-place blocker, and explicit rules for moving work. Unlike a workflow diagram, columns show where work is now, and the board makes the next decision visible. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-museum-release.svg).
- [Kanban workflow design · museum website release](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-museum-release-process.mermaid-project.json): the companion view defines the same columns by human, agent or system ownership, inputs, outputs, separate drafting and evidence-checking agents, automated checks, a distinct publishing step, and what happens when work cannot move. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/kanban-museum-release-process.svg).
- [Threat assessment · read-only card-account agent](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agentic-threat-control-matrix.mermaid-project.json): a worked matrix with independently tracked controls and evidence that links specific OWASP or MITRE ATLAS entries where they fit, separates required behaviour from proposed tools, and keeps missing controls or evidence visible. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/agentic-threat-control-matrix.svg). Let the scenario determine how many controls and mappings it needs.
- [AWS Well-Architected · event-driven order intake](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/aws-event-driven-order-intake.mermaid-project.json): a worked serverless architecture with service icons inside labelled cards, an atomic order and event write, independent consumers, and a separate failure and recovery band. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/aws-event-driven-order-intake.svg).
- [LangGraph · multi-agent supplier review](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/langgraph-supplier-review.mermaid-project.json): a cloud-neutral orchestration diagram with parallel specialists, a human decision, a guarded write, and a separate runtime dependency band. [SVG preview](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/langgraph-supplier-review.svg).
- [SABSA matrix · delegated card-account access](https://deepbluedave.github.io/mermaid-viewer/diagrams/examples/sabsa-card-agent.mermaid-project.json): a fictional, read-only example that traces decisions from business intent to operating evidence. Notice the short decisions on the canvas, the technical detail in notes, and the four review decisions beneath the matrix.
