import type { Geometry, Rect } from './geometry.js'

/** A linear map of pixels along one axis: `p` goes to `offset + factor * p`. */
export interface Axis {
  factor: number
  offset: number
}

/**
 * The map of one axis: a pixel is a share of the chart area, from `start` (0) to
 * `end` (1), and `scale` says where that share is shown.
 */
export function axisMap(
  scale: { getPixelForValue(value: number): number },
  start: number,
  end: number
): Axis {
  const first = scale.getPixelForValue(0)
  const factor = end > start ? (scale.getPixelForValue(1) - first) / (end - start) : 1
  return { factor, offset: first - start * factor }
}

/**
 * The finished layout moved and enlarged by the maps of the two axes.
 * Back strokes carry both widths, with turn radii in across-axis units.
 */
export function placeGeometry(
  { flows, k, nodes }: Geometry,
  x: Axis,
  y: Axis,
  vertical: boolean
): Geometry {
  const [along, across] = vertical ? [y, x] : [x, y]
  const at = (axis: Axis, p: number) => axis.offset + axis.factor * p
  const rect = (r: Rect): Rect => ({
    height: r.height * y.factor,
    width: r.width * x.factor,
    x: at(x, r.x),
    y: at(y, r.y),
  })
  return {
    flows: flows.map((flow) => {
      const { points, radius, radius2, t } = flow.route
      const tAlong = t * along.factor
      const width = t * across.factor
      const stretched =
        radius !== undefined &&
        tAlong > 0 &&
        width > 0 &&
        tAlong !== width &&
        Number.isFinite(tAlong / width) &&
        tAlong / width > 0
      const turn = stretched ? across.factor : Math.min(x.factor, y.factor)
      return {
        ...flow,
        ...rect(flow),
        route: {
          points: points.map(({ u, w }) => ({ u: at(along, u), w: at(across, w) })),
          radius: radius === undefined ? undefined : radius * turn,
          radius2: radius2 === undefined ? undefined : radius2 * turn,
          t: width,
          ...(stretched ? { tAlong } : {}),
        },
        x2: at(x, flow.x2),
        y2: at(y, flow.y2),
      }
    }),
    k: k * across.factor,
    nodes: new Map([...nodes].map(([key, node]) => [key, rect(node)])),
  }
}
