---
title: Scroll
description: Pan and zoom a chart with many nodes.
---

This chart shows the first 15 % of its drawing and uses [chartjs-plugin-zoom](https://www.chartjs.org/chartjs-plugin-zoom/latest/) to move and zoom it. Swipe or drag to move the drawing; the sources move with the targets. Two fingers on a touchpad, or the wheel, over the chart move it too; when the drawing is at its end in that direction, the page scrolls. chartjs-plugin-zoom does not pan with the wheel, so the sample adds a small plugin for that. Pinch, or hold `Ctrl` and turn the wheel, to zoom. On a touch screen a swipe that starts on the chart does not scroll the page, so start it outside the chart for that. See [Visible part](/usage/#visible-part) in Usage.

```js chart-editor
// <block:data:1>
const flows = Array.from({ length: 150 }, (_, i) => ({
  from: `Source ${(i % 8) + 1}`,
  to: `Target ${i + 1}`,
  flow: 1 + (i % 3),
}))
// </block:data>

// <block:wheelPan:2>
const wheelPan = {
  id: 'wheelPan',
  start(chart) {
    chart.wheelPan = (event) => {
      if (event.ctrlKey || !event.cancelable) return
      const { min } = chart.scales.y
      chart.pan({ y: -event.deltaY * (event.deltaMode === 1 ? 16 : 1) }, undefined, 'none')
      if (chart.scales.y.min !== min) event.preventDefault()
    }
    // Chart.js listens passively, which cannot stop the page from scrolling
    chart.canvas.addEventListener('wheel', chart.wheelPan, { passive: false })
  },
  beforeDestroy(chart) {
    chart.canvas.removeEventListener('wheel', chart.wheelPan)
  },
}
// </block:wheelPan>

// <block:config:0>
const config = {
  type: 'sankey',
  plugins: [wheelPan],
  data: {
    datasets: [
      {
        label: 'Scroll',
        data: flows,
      },
    ],
  },
  options: {
    aspectRatio: 1,
    colorFrom: (context) => Utils.getColor(context.dataset.data[context.dataIndex].from),
    colorTo: (context) => Utils.getColor(context.dataset.data[context.dataIndex].from),
    scales: {
      y: { min: 0, max: 0.15 },
    },
    plugins: {
      zoom: {
        limits: {
          x: { min: 0, max: 1 },
          y: { min: 0, max: 1 },
        },
        pan: { enabled: true, mode: 'y' },
        zoom: {
          mode: 'y',
          pinch: { enabled: true },
          wheel: { enabled: true, modifierKey: 'ctrl' },
        },
      },
    },
  },
}
// </block:config>

module.exports = {
  config,
}
```
