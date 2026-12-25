## Why

A chart with a few sources and hundreds of targets is unreadable when everything is fitted into the canvas, and a canvas of several thousand pixels is slow to draw (https://github.com/kurkle/chartjs-chart-sankey/issues/76). Chart.js features that work through scales, pan and zoom among them, did nothing on a sankey chart.

## What Changes

- The `x` and `y` scales place the whole drawing, so they choose the visible part and chartjs-plugin-zoom works.
- While zoomed, content outside the chart area is clipped and not hit.
- The Scroll sample uses chartjs-plugin-zoom. The package adds no input handling and no runtime dependency.

A chart whose scales show 0 to 1 is unchanged. A chart that sets `min` or `max` on a scale, or uses the zoom plugin, is drawn differently.

## Capabilities

### New Capabilities

- `scrolling`: how the visible part of a chart is chosen, drawn and hit.
