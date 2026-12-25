import type { ChartArea } from 'chart.js'

import { _limitValue } from 'chart.js/helpers'

/** The point of `area` nearest to `point`; the point itself without an area. */
export function clampPoint(point: { x: number; y: number }, area?: ChartArea) {
  if (!area) return point
  return {
    x: _limitValue(point.x, area.left, area.right),
    y: _limitValue(point.y, area.top, area.bottom),
  }
}

export function toTextLines(
  raw?: string | number | Array<string | number | Array<string | number>>
): string[] {
  if (!raw) return []

  const lines: string[] = []
  const inputs = Array.isArray(raw) ? raw.slice() : [raw]

  while (inputs.length) {
    const input = inputs.pop()
    if (typeof input === 'string') {
      lines.unshift(...input.split('\n'))
    } else if (Array.isArray(input)) {
      inputs.push(...input)
    } else if (input) {
      lines.unshift(`${input}`)
    }
  }

  return lines
}

export function validateSizeValue(size: any): 'min' | 'max' {
  if (!size || !['min', 'max'].includes(size)) {
    return 'max'
  }
  return size
}
