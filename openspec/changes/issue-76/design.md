## Decisions

### The layout ignores the scales

The drawing is laid out in pixels in the whole chart area. A finished pixel is a share of the area (0 to 1), and `getPixelForValue` of the scale gives its new place. At 0 to 1 the layout is used as it is.

### One linear map per axis

Bars and flow bands are mapped along both axes. The same mapping stretches a back flow's stroke and turns for drawing and hit testing. No column is treated differently, and no plugin is known by name.

### Chart.js clips

The dataset `clip` default is scriptable: a zoomed axis is clipped to the chart area, the other one is not.
