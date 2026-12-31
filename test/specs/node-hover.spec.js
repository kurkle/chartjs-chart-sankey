import { acquireChart, triggerMouseEvent } from 'chartjs-test-utils'

const rows = [
  { flow: 30, from: 'A', to: 'B' },
  { flow: 30, from: 'B', to: 'C' },
  { flow: 5, from: 'A', to: 'C' },
]

const meta = (chart) => chart.getDatasetMeta(0)
const node = (chart, key) => meta(chart).nodes.find((bar) => bar.node.key === key)

function build(data = rows, plugins = []) {
  return acquireChart(
    {
      data: {
        datasets: [
          {
            colorFrom: 'red',
            colorTo: 'blue',
            data: [...data],
            hoverColorFrom: 'orange',
            hoverColorTo: 'cyan',
          },
        ],
      },
      options: { animation: false, maintainAspectRatio: false, responsive: false },
      plugins,
      type: 'sankey',
    },
    { canvas: { height: 200, width: 300 } }
  )
}

function bareSpot(chart, key) {
  const bar = node(chart, key)
  for (let y = Math.ceil(bar.y + 1); y < bar.y + bar.height; y++) {
    for (let x = Math.ceil(bar.x + 1); x < bar.x + bar.width; x++) {
      if (!meta(chart).data.some((flow) => flow.inRange(x, y))) return { x, y }
    }
  }
  throw new Error(`Every point of ${key} is on a flow`)
}

function expectHighlights(chart, indices) {
  expect(meta(chart).data.flatMap((flow, index) => (flow.active ? [index] : []))).toEqual(indices)
  meta(chart).data.forEach((flow, index) => {
    const active = indices.includes(index)
    expect(flow.options.colorFrom).toBe(active ? 'orange' : 'red')
    expect(flow.options.colorTo).toBe(active ? 'cyan' : 'blue')
  })
}

describe('node hover', () => {
  it('highlights incident flows and their bars across updates and pointer transitions', async () => {
    const chart = build()
    const spot = bareSpot(chart, 'B')
    await triggerMouseEvent(chart, 'mousemove', spot)
    expect(chart.getActiveElements().map(({ element }) => element)).toEqual([node(chart, 'B')])
    expectHighlights(chart, [0, 1])
    expect(node(chart, 'A').node.color).toBe('orange')
    expect(node(chart, 'B').node.color).toBe('orange')
    expect(node(chart, 'C').node.color).toBe('cyan')

    chart.update()
    expectHighlights(chart, [0, 1])
    await triggerMouseEvent(chart, 'mousemove', meta(chart).data[0])
    expectHighlights(chart, [0])
    await triggerMouseEvent(chart, 'mousemove', spot)
    expectHighlights(chart, [0, 1])
    await triggerMouseEvent(chart, 'mouseout')
    expectHighlights(chart, [])
    expect(node(chart, 'A').node.color).toBe('red')
    expect(node(chart, 'B').node.color).toBe('red')
    expect(node(chart, 'C').node.color).toBe('blue')
  })

  it('keeps the node highlight when a plugin cancels event replay', async () => {
    const beforeEvent = vi.fn((_chart, { replay }) => (replay ? false : undefined))
    const chart = build(rows, [{ beforeEvent, id: 'cancel-replay' }])
    const spot = bareSpot(chart, 'B')
    await triggerMouseEvent(chart, 'mousemove', spot)
    expectHighlights(chart, [0, 1])

    chart.update()
    expect(beforeEvent.mock.calls.some(([, { replay }]) => replay)).toBe(true)
    expect(chart.getActiveElements().map(({ element }) => element)).toEqual([node(chart, 'B')])
    expectHighlights(chart, [0, 1])
    await triggerMouseEvent(chart, 'mousemove', spot)
    expectHighlights(chart, [0, 1])
    await triggerMouseEvent(chart, 'mouseout')
    expectHighlights(chart, [])
  })

  it('sets the hover options of a self flow once', async () => {
    const chart = build([...rows, { flow: 5, from: 'B', to: 'B' }])
    const resolve = vi.spyOn(meta(chart).controller, 'getStyle')
    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'B'))
    expectHighlights(chart, [0, 1, 3])
    expect(resolve.mock.calls.filter(([index, active]) => index === 3 && active)).toHaveLength(1)
  })

  it('follows new row indices and flows when the data changes under the pointer', async () => {
    const chart = build()
    const bar = node(chart, 'A')
    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'A'))
    expectHighlights(chart, [0, 2])

    chart.data.datasets[0].data = [rows[1], { ...rows[2], to: 'D' }, rows[0]]
    chart.update()
    expect(chart.getActiveElements().map(({ element }) => element)).toEqual([bar])
    expectHighlights(chart, [1, 2])
    await triggerMouseEvent(chart, 'mouseout')
    expectHighlights(chart, [])
  })

  it('keeps the highlight through a data change when a plugin cancels event replay', async () => {
    const beforeEvent = (_chart, { replay }) => (replay ? false : undefined)
    const chart = build(rows, [{ beforeEvent, id: 'cancel-replay' }])
    const bar = node(chart, 'B')
    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'B'))
    expectHighlights(chart, [0, 1])

    // A -> B goes, B -> D comes, and B moves to another place among the nodes.
    chart.data.datasets[0].data = [rows[2], rows[1], { flow: 30, from: 'B', to: 'D' }]
    chart.update()
    const item = { datasetIndex: 0, element: bar, index: 3 + meta(chart).nodes.indexOf(bar) }
    expect(chart.getActiveElements()).toEqual([item])
    expectHighlights(chart, [1, 2])
    expect(node(chart, 'A').node.color).toBe('red')
    expect(node(chart, 'B').node.color).toBe('orange')
    expect(node(chart, 'C').node.color).toBe('cyan')
    expect(node(chart, 'D').node.color).toBe('cyan')

    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'B'))
    expectHighlights(chart, [1, 2])
    await triggerMouseEvent(chart, 'mouseout')
    expectHighlights(chart, [])
  })

  it('clears hover when the node disappears under the pointer', async () => {
    const chart = build()
    const bar = node(chart, 'B')
    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'B'))
    expectHighlights(chart, [0, 1])

    // Keep an unrelated flow and move it away from the old hover point.
    chart.options.layout.padding = { top: 100 }
    chart.data.datasets[0].data = [rows[2]]
    expect(() => chart.update()).not.toThrow()
    expect(chart.getActiveElements()).toEqual([])
    expect(bar.active).toBe(false)
    expectHighlights(chart, [])
  })

  it('clears the node highlight when its dataset is hidden and shown and a plugin cancels event replay', async () => {
    const beforeEvent = vi.fn((_chart, { replay }) => (replay ? false : undefined))
    const chart = build(rows, [{ beforeEvent, id: 'cancel-replay' }])

    await triggerMouseEvent(chart, 'mousemove', bareSpot(chart, 'B'))
    expectHighlights(chart, [0, 1])

    beforeEvent.mockClear()
    chart.hide(0)
    chart.show(0)

    expect(beforeEvent.mock.calls.some(([, { replay }]) => replay)).toBe(true)
    expectHighlights(chart, [])
    expect(node(chart, 'B').active).toBe(false)
    expect(node(chart, 'A').node.color).toBe('red')
    expect(node(chart, 'B').node.color).toBe('red')
    expect(node(chart, 'C').node.color).toBe('blue')
  })

  it.each([
    ['node', (chart) => bareSpot(chart, 'B')],
    ['flow', (chart) => meta(chart).data[0].getCenterPoint()],
  ])(
    'hides the tooltip of a removed %s when a plugin cancels event replay',
    async (_name, spot) => {
      const beforeEvent = (_chart, { replay }) => (replay ? false : undefined)
      const chart = build(rows, [{ beforeEvent, id: 'cancel-replay' }])
      await triggerMouseEvent(chart, 'mousemove', spot(chart))
      expect(chart.tooltip.opacity).toBe(1)

      chart.data.datasets[0].data = [rows[2]]
      chart.update()
      expect(chart.tooltip.getActiveElements()).toEqual([])
      expect(chart.tooltip.opacity).toBe(0)
    }
  )

  it.each([
    [
      'a removed dataset',
      {},
      (chart) => {
        chart.data.datasets.pop()
        chart.update()
      },
    ],
    [
      'a hidden dataset',
      {},
      (chart) => {
        chart.data.datasets[1].hidden = true
        chart.update()
      },
    ],
    [
      'a hidden arc',
      { data: [10, 5], type: 'doughnut' },
      (chart) => {
        chart.toggleDataVisibility(0)
        chart.update()
      },
    ],
    ['a hidden flow', {}, (chart) => chart.hide(1, 0)],
  ])('drops the tooltip items of a removed flow and %s in one update', (_name, dataset, update) => {
    const beforeEvent = (_chart, { replay }) => (replay ? false : undefined)
    const chart = build(rows, [{ beforeEvent, id: 'cancel-replay' }])
    chart.data.datasets.push({ data: [{ flow: 10, from: 'X', to: 'Y' }], ...dataset })
    chart.options.plugins.tooltip.callbacks.label = (item) => item.formattedValue
    chart.update()
    const kept = meta(chart).data[2]
    chart.tooltip.setActiveElements(
      [
        { datasetIndex: 0, index: 0 },
        { datasetIndex: 0, index: 2 },
        { datasetIndex: 1, index: 0 },
      ],
      { x: 0, y: 0 }
    )

    const seen = []
    chart.options.plugins.tooltip.callbacks.footer = (items) => {
      seen.push(items.map((item) => item.element))
    }
    chart.data.datasets[0].data = [rows[2]]
    expect(() => update(chart)).not.toThrow()
    expect(seen).toEqual([[kept]])
    expect(chart.tooltip.getActiveElements()).toEqual([
      { datasetIndex: 0, element: kept, index: 0 },
    ])
  })
})
