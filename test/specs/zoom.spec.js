import { animator } from 'chart.js'
import zoomPlugin from 'chartjs-plugin-zoom'
import { acquireChart } from 'chartjs-test-utils'

// The `x` and `y` scales place the finished drawing, from 0 to 1 over the chart
// area, and what leaves the area is neither drawn nor found.
const data = Array.from({ length: 200 }, (_, i) => ({
  flow: 1,
  from: `S${Math.floor(i / 50)}`,
  to: `T${i}`,
}))

const build = ({
  orientation = 'horizontal',
  padding = 50,
  plugins,
  scales,
  animation = false,
  devicePixelRatio,
  ...dataset
} = {}) =>
  acquireChart(
    {
      data: { datasets: [{ data, orientation, ...dataset }] },
      options: {
        animation,
        devicePixelRatio,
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

const cycle = [
  { flow: 10, from: 'A', to: 'B' },
  { flow: 10, from: 'B', to: 'C' },
  { flow: 3, from: 'C', to: 'A' },
]
const red = [255, 0, 0, 255]
const colorAt = (chart, { x, y }) =>
  Array.from(
    chart.ctx.getImageData(
      Math.floor(x * chart.currentDevicePixelRatio),
      Math.floor(y * chart.currentDevicePixelRatio),
      1,
      1
    ).data
  )
const hitAt = (chart, point, final = false) =>
  chart.getElementsAtEventForMode({ native: true, ...point }, 'sankey', { intersect: true }, final)
const buildCycle = (options = {}) =>
  build({
    data: cycle,
    flowColor: ({ dataIndex }) => (dataIndex === 2 ? '#f00' : '#00f'),
    padding: 0,
    ...options,
  })

describe('visible part', () => {
  it.each(
    ['horizontal', 'vertical'].flatMap((orientation) =>
      ['generated gradient', 'supplied gradient', 'supplied pattern'].map((name) => [
        orientation,
        name,
      ])
    )
  )(
    'keeps canvas paint in chart coordinates on a zoomed %s back flow with %s',
    (orientation, name) => {
      const axis = orientation === 'horizontal' ? 'y' : 'x'
      const chart = buildCycle({ devicePixelRatio: 2, orientation })
      const { ctx } = chart
      const back = chart.getDatasetMeta(0).data[2]
      const at = (u, w) => (axis === 'y' ? [u, w] : [w, u])
      show(chart, { [axis]: [0, 0.5] })
      const { points, radius, radius2, t, tAlong } = back.route
      const samples = [
        at(points[1].u - (radius * tAlong) / t / 2, points[1].w + 10),
        at(points[4].u + (radius2 * tAlong) / t / 2, points[4].w + 10),
      ]
      const gradient = (from, to) => {
        const paint = ctx.createLinearGradient(...at(from, 0), ...at(to, 0))
        paint.addColorStop(0, '#f00')
        paint.addColorStop(1, '#008000')
        return paint
      }
      const tile = document.createElement('canvas')
      tile.width = 960
      tile.height = 960
      const tileCtx = tile.getContext('2d')
      tileCtx.fillStyle = '#1254ab'
      tileCtx.fillRect(0, 0, 960, 960)
      tileCtx.fillStyle = '#e5c311'
      tileCtx.fillRect(0, 0, 300, 240)
      const pattern = ctx.createPattern(tile, 'repeat')
      pattern.setTransform(new DOMMatrix().translate(13, 17).scale(1.1))
      Object.assign(back.options, { alpha: 1, colorFrom: '#f00', colorTo: '#008000' })
      const clear = () => ctx.clearRect(0, 0, chart.width, chart.height)
      const pixels = () => samples.map(([x, y]) => colorAt(chart, { x, y }))
      const reference = (paint) => {
        clear()
        ctx.fillStyle = paint
        ctx.fillRect(0, 0, chart.width, chart.height)
        return pixels()
      }
      const paints = {
        'generated gradient': gradient(points[0].u, points.at(-1).u),
        'supplied gradient': gradient(0, 400),
        'supplied pattern': pattern,
      }
      const paint = paints[name]
      const expected = reference(paint)
      clear()
      back.options.flowColor = name === 'generated gradient' ? null : paint
      const transform = ctx.getTransform().toString()
      back.draw(ctx)
      expect(pixels()).toEqual(expected)
      expect(ctx.getTransform().toString()).toBe(transform)
      if (paint === pattern) expect(reference(pattern)).toEqual(expected)

      clear()
      const [[x, y]] = samples
      ctx.save()
      ctx.beginPath()
      ctx.rect(x - 3, y - 3, 6, 6)
      ctx.clip()
      back.draw(ctx)
      ctx.restore()
      expect(pixels()).toEqual([expected[0], [0, 0, 0, 0]])
    }
  )

  it.each([
    ['horizontal', 'y'],
    ['vertical', 'x'],
  ])('draws and hits a back flow with unequal zoom in a %s chart', (orientation, axis) => {
    const chart = buildCycle({ orientation })
    const back = chart.getDatasetMeta(0).data[2]
    const before = back.route
    const at = (u, w) => (axis === 'y' ? { x: u, y: w } : { x: w, y: u })
    const { u } = before.points[1]
    show(chart, { [axis]: [0, 0.15] })

    // Sample the start of the source turn and the old overspill toward the nodes.
    const turn = at(u - before.radius / 2, back.route.points[1].w + 10)
    const overspill = at(u - before.t * 0.9, back.route.points[1].w + before.radius + 10)
    expect(colorAt(chart, overspill)).toEqual([0, 0, 255, 255])
    expect(back.inRange(overspill.x, overspill.y, false)).toBe(false)
    expect(hitAt(chart, overspill).some(({ index }) => index === 2)).toBe(false)
    expect(colorAt(chart, turn)).toEqual(red)
    expect(hitAt(chart, turn)[0]?.index).toBe(2)

    const laneShare = chart.scales[axis].getValueForPixel(back.route.points[2].w)
    show(chart, { [axis]: [laneShare - 0.14, laneShare + 0.01] })
    const lane = at((before.points[2].u + before.points[3].u) / 2, back.route.points[2].w)
    expect(colorAt(chart, lane)).toEqual(red)
    expect(hitAt(chart, lane)[0]?.index).toBe(2)
    show(chart, { [axis]: [0, 1] })
    expect(back.route).toEqual(before)
  })

  it('keeps the width of the cross-chart run midway through a y zoom', async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    let clock = 1_000_000
    const now = vi.spyOn(Date, 'now').mockImplementation(() => clock)
    const chart = buildCycle({ animation: { duration: 200, easing: 'linear' } })
    try {
      clock += 201
      animator._update(clock)
      animator._update(++clock)
      const back = chart.getDatasetMeta(0).data[2]
      const width = back.route.t
      Object.assign(chart.options.scales.y, { max: 0.35, min: 0.2 })
      chart.update()
      clock += 100
      animator._update(clock)

      expect(back.$animations.route.active()).toBe(true)
      expect(back.route.tAlong ?? back.route.t).toBeCloseTo(width)
      const { u, w } = back.route.points[1]
      const inside = { x: u, y: Math.max(w + back.route.radius + 20, chart.chartArea.top + 20) }
      const outside = { ...inside, x: u - width * 0.8 }
      expect(colorAt(chart, inside)).toEqual(red)
      expect(hitAt(chart, inside)[0]?.index).toBe(2)
      expect(colorAt(chart, outside)).not.toEqual(red)
      expect(hitAt(chart, outside).some(({ index }) => index === 2)).toBe(false)
      expect(hitAt(chart, outside, true).some(({ index }) => index === 2)).toBe(false)
    } finally {
      chart.stop()
      now.mockRestore()
    }
  })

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
