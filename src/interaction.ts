import type { Chart, ChartEvent, InteractionItem, InteractionModeFunction } from 'chart.js'
import type Flow from './flow.js'
import type NodeElement from './node.js'

import { Interaction } from 'chart.js'
import { _isPointInArea, getRelativePosition } from 'chart.js/helpers'

/**
 * The interaction mode of a sankey chart, `'sankey'`: of the flows that are hit at the
 * mouse, the one whose band is nearest to it. A thin flow is hit within a pixel and a
 * half of its center line, so the areas of two flows can overlap; `nearest` would compare
 * the centers of the flows, and could give a point on a thick flow to a thin one beside it.
 * Where no flow is hit, the bar of a node is found, as an item whose index is the number
 * of rows plus the place of the node in `meta.nodes`: `meta.data` is tied to the rows,
 * so the nodes cannot be in it; `keepNodesActive` lets them past the filter of Chart.js
 * that drops items missing from `meta.data`. Without `intersect`, or with other charts mixed in, it
 * is Chart.js's `nearest`.
 */
export const sankeyMode: InteractionModeFunction = (
  chart: Chart,
  e: ChartEvent,
  options,
  useFinalPosition
): InteractionItem[] => {
  const metas = chart.getSortedVisibleDatasetMetas()
  if (!options.intersect || metas.some((meta) => meta.type !== 'sankey')) {
    return Interaction.modes.nearest(chart, e, options, useFinalPosition)
  }
  const { x, y } = getRelativePosition(e, chart)
  let best: InteractionItem | undefined
  let [bestBand, bestCenter] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY]
  // a zoomed chart is clipped: outside the chart area nothing of it is drawn
  // (the helper, as Chart.js 3.3.0 has no `chart.isPointInArea`)
  const found = metas.filter(
    (meta) =>
      !(meta as unknown as { clipped?: boolean }).clipped ||
      _isPointInArea({ x, y }, chart.chartArea)
  )
  for (const meta of found) {
    meta.data.forEach((element, index) => {
      const flow = element as unknown as Flow & { skip?: boolean }
      if (flow.skip || !flow.inRange(x, y, !!useFinalPosition)) return
      const band = flow.distance(x, y, !!useFinalPosition)
      // flows that are painted at the point tie at 0: the nearer center decides
      const center = flow.getCenterPoint(!!useFinalPosition)
      const middle = Math.hypot(x - center.x, y - center.y)
      if (band < bestBand || (band === bestBand && middle < bestCenter)) {
        ;[bestBand, bestCenter] = [band, middle]
        best = { datasetIndex: meta.index, element, index }
      }
    })
  }
  if (best) return [best]
  for (const meta of found) {
    const nodes = ((meta as unknown as { nodes?: NodeElement[] }).nodes ?? []) as NodeElement[]
    const i = nodes.findIndex((node) => node.inRange(x, y, !!useFinalPosition))
    if (i >= 0)
      return [{ datasetIndex: meta.index, element: nodes[i], index: meta.data.length + i }]
  }
  return []
}

/** Makes `'sankey'` a mode Chart.js knows. */
export function registerSankeyMode() {
  ;(Interaction.modes as unknown as Record<string, InteractionModeFunction>).sankey = sankeyMode
}

type ActiveFilter = (item: InteractionItem) => boolean
type FilterHost = Chart & { _activeFilter?: () => ActiveFilter; _sankeyNodesKept?: boolean }

/**
 * Chart.js 4.6.3 drops a hovered item whose `meta.data[index]` is missing, before it
 * stores the active elements and calls `onHover`/`onClick`. A node item is not in
 * `meta.data`, so this lets the items of the nodes of a visible dataset through. It
 * wraps a private method of the chart, and does nothing if there is none.
 */
export function keepNodesActive(chart: Chart) {
  const host = chart as FilterHost
  if (typeof host._activeFilter !== 'function' || host._sankeyNodesKept) return
  host._sankeyNodesKept = true
  const original = host._activeFilter.bind(host)
  host._activeFilter = () => {
    const keep = original()
    return (item) => isNodeItem(chart, item) || keep(item)
  }
}

function isNodeItem(chart: Chart, item: InteractionItem) {
  if (!chart.isDatasetVisible(item.datasetIndex)) return false
  const meta = chart.getDatasetMeta(item.datasetIndex) as unknown as {
    data: unknown[]
    nodes?: unknown[]
  }
  return item.index >= meta.data.length && !!meta.nodes?.includes(item.element)
}
