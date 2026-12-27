import zoomPlugin from 'chartjs-plugin-zoom'
import { acquireChart } from 'chartjs-test-utils'

// The `x` and `y` scales place the finished drawing, from 0 to 1 over the chart
// area, and what leaves the area is neither drawn nor found.
const data = Array.from({ length: 200 }, (_, i) => ({
  flow: 1,
  from: `S${Math.floor(i / 50)}`,
  to: `T${i}`,
}))

const build = ({ orientation = 'horizontal', padding = 50, plugins, scales, ...dataset } = {}) =>
  acquireChart(
    {
      data: { datasets: [{ data, orientation, ...dataset }] },
      options: {
        animation: false,
        layout: { padding },
        maintainAspectRatio: false,
        plugins,
        responsive: false,
        scales,
      },
      type: 'sankey',
    },
    { canvas: { height: 600, width: 800 } }
  )

const node = (chart, key) => chart.getDatasetMeta(0).nodes.find((n) => n.node.key === key)
const rect = (chart, key) => {
  const { height, width, x, y } = node(chart, key)
  return { height, width, x, y }
}
const show = (chart, bounds) => {
  for (const [axis, [min, max]] of Object.entries(bounds)) {
    Object.assign(chart.options.scales[axis], { max, min })
  }
  chart.update('none')
}
const inArea = ({ x, y }, { bottom, left, right, top }) =>
  x >= left && x <= right && y >= top && y <= bottom
const empty = (chart, x, y, width, height) =>
  !chart.ctx.getImageData(x, y, width, height).data.some((value) => value !== 0)

describe('visible part', () => {
  it.each(['horizontal', 'vertical'])(
    'moves and enlarges the whole %s drawing by the scales',
    (orientation) => {
      const chart = build({ orientation })
      const { bottom, left, right, top } = chart.chartArea
      const keys = ['S0', 'S3', 'T0', 'T199']
      const before = keys.map((key) => rect(chart, key))
      show(chart, { x: [0.1, 0.6], y: [0.2, 0.45] })
      const { x: xScale, y: yScale } = chart.scales
      const atX = (p) => xScale.getPixelForValue((p - left) / (right - left))
      const atY = (p) => yScale.getPixelForValue((p - top) / (bottom - top))
      keys.forEach((key, i) => {
        const was = before[i]
        const is = rect(chart, key)
        expect(is.x).toBeCloseTo(atX(was.x), 6)
        expect(is.y).toBeCloseTo(atY(was.y), 6)
        expect(is.x + is.width).toBeCloseTo(atX(was.x + was.width), 6)
        expect(is.y + is.height).toBeCloseTo(atY(was.y + was.height), 6)
      })
    }
  )

  it('gives the unzoomed layout at 0 to 1, also when nodeMinSize does not fit', () => {
    const chart = build({ nodeMinSize: 12, scales: { x: { max: 1, min: 0 } } })
    const before = rect(chart, 'T0')
    expect(before.y).toBeLessThan(chart.chartArea.top)
    show(chart, { y: [0, 0.5] })
    expect(rect(chart, 'T0')).not.toEqual(before)
    show(chart, { y: [0, 1] })
    expect(rect(chart, 'T0')).toEqual(before)
  })

  it.each([
    ['horizontal', 'y'],
    ['vertical', 'x'],
  ])('draws nothing outside the chart area of a zoomed %s chart', (orientation, axis) => {
    const chart = build({ orientation })
    show(chart, { x: [0.25, 0.75], y: [0.25, 0.75] })
    const { bottom, left, right, top } = chart.chartArea
    expect(empty(chart, 0, 0, left - 1, 600)).toBe(true)
    expect(empty(chart, Math.ceil(right) + 1, 0, 800 - Math.ceil(right) - 1, 600)).toBe(true)
    expect(empty(chart, 0, 0, 800, top - 1)).toBe(true)
    expect(empty(chart, 0, Math.ceil(bottom) + 1, 800, 600 - Math.ceil(bottom) - 1)).toBe(true)
    expect(chart.scales[axis].max).toBe(0.75)
  })

  it('does not cut an axis that is not zoomed', () => {
    const chart = build({ nodeMinSize: 12 })
    show(chart, { x: [0, 0.9] })
    expect(empty(chart, 0, 0, 800, chart.chartArea.top - 1)).toBe(false)
  })

  it('neither finds nor points at what is outside', () => {
    const chart = build()
    show(chart, { y: [0.85, 1] })
    const flow = chart.getDatasetMeta(0).data.find((f) => f.getCenterPoint().y < 40)
    for (const element of [flow, node(chart, 'T0')]) {
      const event = { native: true, ...element.getCenterPoint() }
      expect(chart.getElementsAtEventForMode(event, 'sankey', { intersect: true })).toEqual([])
      expect(inArea(element.tooltipPosition(), chart.chartArea)).toBe(true)
    }
  })

  describe('with chartjs-plugin-zoom', () => {
    beforeAll(() => Chart.register(zoomPlugin))
    afterAll(() => Chart.unregister(zoomPlugin))

    const zoom = {
      limits: { x: { max: 1, min: 0 }, y: { max: 1, min: 0 } },
      pan: { enabled: true },
      zoom: { wheel: { enabled: true, modifierKey: 'ctrl' } },
    }

    it('keeps a point of the drawing at its scale value through zoom and pan', () => {
      const chart = build({ plugins: { zoom } })
      const scale = () => chart.scales.y
      const before = rect(chart, 'T100')
      const value = scale().getValueForPixel(before.y)
      const stays = () =>
        expect(rect(chart, 'T100').y).toBeCloseTo(scale().getPixelForValue(value), 6)

      chart.zoomScale('y', { max: 0.55, min: 0.4 }, 'none')
      expect(rect(chart, 'T100').height).toBeGreaterThan(before.height * 2)
      stays()
      const zoomed = rect(chart, 'T100').y
      chart.pan({ y: -100 }, undefined, 'none')
      expect(rect(chart, 'T100').y).toBeCloseTo(zoomed - 100, -1)
      stays()
      chart.resetZoom('none')
      expect(rect(chart, 'T100')).toEqual(before)
    })
  })
})
