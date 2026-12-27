import { describe, expect, it } from 'vitest'

import { placeGeometry } from './place.js'

describe('placeGeometry', () => {
  const route = {
    points: [
      { u: 1, w: 2 },
      { u: 3, w: 4 },
    ],
    radius: 10,
    radius2: 20,
    t: 5,
  }
  const flow = { back: true, height: 5, route, width: 0, x: 1, x2: 3, y: 2, y2: 4 }
  const geometry = { flows: [flow], k: 1, nodes: new Map() }
  const x = { factor: 2, offset: 100 }
  const y = { factor: 3, offset: 200 }

  it.each([
    [false, { u: 102, w: 206 }, 15, 10, 30],
    [true, { u: 203, w: 104 }, 10, 15, 20],
  ])('maps a route along its axes (vertical: %s)', (vertical, first, t, tAlong, radius) => {
    const [placed] = placeGeometry(geometry, x, y, vertical).flows
    expect(placed.route.points[0]).toEqual(first)
    expect(placed.route).toMatchObject({ radius, radius2: 2 * radius, t, tAlong })
    expect(placed).toMatchObject({ height: 15, width: 0, x: 102, x2: 106, y: 206, y2: 212 })
  })
})
