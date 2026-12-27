## Purpose

How the visible part of a Sankey chart is chosen, drawn and hit.

## ADDED Requirements

### Requirement: The default bounds keep the layout

A chart whose scales show exactly 0 to 1 SHALL be drawn as laid out in the chart area, also when minimum sizes do not fit it.

#### Scenario: Back to the full range

- **WHEN** the bounds return to 0 and 1
- **THEN** every node is where it was before zooming

### Requirement: The scales place the whole drawing

Both scales SHALL run from 0 to 1 over the chart area, 0 at the top and left. Every node and flow SHALL be moved by the same linear map per axis, in both orientations, turn radii by the smaller factor.

#### Scenario: Bounds on both axes

- **WHEN** bounds are set
- **THEN** a node's edges are at the pixels the scales give for their shares

### Requirement: Clipped content is not drawn or hit

While a scale shows something else than 0 to 1, the `'sankey'` mode SHALL find nothing outside the chart area, tooltips SHALL point inside it, and each zoomed axis SHALL be clipped to it. An axis that is not zoomed SHALL NOT be clipped.

#### Scenario: A flow outside

- **WHEN** the pointer is where a flow outside the visible part would be
- **THEN** no item is found
