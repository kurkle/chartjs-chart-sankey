import { Interaction } from 'chart.js'
import { acquireChart } from 'chartjs-test-utils'

import NodeElement from '../../src/node'

// Pointing at the bar of a node, where no flow is hit, gives the node as an item of
// the `'sankey'` mode: the tooltip, `onClick` and the active elements get it. The
// pointer goes through a real `mousemove` and a frame, because `setActiveElements`
// cannot reach a node.
const balanced = [
  { flow: 30, from: 'A', to: 'B' },
  { flow: 30, from: 'B', to: 'C' },
]
const unbalanced = [
  { flow: 30, from: 'A', to: 'B' },
  { flow: 25, from: 'B', to: 'C' },
]

function build(config = {}, data = balanced, canvas = { height: 200, width: 300 }) {
  return acquireChart(
    {
      data: { datasets: [{ data: [...data], ...config.dataset }] },
      options: {
        animation: false,
        maintainAspectRatio: false,
        responsive: false,
        ...config.options,
      },
      type: 'sankey',
    },
    { canvas }
  )
}

const meta = (chart) => chart.getDatasetMeta(0)
const frame = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
const node = (chart, key) => meta(chart).nodes.find((n) => n.node.key === key)

async function move(chart, { x, y }) {
  const rect = chart.canvas.getBoundingClientRect()
  chart.canvas.dispatchEvent(
    new MouseEvent('mousemove', { bubbles: true, clientX: rect.left + x, clientY: rect.top + y })
  )
  await frame()
}

const lines = (chart) => chart.tooltip.body.map((b) => b.lines.join('|'))

/** The point of a node's bar where no flow is hit, as Chart.js would be asked. */
function bareSpot(chart, key) {
  const bar = node(chart, key)
  const flows = meta(chart).data
  for (let y = bar.y + 1; y < bar.y + bar.height; y += 1) {
    for (let x = bar.x + 1; x < bar.x + bar.width; x += 1) {
      if (!flows.some((f) => f.inRange(x, y))) return { x, y }
    }
  }
  throw new Error(`every point of ${key} is on a flow`)
}

describe('the tooltip of a node', () => {
  it('shows the label and the value of a node at the centre of its bar', async () => {
    const chart = build({}, [...balanced, { flow: 5, from: 'A', to: 'C' }])
    const bar = node(chart, 'B')
    const spot = bareSpot(chart, 'B')
    await move(chart, spot)

    const [point] = chart.tooltip.dataPoints
    expect(chart.tooltip.dataPoints.length).toBe(1)
    expect(point.element).toBe(bar)
    expect(point.element).toBeInstanceOf(NodeElement)
    expect(point.dataIndex).toBe(meta(chart).data.length + meta(chart).nodes.indexOf(bar))
    expect(lines(chart)).toEqual(['B: 30'])
    expect(chart.tooltip.title.join('')).toBe('')
    const center = bar.getCenterPoint()
    expect(chart.tooltip.caretX).toBeCloseTo(center.x, 0)
    expect(chart.tooltip.caretY).toBeCloseTo(center.y, 0)
  })

  it('shows in and out when they differ, and one number for a source and a sink', async () => {
    const chart = build({}, unbalanced)
    await move(chart, bareSpot(chart, 'B'))
    expect(lines(chart)).toEqual(['B: 30 in, 25 out'])
    await move(chart, bareSpot(chart, 'A'))
    expect(lines(chart)).toEqual(['A: 30'])
    await move(chart, bareSpot(chart, 'C'))
    expect(lines(chart)).toEqual(['C: 25'])
  })

  it('uses the label of the node', async () => {
    const chart = build({ dataset: { labels: { B: 'Bee\nline' } } })
    await move(chart, bareSpot(chart, 'B'))
    expect(lines(chart)).toEqual(['Bee line: 30'])
  })

  it('reuses a frozen multiline label for layout, drawing and the node tooltip', async () => {
    const label = Object.freeze(['Source', 'line'])
    const chart = build({
      dataset: {
        labels: { A: label },
        nodeLabels: { position: { A: 'left' } },
      },
    })

    chart.update('none')
    await move(chart, bareSpot(chart, 'A'))

    expect(lines(chart)).toEqual(['Source line: 30'])
    expect(label).toEqual(['Source', 'line'])
  })

  it('changes between a node and its flows', async () => {
    const chart = build()
    const spot = bareSpot(chart, 'B')
    const flow = meta(chart).data[0]
    await move(chart, spot)
    expect(lines(chart)).toEqual(['B: 30'])
    await move(chart, flow.getCenterPoint())
    expect(lines(chart)).toEqual(['A -> B: 30'])
    await move(chart, spot)
    expect(lines(chart)).toEqual(['B: 30'])
  })

  it('gives the flow where one is hit, and the node only where none is', () => {
    const chart = build(
      {},
      [
        { flow: 100, from: 'A', to: 'B' },
        { flow: 0.4, from: 'A', to: 'C' },
        { flow: 100, from: 'B', to: 'D' },
        { flow: 0.4, from: 'B', to: 'E' },
      ],
      { height: 400, width: 300 }
    )
    const flows = meta(chart).data
    let onNode = 0
    let onFlow = 0
    for (const bar of meta(chart).nodes) {
      for (let y = bar.y - 1; y <= bar.y + bar.height + 1; y += 0.5) {
        for (let x = bar.x - 2; x <= bar.x + bar.width + 2; x += 0.5) {
          const hit = Interaction.modes.sankey(chart, { native: null, x, y }, { intersect: true })
          const flowHit = flows.some((f) => f.inRange(x, y))
          if (flowHit) {
            onFlow++
            expect(hit[0].element).toBe(flows[hit[0].index])
          } else if (bar.inRange(x, y)) {
            onNode++
            expect(hit[0].element).toBe(bar)
          } else {
            expect(hit).toEqual([])
          }
        }
      }
    }
    expect(onNode).toBeGreaterThan(0)
    expect(onFlow).toBeGreaterThan(0)
  })

  it('gives a thin flow within its hit tolerance inside a bar, and the node beyond it', async () => {
    const chart = build({ dataset: { borderWidth: 0 } }, [
      { flow: 501, from: 'A', to: 'B' },
      { flow: 250, from: 'B', to: 'C' },
      { flow: 1, from: 'B', to: 'D' },
      { flow: 250, from: 'B', to: 'E' },
    ])
    const bar = node(chart, 'B')
    const thin = meta(chart).data[2]
    const edge = bar.x + bar.width
    const y = Math.round(thin.y + thin.height / 2)

    expect(thin.height).toBeGreaterThan(0)
    expect(thin.height).toBeLessThan(0.8)
    expect(thin.x).toBeCloseTo(edge)
    expect(edge).toBe(Math.round(edge))
    expect(bar.width).toBeGreaterThan(3)
    expect(y).toBeGreaterThan(bar.y)
    expect(y).toBeLessThan(bar.y + bar.height)

    // One pixel before the flow starts is outside its painted band but within hit tolerance.
    await move(chart, { x: edge - 1, y })
    expect(chart.getActiveElements().map((i) => i.element)).toEqual([thin])
    expect(lines(chart)).toEqual(['B -> D: 1'])

    await move(chart, { x: edge - 3, y })
    expect(chart.getActiveElements().map((i) => i.element)).toEqual([bar])
    expect(lines(chart)).toEqual(['B: 501'])
  })

  it('resolves scriptable flow colors with a data row and gives the hover color of the node', async () => {
    const colors = { A: '#aa0000', B: '#00bb00' }
    const hoverColorFrom = (context) => colors[context.dataset.data[context.dataIndex].from]
    const chart = build({
      dataset: {
        colorFrom: '#555555',
        colorTo: '#888888',
        hoverColorFrom,
      },
    })
    await move(chart, bareSpot(chart, 'B'))
    expect(lines(chart)).toEqual(['B: 30'])
    expect(meta(chart).data.map((flow) => flow.options.colorFrom)).toEqual(['#aa0000', '#00bb00'])
    // B is the target of A -> B and the source of B -> C, which is the last flow to colour it
    expect(chart.tooltip.labelColors[0].backgroundColor).toBe('#00bb00')
  })

  it('lets a label callback tell a node from a flow', async () => {
    const chart = build({
      options: {
        plugins: {
          tooltip: {
            callbacks: {
              label: (context) =>
                context.element instanceof NodeElement
                  ? `node ${context.element.node.key}`
                  : 'flow',
            },
          },
        },
      },
    })
    await move(chart, bareSpot(chart, 'B'))
    expect(lines(chart)).toEqual(['node B'])
    await move(chart, meta(chart).data[0].getCenterPoint())
    expect(lines(chart)).toEqual(['flow'])
  })

  it('gives the node to onClick and to the active elements', async () => {
    const clicks = []
    const chart = build({ options: { onClick: (_e, items) => clicks.push(items) } })
    const bar = node(chart, 'B')
    await move(chart, bareSpot(chart, 'B'))
    expect(chart.getActiveElements().map((i) => i.element)).toEqual([bar])
    const rect = chart.canvas.getBoundingClientRect()
    const { x, y } = bareSpot(chart, 'B')
    chart.canvas.dispatchEvent(
      new MouseEvent('click', { bubbles: true, clientX: rect.left + x, clientY: rect.top + y })
    )
    await frame()
    expect(clicks.length).toBe(1)
    expect(clicks[0].map((i) => i.element)).toEqual([bar])
  })

  it('keeps the node in the active elements of the tooltip through an update', async () => {
    const chart = build()
    const bar = node(chart, 'B')
    await move(chart, bareSpot(chart, 'B'))
    chart.update()
    expect(chart.tooltip.getActiveElements().map((i) => i.element)).toEqual([bar])
    expect(chart.getActiveElements().map((i) => i.element)).toEqual([bar])
  })

  it('still gives a flow that is hit to onClick', async () => {
    const clicks = []
    const chart = build({ options: { onClick: (_e, items) => clicks.push(items) } })
    const flow = meta(chart).data[0]
    const { x, y } = flow.getCenterPoint()
    const rect = chart.canvas.getBoundingClientRect()
    chart.canvas.dispatchEvent(
      new MouseEvent('click', { bubbles: true, clientX: rect.left + x, clientY: rect.top + y })
    )
    await frame()
    expect(clicks.length).toBe(1)
    expect(clicks[0].map((i) => i.element)).toEqual([flow])
  })

  it('does not keep the node of a hidden dataset', () => {
    const chart = build()
    const bar = node(chart, 'B')
    const item = {
      datasetIndex: 0,
      element: bar,
      index: meta(chart).data.length + meta(chart).nodes.indexOf(bar),
    }
    expect(chart._filterActive([item])).toEqual([item])
    chart.hide(0)
    expect(chart._filterActive([item])).toEqual([])
  })

  it('hides the tooltip when the mouse leaves the chart', async () => {
    const chart = build()
    await move(chart, bareSpot(chart, 'B'))
    expect(chart.tooltip.opacity).toBe(1)
    chart.canvas.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    await frame()
    expect(chart.tooltip.opacity).toBe(0)
    expect(chart.getActiveElements()).toEqual([])
  })

  it('finds no node with another mode, without intersect, or beside another chart type', async () => {
    for (const interaction of [
      { intersect: true, mode: 'nearest' },
      { intersect: false, mode: 'sankey' },
    ]) {
      const chart = build({ options: { interaction } })
      await move(chart, bareSpot(chart, 'B'))
      expect(chart.getActiveElements().some((i) => i.element instanceof NodeElement)).toBe(false)
    }
    const mixed = acquireChart(
      {
        data: {
          datasets: [{ data: [...balanced] }, { data: [1, 2], type: 'bar' }],
        },
        options: { animation: false, maintainAspectRatio: false, responsive: false },
        type: 'sankey',
      },
      { canvas: { height: 200, width: 300 } }
    )
    await move(mixed, bareSpot(mixed, 'B'))
    expect(mixed.getActiveElements().some((i) => i.element instanceof NodeElement)).toBe(false)
  })

  it('points at the bar as it is drawn during a tween', async () => {
    const chart = build({ options: { animation: { duration: 100000 } } })
    chart.data.datasets[0].data = [
      { flow: 30, from: 'A', to: 'B' },
      { flow: 30, from: 'B', to: 'C' },
      { flow: 30, from: 'A', to: 'D' },
    ]
    chart.update()
    await frame()
    const bar = node(chart, 'B')
    const moved = bar.getProps(['x', 'y', 'width', 'height'], true)
    expect(bar.height).not.toBe(moved.height)
    await move(chart, bareSpot(chart, 'B'))
    expect(chart.tooltip.dataPoints[0].element).toBe(bar)
    expect(chart.tooltip.caretY).toBeCloseTo(bar.getCenterPoint().y, 0)
  })

  it('keeps the colour of the node when the data is replaced while it is hovered', async () => {
    const chart = build({
      dataset: { colorFrom: 'red', colorTo: 'green', hoverColorFrom: 'orange' },
    })
    await move(chart, bareSpot(chart, 'B'))
    chart.data.datasets[0].data = [
      { flow: 10, from: 'X', to: 'B' },
      { flow: 20, from: 'B', to: 'Y' },
      { flow: 5, from: 'B', to: 'Z' },
    ]
    chart.update()
    chart.tooltip.update(true)
    expect(chart.tooltip.labelColors[0].backgroundColor).toBe('orange')
  })

  it('throws nothing for a legend with usePointStyle and an empty dataset', () => {
    expect(() =>
      build({
        dataset: { data: [] },
        options: { plugins: { legend: { display: true, labels: { usePointStyle: true } } } },
      })
    ).not.toThrow()
  })

  it('does nothing when a node item is passed to setActiveElements', async () => {
    const chart = build()
    const hovered = build()
    await move(hovered, bareSpot(hovered, 'B'))
    const items = hovered.getActiveElements()
    expect(() => chart.setActiveElements(items)).not.toThrow()
    expect(() => chart.update()).not.toThrow()
    expect(node(chart, 'B').active).toBeFalsy()
  })
})
