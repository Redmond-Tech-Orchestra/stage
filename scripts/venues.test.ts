import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as THREE from 'three'
import { createServer } from 'vite'
import { crossroadsCompact, redmondStringArcs, rehearsalStringArcs, venues, venueFromSearch, musicianGroupSeats, musicianLineup, musicianRowSeats, stringDeskChairPositions } from '../src/Venues.ts'
import { createClickTrackPlan } from '../src/ClickTrackPlan.ts'
import {
  brassCamera, brassCameraFrame, brassCameraPosition, cameraLabels, cameraViewportFov, ceilingHeightAt,
  communityRoom, comparisonStorageKey, defaultComparison, isBrassObject, isRoomComparison, loadRoomComparison,
  mainCamera, mainCameraFrame, mainCameraPosition, panoramaDirection, panoramas, panoramaUV,
  placePoint, placementForFacing, placementWarnings, tableCamera, tableCameraFrame, tableCameraPosition,
  roomExitBands, roomFacing, roomOutline, roomOverview, roomToOpticalMatrix, videoAspect,
} from '../src/CrossroadsRoom.ts'

const overlapsExitBand = ({ minX, maxX, minZ, maxZ }: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
  roomExitBands.some(({ x, z, width, depth }) =>
    minX < x + width / 2 && maxX > x - width / 2 && minZ < z + depth / 2 && maxZ > z - depth / 2)

const sightlineBlocker = (orchestra: THREE.Object3D, origin: THREE.Vector3, point: THREE.Vector3, subject: THREE.Object3D) => {
  const direction = point.clone().sub(origin)
  const ray = new THREE.Raycaster(origin, direction.clone().normalize(), 0, direction.length() - 0.05)
  return ray.intersectObjects(orchestra.children, true).find(({ object }) => {
    let parent = object
    while (parent.parent && parent.parent !== orchestra) parent = parent.parent
    return parent !== subject
  })
}

test('room camera selector starts in free view without a duplicate overview', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { default: CrossroadsRoom3D } =
      await server.ssrLoadModule('/src/CrossroadsRoom3D.tsx') as typeof import('../src/CrossroadsRoom3D.tsx')
    for (const view of ['projected', 'model'] as const) {
      const markup = renderToStaticMarkup(createElement(CrossroadsRoom3D, {
        comparison: { ...defaultComparison, view }, setComparison: () => {}, storageError: '',
      }))
      const selector = markup.match(/<select aria-label="Camera angle"[\s\S]*?<\/select>/)?.[0]
      assert.ok(selector)
      assert.match(selector, /<option value="free" selected="">Free view<\/option>/)
      assert.doesNotMatch(selector, /value="overview"|Window overview|>Overview</)
      for (const choice of ['rear', 'stage', 'table', 'kitchen']) {
        assert.ok(selector.includes(`value="${choice}"`), `${choice} camera should remain available`)
      }
      for (const label of Object.values(cameraLabels('rear'))) assert.ok(markup.includes(`>${label}</option>`))
      const facingWindows = renderToStaticMarkup(createElement(CrossroadsRoom3D, {
        comparison: { ...defaultComparison, view, placement: placementForFacing(defaultComparison.placement, 'windows') },
        setComparison: () => {}, storageError: '',
      }))
      for (const label of Object.values(cameraLabels('windows'))) assert.ok(facingWindows.includes(`>${label}</option>`))
    }
  } finally {
    await server.close()
  }
})

test('stage layers independently filter the drawing while retaining venue context', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { default: StagePlan } =
      await server.ssrLoadModule('/src/StagePlan.tsx') as typeof import('../src/StagePlan.tsx')
    const { planToRoom, roomToPlan } =
      await server.ssrLoadModule('/src/AmpPowerLayout.ts') as typeof import('../src/AmpPowerLayout.ts')
    const allLayersVisible = { musicians: true, microphones: true, clickWiring: true, power: true, cameras: true }
    const windowsFacing = placementForFacing(defaultComparison.placement, 'windows')
    const render = (overrides: Partial<typeof allLayersVisible>, venue = crossroadsCompact, placement?: typeof windowsFacing) =>
      renderToStaticMarkup(createElement(StagePlan, {
        scene: 'barber', venue, placement, layers: { ...allLayersVisible, ...overrides }, onLayerChange: () => {},
      }))
    const drawing = (markup: string) => {
      const start = markup.indexOf('<svg id="stage-plan-drawing"')
      const end = markup.indexOf('</svg>', start)
      assert.ok(start >= 0 && end > start, 'stage drawing should be present')
      return markup.slice(start, end)
    }

    const all = drawing(render({}, crossroadsCompact, windowsFacing))
    const boundary = (markup: string) => markup.match(/<polygon data-room-outline="crossroads"[^>]*>/)?.[0]
    const viewport = (markup: string) => markup.match(/viewBox="([^"]+)"/)?.[1]
    const expectedOutline = roomOutline.map((point) => roomToPlan(point, windowsFacing)).map(({ x, z }) => `${x},${z}`).join(' ')
    assert.ok(boundary(all)?.includes(`points="${expectedOutline}"`),
      'the stage plan should use the same room outline and placement as the 3D view')
    assert.ok(!all.includes(`d="${crossroadsCompact.planOutline}"`), 'the placeholder deck should not be drawn')
    for (let mask = 0; mask < 32; mask++) {
      const filtered = drawing(render({
        musicians: Boolean(mask & 1), microphones: Boolean(mask & 2),
        clickWiring: Boolean(mask & 4), power: Boolean(mask & 8), cameras: Boolean(mask & 16),
      }, crossroadsCompact, windowsFacing))
      assert.equal(boundary(filtered), boundary(all), `room outline should stay fixed for filter state ${mask}`)
      assert.equal(viewport(filtered), viewport(all), `viewport should stay fixed for filter state ${mask}`)
      assert.equal((filtered.match(/<title>Community room walls<\/title>/g) ?? []).length, 1)
    }
    const [left, top, width, height] = viewport(all)!.split(' ').map(Number)
    for (const { x, z } of roomOutline.map((point) => roomToPlan(point, windowsFacing))) {
      assert.ok(x > left && x < left + width && z > top && z < top + height,
        'the complete room outline should fit inside the viewport')
    }
    for (const layer of ['musicians', 'microphones', 'click-wiring', 'power', 'cameras']) {
      assert.ok(all.includes(`data-stage-layer="${layer}"`), `${layer} should be visible`)
    }
    assert.ok(all.includes('<title>Grand piano</title>'))
    assert.ok(all.includes('<title>Concert harp</title>'))
    assert.ok(all.includes('<title>First violins</title>'))
    const windowsCameraLabels = Object.values(cameraLabels('windows'))
    for (const label of windowsCameraLabels) {
      assert.ok(all.includes(`<title>${label}</title>`), `${label} should have a named marker`)
      assert.ok(all.includes(`fill="#174e68">${label}</text>`), `${label} should have a visible matching label`)
    }
    assert.equal((all.match(/data-stage-layer="cameras"/g) ?? []).length, 4)
    const kitchenMarker = all.match(/<g data-stage-layer="cameras" data-camera="kitchen">([\s\S]*?)<\/g><\/g>/)
    assert.ok(kitchenMarker, 'the kitchen camera marker should be visible')
    assert.equal((kitchenMarker[1].match(/<path\b/g) ?? []).length, 1,
      'the kitchen camera marker should not draw a sightline')

    const withoutMusicians = drawing(render({ musicians: false }))
    assert.ok(!withoutMusicians.includes('data-stage-layer="musicians"'))
    assert.ok(!withoutMusicians.includes('<title>Grand piano</title>'))
    assert.ok(!withoutMusicians.includes('<title>Concert harp</title>'))
    assert.ok(!withoutMusicians.includes('<title>First violins</title>'))
    assert.ok(withoutMusicians.includes('<title>Audio hub:'))
    assert.ok(withoutMusicians.includes('<title>Trumpets riser</title>'))
    for (const label of Object.values(cameraLabels('rear'))) assert.ok(withoutMusicians.includes(`<title>${label}</title>`))
    assert.ok(withoutMusicians.includes('data-stage-layer="microphones"'))
    assert.ok(withoutMusicians.includes('data-stage-layer="click-wiring"'))

    const withoutMicrophones = drawing(render({ microphones: false }))
    assert.ok(!withoutMicrophones.includes('data-stage-layer="microphones"'))
    assert.ok(!withoutMicrophones.includes('Electric violin (first violin 2)'))
    assert.ok(all.includes('<title>Electric violin (first violin 2) direct input box</title>'))
    const inputList = render({})
    assert.ok(!inputList.includes('Room ORTF stereo pair behind main pair'),
      'the room pair records separately and should stay off the 2D mic plan')
    assert.ok(inputList.includes('Winds between Flutes 1 and 2 (Wf)'))
    assert.ok(inputList.includes('Winds between Oboes 1 and 2 (Wo)'))
    assert.ok(!inputList.includes('Wind stereo pair (W)'))
    assert.ok(inputList.includes('Inputs <span>16</span>'), 'the room pair should not take console inputs')
    assert.match(inputList, /<strong>(\d+)<\/strong><span>Electric violin \(first violin 2\) \(DI\)<\/span>/)
    const diChannel = Number(/<strong>(\d+)<\/strong><span>Electric violin/.exec(inputList)![1])
    assert.ok(inputList.includes(`Inputs <span>${diChannel}</span>`), 'the DI should take the last input')
    assert.ok(withoutMicrophones.includes('data-stage-layer="musicians"'))
    assert.ok(withoutMicrophones.includes('data-stage-layer="click-wiring"'))

    const withoutWiring = drawing(render({ clickWiring: false }))
    assert.ok(!withoutWiring.includes('data-stage-layer="click-wiring"'))
    assert.ok(withoutWiring.includes('data-stage-layer="musicians"'))
    assert.ok(withoutWiring.includes('data-stage-layer="microphones"'))

    const withoutPower = drawing(render({ power: false }))
    assert.ok(!withoutPower.includes('data-stage-layer="power"'))
    assert.ok(withoutPower.includes('data-stage-layer="click-wiring"'))

    const withoutCameras = drawing(render({ cameras: false }))
    assert.ok(!withoutCameras.includes('data-stage-layer="cameras"'))
    assert.ok(!withoutCameras.includes('Rear-wall table phone'))
    assert.ok(!withoutCameras.includes('Kitchen sill phone'))
    for (const label of Object.values(cameraLabels('rear'))) assert.ok(!withoutCameras.includes(`<title>${label}</title>`))
    assert.ok(withoutCameras.includes('data-stage-layer="musicians"'))
    assert.ok(withoutCameras.includes('<title>Audio hub:'))
    // The visible counter outlet lands on the serving-counter side of the stage plan, beside the audio cart.
    assert.match(all, /data-outlet="counter-rear" transform="translate\((1[5-7]\.\d+) (-5\d\.\d+)\)"/)
    // Both strips independently use the rear counter duplex after the downstage shift.
    assert.ok(all.includes('data-power-strip="hub"') && all.includes('data-power-strip="floor"'))
    assert.ok(all.includes('<title>Counter outlet, rear end to the winds and brass strip: 25 ft'))

    const rearDrawing = drawing(render({}))
    const rearOutline = roomOutline.map((point) => roomToPlan(point))
      .map(({ x, z }) => `${x},${z}`).join(' ')
    assert.ok(boundary(rearDrawing)?.includes(`points="${rearOutline}"`))
    assert.notEqual(boundary(rearDrawing), boundary(all))
    for (const map of [all, rearDrawing]) {
      assert.ok(map.includes('data-room-wall="windows"') && map.includes('PARK WINDOWS'))
      assert.ok(map.includes('data-room-wall="rear"') && map.includes('REAR WALL'))
      assert.ok(map.includes('data-exit-band="side-1"') && map.includes('data-exit-band="rear"')
        && map.includes('data-exit-band="window"'))
      assert.ok(map.includes('Window exit study band includes an uncertainty allowance'))
    }
    const windows = { x: 18, z: -communityRoom.length }
    assert.ok(roomToPlan(windows, windowsFacing).z > -44, 'windows should be in front of the conductor when facing them')
    assert.ok(roomToPlan(windows).z < -44, 'windows should be behind the orchestra by default')
    const rearOutlet = roomToPlan({ x: 0, z: -38.3 })
    assert.ok(rearDrawing.includes(`data-outlet="counter-window" transform="translate(${rearOutlet.x} ${rearOutlet.z})"`))
    assert.ok(rearDrawing.includes('<title>Counter outlet, window end to the winds and brass strip: 25 ft'))
    const conductor = (await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx'))
      .createStagePlan('barber', crossroadsCompact).find(({ name }) => name.startsWith('Conductor mannequin'))
    assert.ok(conductor)
    const rearLabels = cameraLabels('rear')
    const expectedCameras = [
      ['rear', rearLabels.main, mainCameraPosition(planToRoom(conductor).x, 'rear')],
      ['table', rearLabels.table, tableCameraPosition('rear')],
      ['kitchen', rearLabels.brass, brassCameraPosition('rear')],
    ] as const
    for (const [id, label, position] of expectedCameras) {
      const { x, z } = roomToPlan(position)
      assert.ok(rearDrawing.includes(
        `data-camera="${id}"><title>${label}</title><g transform="translate(${x} ${z})"`),
      `${label} marker must match its 3D camera position`)
    }

    const meydenbauer = render({ musicians: false, microphones: false }, venues.meydenbauer)
    const bareStage = drawing(meydenbauer)
    assert.ok(bareStage.includes('<title>Stage-left stairs'))
    assert.ok(bareStage.includes('<title>Conductor podium'))
    assert.ok(!bareStage.includes('data-stage-layer="musicians"'))
    assert.ok(!bareStage.includes('data-stage-layer="microphones"'))
    assert.ok(!bareStage.includes('data-stage-layer="click-wiring"'))
    assert.ok(!bareStage.includes('data-stage-layer="power"'))
    assert.ok(!meydenbauer.includes('Amp power</label>'))
    assert.ok(!meydenbauer.includes('Click wiring</label>'))
    assert.ok(!meydenbauer.includes('Rear-wall table phone'))
    assert.ok(!meydenbauer.includes('Kitchen sill phone'))
    assert.ok(bareStage.includes('<title>Stage DJI</title>'))
    assert.ok(!bareStage.includes('<title>Rear camera (by glass)</title>'))
  } finally {
    await server.close()
  }
})

test('switching facing rotates the placement through the room center and preserves the lineup', () => {
  const reverse = defaultComparison.placement
  const forward = placementForFacing(reverse, 'windows')
  assert.equal(roomFacing(forward), 'windows')
  assert.equal(roomFacing(reverse), 'rear')
  assert.deepEqual(placementForFacing(forward, 'rear'), reverse)
  assert.equal(placementForFacing(reverse, 'rear'), reverse)
  for (const point of [{ x: 0, z: 10 }, { x: 8, z: -12 }, { x: -9, z: 4 }]) {
    const first = placePoint(point, forward)
    const second = placePoint(point, reverse)
    assert.ok(Math.abs(first.x + second.x - communityRoom.width) < 1e-10)
    assert.ok(Math.abs(first.z + second.z + communityRoom.length) < 1e-10)
  }
  assert.ok(placePoint({ x: 0, z: 10 }, forward).z < forward.z)
  assert.ok(placePoint({ x: 0, z: 10 }, reverse).z > reverse.z)
  const custom = { x: 19, z: -27, yaw: 90 }
  assert.equal(roomFacing(custom), 'custom')
  assert.deepEqual(placementForFacing(custom, 'rear'), reverse)
})

test('room rotations preserve spacing and report the unchanged layout exceeding the short wall', () => {
  const points = [
    { x: -19.6, z: -15.55 }, { x: 19.6, z: -15.55 },
    { x: 19.6, z: 15.55 }, { x: -19.6, z: 15.55 },
  ]
  for (const yaw of [0, 90, 180, 270, 37]) {
    const placement = { x: 18, z: -29, yaw }
    const transformed = points.map((point) => placePoint(point, placement))
    assert.ok(Math.abs(Math.hypot(transformed[0].x - transformed[1].x,
      transformed[0].z - transformed[1].z) - 39.2) < 1e-10)
    const { bounds, warnings } = placementWarnings(points, placement)
    if (yaw % 180 === 0) {
      assert.ok(Math.abs(bounds.maxX - bounds.minX - 39.2) < 1e-10)
      assert.ok(warnings.some((warning) => warning.includes('1.6 ft beyond')))
    } else if (yaw % 90 === 0) {
      assert.ok(Math.abs(bounds.maxX - bounds.minX - 31.1) < 1e-10)
      assert.ok(!warnings.some((warning) => warning.includes('beyond')))
      assert.ok(warnings.some((warning) => warning.includes('exit study band')))
      assert.ok(warnings.some((warning) => warning.includes('serving-face')))
    }
  }
  const shifted = placementWarnings(points, { x: 0, z: -29, yaw: 90 })
  assert.ok(shifted.warnings.some((warning) => warning.includes('15.6 ft beyond')))
  assert.ok(placePoint({ x: 0, z: 10 }, { x: 18, z: -29, yaw: 90 }).x > 18,
    'kitchen-side back line must face the exit wall')
})

test('center-room panorama rays register window landmarks in room coordinates', () => {
  const windowX = [13.771328, 17.357569, 20.944494]
  const observations = [
    { pose: panoramas.photo1, pixels: [[1896, 824], [1984, 824], [2073, 827]], height: 12.276082 },
    { pose: panoramas.photo1, pixels: [[1896, 958], [1984, 958], [2073, 960]], height: 6.744888 },
  ]
  for (const { pose, pixels, height } of observations) {
    pixels.forEach(([u, v], i) => {
      const direction = panoramaDirection(u / 4096, v / 2048, pose)
      const actual = new THREE.Vector3(direction.x, direction.y, direction.z)
      const expected = new THREE.Vector3(windowX[i] - pose.x, height - pose.y, -58 - pose.z).normalize()
      assert.ok(actual.angleTo(expected) * 4096 / (2 * Math.PI) < 8,
        `window ray should agree within 8 angular pixels for ${pose.file} at ${u},${v}`)
      assert.ok(Math.abs(actual.length() - 1) < 1e-10)
    })
  }
  const seamA = panoramaDirection(0, 0.6, panoramas.photo1)
  const seamB = panoramaDirection(1, 0.6, panoramas.photo1)
  assert.ok(Math.hypot(seamA.x - seamB.x, seamA.y - seamB.y, seamA.z - seamB.z) < 1e-10)
})

test('projected-room UVs invert the panorama rays for points on the proxy surfaces', () => {
  const pose = panoramas.photo1
  const m = roomToOpticalMatrix(pose)
  for (let row = 0; row < 3; row++) {
    for (let other = 0; other < 3; other++) {
      const dot = [0, 1, 2].reduce((sum, i) => sum + m[row * 3 + i] * m[other * 3 + i], 0)
      assert.ok(Math.abs(dot - (row === other ? 1 : 0)) < 1e-12, 'room-to-optical matrix should be orthonormal')
    }
  }
  const surfacePoints = [
    [5, 0, -10], [30, 0, -50], [18, 0, -31.5], // floor, including near the nadir
    [2, 7, 0], [34, 15, 0], // rear wall
    [12, 9, -58], [35, 1, -58], // park-window wall
    [0, 3.15, -22], [0, 12, -55], // serving-face plane
    [36, 7.3, -36], [36, 0.5, -2], // exit wall
    [18, ceilingHeightAt(-10), -10], [3, ceilingHeightAt(-50), -50], // estimated butterfly ceiling
    [19.35, 6, -0.001], // just off the image seam behind the tripod
  ]
  for (const [x, y, z] of surfacePoints) {
    const ray = { x: x - pose.x, y: y - pose.y, z: z - pose.z }
    const { u, v } = panoramaUV(ray, pose)
    assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1, `UV should stay in image bounds for ${x},${y},${z}`)
    const back = panoramaDirection(u, v, pose)
    const expected = new THREE.Vector3(ray.x, ray.y, ray.z).normalize()
    assert.ok(new THREE.Vector3(back.x, back.y, back.z).angleTo(expected) < 1e-9,
      `round trip should return the same ray for ${x},${y},${z}`)
  }
  // The fitted upper window corner registers at the same pixel used by the sphere view.
  const corner = panoramaUV({ x: 13.771328 - pose.x, y: 12.276082 - pose.y, z: -58 - pose.z }, pose)
  assert.ok(Math.hypot(corner.u * 4096 - 1896, corner.v * 2048 - 824) < 8)
  for (const [u, v] of [[0.1, 0.2], [0.5, 0.5], [0.73, 0.91], [0.999, 0.4]]) {
    const uv = panoramaUV(panoramaDirection(u, v, pose), pose)
    assert.ok(Math.abs(uv.u - u) < 1e-9 && Math.abs(uv.v - v) < 1e-9, `UV ${u},${v} should round trip`)
  }
})

test('rear exit alcove edges register in the center photo and trigger an exit-approach warning', () => {
  const pose = panoramas.photo1
  const { rearAlcove: a } = communityRoom
  // Vertical edges traced in hwmg4.jpg (pixel columns of 4096): rear wall / fin corner,
  // fin front corner, and the door wall meeting the kitchen-side wall.
  const edges = [[a.finEnd, 0, 225], [a.finEnd, -a.finDepth, 307.6], [0, -a.doorWall, 415.4]]
  for (const [x, z, column] of edges) {
    assert.ok(roomOutline.some((p) => p.x === x && p.z === z), `outline should include ${x},${z}`)
    for (const y of [1, 5, 9]) {
      const { u } = panoramaUV({ x: x - pose.x, y: y - pose.y, z: z - pose.z }, pose)
      assert.ok(Math.abs(u * 4096 - column) < 4, `edge ${x},${z} should align with column ${column} at ${y} ft`)
    }
  }
  const compact = [{ x: -16, z: -16 }, { x: 16, z: -16 }, { x: 16, z: 16 }, { x: -16, z: 16 }]
  const alcoveWarning = (warning: string) => warning.includes('rear exit door')
  assert.ok(placementWarnings(compact, { x: 18, z: -20.5, yaw: 180 }).warnings.some(alcoveWarning))
  assert.ok(!placementWarnings(compact, { x: 18, z: -29, yaw: 180 }).warnings.some(alcoveWarning))
})

test('window exit fin follows photo bearings and its uncertain approach is included in fit checks', () => {
  const pose = panoramas.photo1
  const { windowAlcove: w, length } = communityRoom
  const edges = [
    [w.finStart, -length + w.finDepth, 1738],
    [w.finEnd, -length + w.finDepth, 1756],
    [w.finEnd, -length, 1809],
  ]
  for (const [x, z, column] of edges) {
    assert.ok(roomOutline.some((p) => p.x === x && p.z === z))
    for (const y of [1, 5, 9]) {
      const { u } = panoramaUV({ x: x - pose.x, y: y - pose.y, z: z - pose.z }, pose)
      assert.ok(Math.abs(u * 4096 - column) < 4, `window fin edge should align with column ${column}`)
    }
  }
  const band = roomExitBands.find((item) => item.id === 'window')
  assert.ok(band)
  assert.ok(band.x - band.width / 2 <= w.doorStart && band.x + band.width / 2 >= w.doorEnd)
  assert.ok(band.z + band.depth / 2 >= -length + w.doorWall + 6,
    'the study band includes the approach and the door-position allowance')
  const warningsFor = (points: { x: number; z: number }[]) =>
    placementWarnings(points, { x: 0, z: 0, yaw: 0 }).warnings.some((warning) => warning.includes('window-end'))
  assert.ok(warningsFor([{ x: 4, z: -51 }, { x: 8, z: -50 }]), 'the extended approach should warn')
  assert.ok(warningsFor([{ x: 9.5, z: -55 }, { x: 10.1, z: -53 }]), 'the fin itself should warn')
  assert.ok(!warningsFor([{ x: 15, z: -48 }, { x: 20, z: -40 }]))
})

test('saved comparisons reject corrupt or out-of-range placement and accept all supported views', () => {
  for (const view of ['projected', 'model']) {
    assert.ok(isRoomComparison({ ...defaultComparison, view }))
  }
  assert.ok(isRoomComparison({ ...defaultComparison, layout: 'compact' }))
  for (const value of [
    null, {}, { ...defaultComparison, view: 'photo5' }, { ...defaultComparison, view: 'gym' }, { ...defaultComparison, opacity: 1.1 },
    { ...defaultComparison, view: 'photo1' }, { ...defaultComparison, view: 'schematic' },
    { ...defaultComparison, layout: 'wide' }, { ...defaultComparison, layout: 'current' },
    { ...defaultComparison, placement: { x: '18', z: -29, yaw: 90 } },
    { ...defaultComparison, placement: { x: 18, z: -59, yaw: 90 } },
    { ...defaultComparison, placement: { x: 18, z: -29, yaw: NaN } },
  ]) assert.equal(isRoomComparison(value), false)
})

test('legacy room settings migrate to the committed layout and projected overview', () => {
  const placement = { x: 18.5, z: -24, yaw: 180 }
  for (const view of ['photo1', 'photo5', 'schematic', 'model', 'projected']) {
    const saved = { placement, view, opacity: 0.85, layout: 'current' }
    const migrated = loadRoomComparison({
      getItem: (key) => key.endsWith('-v1') ? JSON.stringify(saved) : null,
    })
    assert.deepEqual(migrated.comparison, { ...saved, view: 'projected', layout: 'compact', opacity: 1 })
    assert.ok(migrated.error.includes('Saved placement was preserved'))
  }
  const legacyDefault = loadRoomComparison({
    getItem: (key) => key.endsWith('-v1') ? JSON.stringify({
      placement: { x: 18, z: -29, yaw: 90 }, view: 'photo1', opacity: 0.9,
    }) : null,
  })
  assert.deepEqual(legacyDefault.comparison.placement, defaultComparison.placement)
  const selectedModel = { ...defaultComparison, view: 'model' }
  assert.deepEqual(loadRoomComparison({
    getItem: (key) => key === comparisonStorageKey ? JSON.stringify(selectedModel) : null,
  }).comparison, selectedModel)
  const customPlacement = { ...selectedModel, placement: { x: 18.5, z: -20.5, yaw: 180 } }
  assert.deepEqual(loadRoomComparison({
    getItem: (key) => key === comparisonStorageKey ? JSON.stringify(customPlacement) : null,
  }).comparison, customPlacement, 'custom placements should not be shifted')
  assert.deepEqual(loadRoomComparison({ getItem: () => null }).comparison, defaultComparison)
})

test('rear-wall default replaces the old saved presets without overriding new choices or legacy custom placements', () => {
  const getRoom = (key: string, placement: typeof defaultComparison.placement) =>
    loadRoomComparison({ getItem: (requested) => requested === key ? JSON.stringify({
      ...defaultComparison, view: 'model', placement,
    }) : null }).comparison

  const rear = { x: 18, z: -34, yaw: 0 }
  const windows = { x: 18, z: -24, yaw: 180 }
  assert.deepEqual(loadRoomComparison({ getItem: () => null }).comparison.placement, rear)
  for (const z of [-24, -20.5]) {
    const migrated = getRoom('crossroads-room-comparison-v2', { ...windows, z })
    assert.deepEqual(migrated.placement, rear)
    assert.equal(migrated.view, 'model')
  }
  assert.deepEqual(getRoom(comparisonStorageKey, windows).placement, windows)
  const custom = { x: 19, z: -27, yaw: 90 }
  assert.deepEqual(getRoom('crossroads-room-comparison-v2', custom).placement, custom)
})

test('room orchestra matches the stage plan in both facings with the expected exit clearances', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan, createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const { planToRoom } =
      await server.ssrLoadModule('/src/AmpPowerLayout.ts') as typeof import('../src/AmpPowerLayout.ts')
    const plan = createStagePlan('barber', crossroadsCompact)
    const orchestra = createRoomOrchestra()
    try {
      assert.ok(!orchestra.children.some((child) => child.name === 'Stage deck'))
      assert.equal(orchestra.position.z, 0, 'auditorium stage offset must not leak into the room')
      assert.equal(orchestra.position.y, -venues.crossroads.tiers[0].height)
      assert.deepEqual(orchestra.scale.toArray(), [1, 1, 1])
      orchestra.updateMatrixWorld(true)
      const items = orchestra.children.filter((object) =>
        object instanceof THREE.Group || object.name.startsWith('Conductor podium'))
      assert.equal(items.length, plan.length)
      items.forEach((item, index) => {
        assert.equal(item.name, plan[index].name)
        const world = item.getWorldPosition(new THREE.Vector3())
        assert.ok(Math.abs(world.x - plan[index].x) < 1e-10)
        assert.ok(Math.abs(world.z - plan[index].z) < 1e-10)
        assert.ok(Math.abs(world.y - plan[index].elevation + venues.crossroads.tiers[0].height) < 1e-10)
        assert.deepEqual(item.scale.toArray(), [1, 1, 1])
      })
      assert.deepEqual(createStagePlan('barber', crossroadsCompact), plan)
      const center = roomOrchestraBounds(orchestra).getCenter(new THREE.Vector3())
      orchestra.position.x -= center.x
      orchestra.position.z -= center.z
      const placed = new THREE.Group()
      placed.add(orchestra)
      const windows = placementForFacing(defaultComparison.placement, 'windows')
      for (const placement of [defaultComparison.placement, windows]) {
        placed.position.set(placement.x, 0, placement.z)
        placed.rotation.y = placement.yaw * Math.PI / 180
        placed.updateMatrixWorld(true)
        items.forEach((item, index) => {
          const expected = planToRoom(plan[index], placement)
          const actual = item.getWorldPosition(new THREE.Vector3())
          assert.ok(Math.hypot(expected.x - actual.x, expected.z - actual.z) < 1e-9,
            `${item.name} should have the same room position in 2D and 3D`)
        })
      }
      placed.position.set(windows.x, 0, windows.z)
      placed.rotation.y = windows.yaw * Math.PI / 180
      placed.updateMatrixWorld(true)
      const riser = orchestra.getObjectByName('Trumpets riser')
      assert.ok(riser)
      const bounds = new THREE.Box3().setFromObject(riser)
      assert.ok(bounds.max.z < -communityRoom.rearAlcove.finDepth - 0.25,
        'the entire trumpet riser should clear the modeled rear-exit fin by at least 3 inches')
      assert.ok(bounds.min.x > 0 && bounds.max.x < communityRoom.width
        && bounds.min.z > -communityRoom.length, 'the trumpet riser should stay inside the room')

      const rear = defaultComparison.placement
      placed.position.set(rear.x, 0, rear.z)
      placed.rotation.y = rear.yaw * Math.PI / 180
      placed.updateMatrixWorld(true)
      const w = communityRoom.windowAlcove
      const windowBand = roomExitBands.find((band) => band.id === 'window')
      assert.ok(windowBand)
      for (const name of ['Crash cymbals on stand', 'Yamaha 7000 concert bass drum']) {
        const instrument = orchestra.getObjectByName(name)
        assert.ok(instrument)
        const box = new THREE.Box3().setFromObject(instrument)
        assert.ok(box.min.x < windowBand.x + windowBand.width / 2 && box.max.x > windowBand.x - windowBand.width / 2
          && box.min.z < windowBand.z + windowBand.depth / 2 && box.max.z > windowBand.z - windowBand.depth / 2,
        `${name} should be flagged in the extended window-exit study band`)
        if (name === 'Crash cymbals on stand') {
          const dx = Math.max(w.finStart - box.max.x, box.min.x - w.finEnd, 0)
          const dz = Math.max(-communityRoom.length - box.max.z, box.min.z - (-communityRoom.length + w.finDepth), 0)
          assert.ok(Math.hypot(dx, dz) < 2, 'crash cymbals should be identified as close to the estimated fin')
        }
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('room overview frames the entire orchestra from its facing side in both orientations', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const orchestra = createRoomOrchestra()
    try {
      const bounds = roomOrchestraBounds(orchestra)
      const center = bounds.getCenter(new THREE.Vector3())
      orchestra.position.x -= center.x
      orchestra.position.z -= center.z
      const placed = new THREE.Group()
      placed.add(orchestra)
      for (const facing of ['windows', 'rear'] as const) {
        const placement = placementForFacing(defaultComparison.placement, facing)
        placed.position.set(placement.x, 0, placement.z)
        placed.rotation.y = placement.yaw * Math.PI / 180
        placed.updateMatrixWorld(true)
        const worldBounds = roomOrchestraBounds(orchestra)
        const roomMic = orchestra.children.find((child) => child.userData.roomAmbience === true)
        assert.ok(roomMic)
        const originalZ = roomMic.position.z
        const overview = roomOverview(worldBounds, videoAspect, facing)
        assert.ok(roomOverview(new THREE.Box3().setFromObject(placed), videoAspect, facing).fov > overview.fov + 20,
          'including the nearby room mic would make the overview excessively wide')
        roomMic.position.z += 2
        placed.updateMatrixWorld(true)
        assert.deepEqual(roomOverview(roomOrchestraBounds(orchestra), videoAspect, facing), overview,
          'the room mic should not change the overview framing')
        roomMic.position.z = originalZ
        placed.updateMatrixWorld(true)
        for (const aspect of [0.45, 1, 1.8, 2.6]) {
          const frame = roomOverview(worldBounds, aspect, facing)
          const camera = new THREE.PerspectiveCamera(frame.fov, aspect, 0.05, 700)
          camera.position.set(frame.position.x, frame.position.y, frame.position.z)
          camera.lookAt(frame.target.x, frame.target.y, frame.target.z)
          camera.updateMatrixWorld(true)
          assert.ok(facing === 'windows' ? camera.position.z < -54 : camera.position.z > -4)
          assert.equal(camera.position.y, 15)
          for (const x of [worldBounds.min.x, worldBounds.max.x]) {
            for (const y of [worldBounds.min.y, worldBounds.max.y]) {
              for (const z of [worldBounds.min.z, worldBounds.max.z]) {
                const screen = new THREE.Vector3(x, y, z).project(camera)
                assert.ok(Math.abs(screen.x) <= 0.9 && Math.abs(screen.y) <= 0.9,
                  `whole orchestra must fit at aspect ${aspect}: ${screen.toArray()}`)
                assert.ok(screen.z > -1 && screen.z < 1)
              }
            }
          }
        }
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('main and woodwind cameras keep their subjects in both facings', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const orchestra = createRoomOrchestra()
    try {
      const center = roomOrchestraBounds(orchestra).getCenter(new THREE.Vector3())
      orchestra.position.x -= center.x
      orchestra.position.z -= center.z
      const placed = new THREE.Group()
      placed.add(orchestra)
      const named = (name: string) => {
        let found: THREE.Object3D | undefined
        orchestra.traverse((object) => { if (object.name.startsWith(name) && object.userData.cameraView === true) found = object })
        return found
      }
      const dji = named('Stage camera facing center winds')
      const conductor = orchestra.children.find(({ name }) => name.startsWith('Conductor mannequin'))
      assert.ok(dji && named('Phone camera facing conductor') && conductor, 'Crossroads should carry the Meydenbauer DJI/phone rig')
      let originalWinds: THREE.Vector3[] = []
      for (const facing of ['windows', 'rear'] as const) {
        const placement = placementForFacing(defaultComparison.placement, facing)
        placed.position.set(placement.x, 0, placement.z)
        placed.rotation.y = placement.yaw * Math.PI / 180
        placed.updateMatrixWorld(true)
        const djiPosition = dji.getWorldPosition(new THREE.Vector3())
        const conductorPosition = conductor.getWorldPosition(new THREE.Vector3())
        assert.ok(Math.abs(djiPosition.y - 6) < 0.01, 'DJI lens should sit 6 ft above the room floor')
        const audienceSide = facing === 'windows' ? -1 : 1
        assert.ok(audienceSide * (conductorPosition.z - djiPosition.z) > 5,
          'DJI should stand between the conductor and the winds')
        const djiForward = new THREE.Vector3(0, 0, -1).applyQuaternion(dji.getWorldQuaternion(new THREE.Quaternion()))
        assert.ok(djiForward.y < -0.3, 'DJI should tilt down toward the seated winds on the flat floor')
        const djiCamera = new THREE.PerspectiveCamera(
          cameraViewportFov(dji.userData.focalLength, videoAspect), videoAspect, 0.05, 700)
        djiCamera.position.copy(djiPosition)
        djiCamera.lookAt(djiPosition.clone().add(djiForward))
        djiCamera.updateMatrixWorld(true)
        const projectedWinds: THREE.Vector3[] = []
        for (const winds of orchestra.children.filter(({ name }) => /^(Flutes|Oboes|Clarinets|Bassoons)$/.test(name))) {
          const seat = new THREE.Box3().setFromObject(winds).getCenter(new THREE.Vector3())
          const point = seat.clone().project(djiCamera)
          projectedWinds.push(point)
          assert.ok(Math.abs(point.y) < 1 && point.z < 1, `${winds.name} should sit within the DJI frame height`)
          // The 120 degree lens covers the center winds; the outer flute is too far off axis at 4 ft.
          if (Math.abs(seat.x - djiPosition.x) < 6) assert.ok(Math.abs(point.x) < 1, `${winds.name} should be in the DJI frame`)
        }
        if (facing === 'windows') originalWinds = projectedWinds
        else projectedWinds.forEach((point, index) =>
          assert.ok(point.distanceTo(originalWinds[index]) < 1e-10, 'the woodwind shot should rotate with the orchestra'))

        const boxes = orchestra.children.filter((child) => child.userData.roomAmbience !== true)
          .map((child) => new THREE.Box3().setFromObject(child)).filter((box) => !box.isEmpty())
        const frame = mainCameraFrame(boxes, conductorPosition.x, facing)
        assert.deepEqual(frame.position, mainCameraPosition(conductorPosition.x, facing))
        assert.equal(frame.position.y, mainCamera.height)
        assert.ok(audienceSide * (frame.position.z - conductorPosition.z) > 0,
          'the main camera must stand behind the conductor, not behind the orchestra')
        assert.ok(frame.focalLength >= 14 && frame.focalLength <= 85)
        const camera = new THREE.PerspectiveCamera(cameraViewportFov(frame.focalLength, videoAspect), videoAspect, 0.05, 700)
        camera.position.set(frame.position.x, frame.position.y, frame.position.z)
        camera.lookAt(frame.target.x, frame.target.y, frame.target.z)
        camera.updateMatrixWorld(true)
        let edge = 0
        for (const box of boxes) for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const screen = new THREE.Vector3(x, y, z).project(camera)
            edge = Math.max(edge, Math.abs(screen.x), Math.abs(screen.y))
          }
        }
        assert.ok(edge <= 1 && edge > 0.75, `every object should fit the 16:9 frame snugly, edge ${edge}`)
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('rear tabletop camera clears the layout and keeps its conductor angle in both facings', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const orchestra = createRoomOrchestra()
    try {
      const center = roomOrchestraBounds(orchestra).getCenter(new THREE.Vector3())
      orchestra.position.x -= center.x
      orchestra.position.z -= center.z
      const placed = new THREE.Group()
      placed.add(orchestra)
      const conductor = orchestra.children.find(({ name }) => name.startsWith('Conductor mannequin'))
      assert.ok(conductor)
      let originalDirection = new THREE.Vector3()
      for (const facing of ['windows', 'rear'] as const) {
        const placement = placementForFacing(defaultComparison.placement, facing)
        placed.position.set(placement.x, 0, placement.z)
        placed.rotation.y = placement.yaw * Math.PI / 180
        placed.updateMatrixWorld(true)
        const table = tableCameraPosition(facing)
        const tableBounds = {
          minX: table.x - tableCamera.width / 2, maxX: table.x + tableCamera.width / 2,
          minZ: table.z - tableCamera.depth / 2, maxZ: table.z + tableCamera.depth / 2,
        }
        assert.ok(tableBounds.maxZ < 0 && tableBounds.minZ > -communityRoom.length)
        const finEnd = facing === 'windows' ? communityRoom.rearAlcove.finEnd : communityRoom.windowAlcove.finEnd
        assert.ok(tableBounds.minX > finEnd + 3, 'the camera table should stay away from the estimated exit fin')
        assert.ok(!overlapsExitBand(tableBounds), 'the table must be outside the modeled exit bands')
        for (const child of orchestra.children) {
          const bounds = new THREE.Box3().setFromObject(child)
          if (bounds.isEmpty()) continue
          const gapX = Math.max(0, tableBounds.minX - bounds.max.x, bounds.min.x - tableBounds.maxX)
          const gapZ = Math.max(0, tableBounds.minZ - bounds.max.z, bounds.min.z - tableBounds.maxZ)
          assert.ok(Math.hypot(gapX, gapZ) >= 1, `${child.name} should clear the camera table by at least 1 ft`)
        }

        const conductorPosition = conductor.getWorldPosition(new THREE.Vector3())
        const frame = tableCameraFrame(conductorPosition, facing)
        const audienceSide = facing === 'windows' ? -1 : 1
        assert.ok(audienceSide * (frame.position.z - conductorPosition.z) < 0,
          'the table phone should look from behind the orchestra toward the conductor')
        const movedFrame = tableCameraFrame(conductorPosition.clone().add(new THREE.Vector3(2, 0, -3)), facing)
        assert.deepEqual(movedFrame.position, frame.position, 'the table stays at the wall when the orchestra moves')
        assert.equal(movedFrame.target.x, frame.target.x + 2)
        assert.equal(movedFrame.target.z, frame.target.z - 3)
        const direction = new THREE.Vector3(frame.target.x - frame.position.x,
          frame.target.y - frame.position.y, frame.target.z - frame.position.z).normalize()
        if (facing === 'windows') originalDirection = direction
        else assert.ok(direction.angleTo(originalDirection.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI))
          < THREE.MathUtils.degToRad(5), 'the reversed rear shot should retain a similar angle')

        const origin = new THREE.Vector3(frame.position.x, frame.position.y, frame.position.z)
        for (const height of [4.5, 5.3, 5.8]) {
          const point = conductorPosition.clone().setY(height)
          assert.equal(sightlineBlocker(orchestra, origin, point, conductor), undefined,
            'the conductor should have a modeled clear sightline from the rear phone')
        }

        const bounds = new THREE.Box3().setFromObject(conductor)
        for (const aspect of [0.6, videoAspect, 2.4]) {
          const camera = new THREE.PerspectiveCamera(cameraViewportFov(frame.focalLength, aspect), aspect, 0.05, 700)
          camera.position.set(frame.position.x, frame.position.y, frame.position.z)
          camera.lookAt(frame.target.x, frame.target.y, frame.target.z)
          camera.updateMatrixWorld(true)
          const frameHeight = Math.min(1, aspect / videoAspect)
          const frameWidth = frameHeight * videoAspect / aspect
          for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) {
              const point = new THREE.Vector3(x, y, z).project(camera)
              assert.ok(Math.abs(point.x) < frameWidth && Math.abs(point.y) < frameHeight && point.z < 1,
                `the conductor should fit the video frame at aspect ${aspect}`)
            }
          }
        }
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('brass phone frames the brass from a clear position in both facings', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const orchestra = createRoomOrchestra()
    try {
      const center = roomOrchestraBounds(orchestra).getCenter(new THREE.Vector3())
      orchestra.position.x -= center.x
      orchestra.position.z -= center.z
      const placed = new THREE.Group()
      placed.add(orchestra)
      for (const facing of ['windows', 'rear'] as const) {
        const placement = placementForFacing(defaultComparison.placement, facing)
        placed.position.set(placement.x, 0, placement.z)
        placed.rotation.y = placement.yaw * Math.PI / 180
        placed.updateMatrixWorld(true)
        const position = brassCameraPosition(facing)
        if (facing === 'windows') {
          assert.ok(position.x > 0 && position.x < 3, 'camera should sit just inside the serving wall')
          assert.ok(position.z < -communityRoom.kitchen.start && position.z > -communityRoom.kitchen.end,
            'camera should sit opposite the kitchen opening')
          assert.ok(brassCamera.lensHeight > brassCamera.sillHeight)
          const winds = orchestra.children.filter((child) => /^(Flutes|Oboes|Clarinets|Bassoons)\b/.test(child.name))
            .reduce((bounds, child) => bounds.union(new THREE.Box3().setFromObject(child)), new THREE.Box3())
          assert.ok(position.z > winds.min.z - 2, 'kitchen phone should be roughly level with the front of the winds')
        } else {
          const r = brassCamera.tripodRadius
          const tripod = { minX: position.x - r, maxX: position.x + r, minZ: position.z - r, maxZ: position.z + r }
          assert.ok(!overlapsExitBand(tripod), 'the proposed tripod must stay outside the modeled exit bands')
          for (const child of orchestra.children) {
            const bounds = new THREE.Box3().setFromObject(child)
            if (bounds.isEmpty()) continue
            const gapX = Math.max(0, tripod.minX - bounds.max.x, bounds.min.x - tripod.maxX)
            const gapZ = Math.max(0, tripod.minZ - bounds.max.z, bounds.min.z - tripod.maxZ)
            assert.ok(Math.hypot(gapX, gapZ) >= 1, `${child.name} should clear the brass tripod by at least 1 ft`)
          }
        }

        const brass = orchestra.children.filter((child) => isBrassObject(child.name))
        assert.ok(brass.some(({ name }) => name === 'Trumpets riser'))
        const boxes = brass.map((child) => new THREE.Box3().setFromObject(child))
        const brassBounds = boxes.reduce((bounds, box) => bounds.union(box), new THREE.Box3())
        const frame = brassCameraFrame(boxes, facing)
        assert.deepEqual(frame.position, { ...position, y: brassCamera.lensHeight })
        const azimuth = (x: number, z: number) => Math.atan2(z - frame.position.z, x - frame.position.x)
        const brassCenter = brassBounds.getCenter(new THREE.Vector3())
        const reference = azimuth(brassCenter.x, brassCenter.z)
        const offset = (angle: number) => Math.atan2(Math.sin(angle - reference), Math.cos(angle - reference))
        const corners = boxes.flatMap((box) => [box.min.x, box.max.x].flatMap((x) =>
          [box.min.z, box.max.z].map((z) => offset(azimuth(x, z)))))
        assert.ok(Math.abs(offset(azimuth(frame.target.x, frame.target.z))
          - (Math.min(...corners) + Math.max(...corners)) / 2) < 1e-9, 'brass should be centered left to right')

        for (const aspect of [0.6, videoAspect, 2.4]) {
          const camera = new THREE.PerspectiveCamera(cameraViewportFov(frame.focalLength, aspect), aspect, 0.05, 700)
          camera.position.set(frame.position.x, frame.position.y, frame.position.z)
          camera.lookAt(frame.target.x, frame.target.y, frame.target.z)
          camera.updateMatrixWorld(true)
          const frameHeight = Math.min(1, aspect / videoAspect)
          const frameWidth = frameHeight * videoAspect / aspect
          for (const child of brass) {
            const bounds = new THREE.Box3().setFromObject(child)
            for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
              for (const z of [bounds.min.z, bounds.max.z]) {
                const point = new THREE.Vector3(x, y, z).project(camera)
                assert.ok(Math.abs(point.x) < frameWidth && Math.abs(point.y) < frameHeight && point.z < 1,
                  `all brass should fit the video frame at aspect ${aspect}`)
              }
            }
          }
        }

        const camera = new THREE.PerspectiveCamera(cameraViewportFov(frame.focalLength, videoAspect), videoAspect, 0.05, 700)
        camera.position.set(frame.position.x, frame.position.y, frame.position.z)
        camera.lookAt(frame.target.x, frame.target.y, frame.target.z)
        camera.updateMatrixWorld(true)
        for (const seat of brass.filter(({ name }) => /^(Horns|Tuba|Trumpets|Trombones)$/.test(name))) {
          const point = new THREE.Box3().setFromObject(seat).getCenter(new THREE.Vector3()).setY(4.2)
          const screen = point.clone().project(camera)
          assert.ok(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && screen.z < 1,
            `${seat.name} seated head position should fit the frame`)
          assert.equal(sightlineBlocker(orchestra, camera.position, point, seat), undefined,
            `${seat.name} head position should have a modeled clear sightline`)
        }
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('compact lengthwise candidate keeps the lineup and spacing while fitting the short wall', async () => {
  const counts = (venue: typeof crossroadsCompact) => Object.fromEntries(
    musicianLineup(venue).map(({ section, count }) => [section, count]))
  assert.deepEqual(counts(crossroadsCompact), counts(venues.crossroads))
  const rowSeats = (section: string) => crossroadsCompact.musicianRows
    .filter((row) => row.section === section).flatMap(musicianRowSeats)
  const secondBassoon = rowSeats('Bassoons')[1]
  const [tuba] = rowSeats('Tuba')
  assert.equal(tuba.x, secondBassoon.x)
  assert.equal(tuba.z, rowSeats('Horns')[0].z)
  assert.deepEqual(rowSeats('Horns').map(({ x }) => x), [1.5, -1.5, -4.5])
  // Trombone 1 takes the old tuba seat; the brass line keeps its angle and 3-ft spacing.
  const oldTuba = musicianGroupSeats(venues.crossroads.musicianGroups[0])[0]
  const trombones = musicianGroupSeats(crossroadsCompact.musicianGroups[0])
  assert.deepEqual(trombones.map(({ section }) => section), ['Trombones', 'Trombones', 'Trombones'])
  assert.ok(Math.hypot(trombones[0].x - oldTuba.x, trombones[0].z - oldTuba.z) < 1e-10)
  assert.equal(trombones[0].yaw, oldTuba.yaw)
  assert.ok(Math.abs(Math.hypot(trombones[1].x - trombones[0].x, trombones[1].z - trombones[0].z) - 3) < 1e-10)
  assert.deepEqual(crossroadsCompact.harps, venues.crossroads.harps, 'harp stays put')
  const conductor = { x: 0, z: -44 }
  const [piano] = crossroadsCompact.grandPianos
  const tail = { x: Math.sin(piano.yaw!), z: Math.cos(piano.yaw!) }
  const toConductor = { x: conductor.x - piano.x, z: conductor.z - piano.z }
  assert.ok(Math.abs(Math.atan2(tail.x, tail.z) - Math.atan2(toConductor.x, toConductor.z)) < 1e-9,
    'piano tail should point at the conductor')
  const winds = ['Flutes', 'Clarinets'].flatMap((section) => rowSeats(section))
  const outerWindX = Math.min(...winds.map(({ x }) => x))
  assert.ok(piano.x < outerWindX - 3.5 && piano.z < rowSeats('Flutes')[0].z && piano.z > rowSeats('Horns')[0].z,
    'piano should sit beside the outer winds')
  const markTree = crossroadsCompact.percussion.find(({ instrument }) => instrument === 'Mark tree')!
  assert.ok(Math.abs(markTree.z - rowSeats('Horns')[0].z) < 2.5, 'percussion front arm should line up with the brass row')
  assert.ok(markTree.x < Math.min(...rowSeats('Horns').map(({ x }) => x)) - 4, 'percussion should sit stage right of the horns')
  assert.ok(Math.abs(Math.atan2(markTree.x, markTree.z + 44) - markTree.yaw!) < 0.05, 'percussionist should face the conductor')

  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, createStagePlan, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const width = (layout: 'current' | 'compact') => {
      const orchestra = createRoomOrchestra(layout)
      try {
        const bounds = roomOrchestraBounds(orchestra)
        return bounds.max.x - bounds.min.x
      } finally {
        disposeObject(orchestra)
      }
    }
    assert.ok(width('current') > 36)
    assert.ok(width('compact') <= 33, `compact width ${width('compact')}`)
    const plan = createStagePlan('barber', crossroadsCompact)
    const pianoItem = plan.find(({ name }) => name === 'Grand piano')!
    const footprint = pianoItem.footprint!
    const pianoCenter = {
      x: pianoItem.x + Math.sin(pianoItem.yaw) * (footprint.offsetZ ?? 0),
      z: pianoItem.z + Math.cos(pianoItem.yaw) * (footprint.offsetZ ?? 0),
    }
    for (const item of plan.filter(({ name, kind }) =>
      /^(Flutes|Clarinets)/.test(name) && (kind === 'chair' || kind === 'musicStand'))) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const dx = item.centerX + sx * item.width / 2 - pianoCenter.x
        const dz = item.centerZ + sz * item.depth / 2 - pianoCenter.z
        const across = Math.abs(dx * Math.cos(pianoItem.yaw) - dz * Math.sin(pianoItem.yaw)) - footprint.width / 2
        const along = Math.abs(dx * Math.sin(pianoItem.yaw) + dz * Math.cos(pianoItem.yaw)) - footprint.depth / 2
        assert.ok(Math.hypot(Math.max(across, 0), Math.max(along, 0)) >= 1,
          `${item.name} at ${item.centerX} should stay 1 ft clear of the piano footprint`)
      }
    }
    // The piano microphone keeps its place beside the open lid when the piano turns.
    const pianoMic = createStagePlan('barber', crossroadsCompact).find(({ name }) => name === 'Mic: Piano (mono)')!
    const lidSide = { x: -Math.cos(piano.yaw!), z: Math.sin(piano.yaw!) }
    assert.ok((pianoMic.x - piano.x) * lidSide.x + (pianoMic.z - piano.z) * lidSide.z > 3,
      'piano microphone stand should stay on the open-lid side')
  } finally {
    await server.close()
  }
})

test('committed violin desks clear the audio hub and keep other sections in place', async () => {
  for (const [index, desk] of crossroadsCompact.musicianDesks.entries()) {
    const original = venues.crossroads.musicianDesks[index]
    if (desk.section === 'First violins') {
      assert.equal(desk.x, -5.2)
      assert.equal(desk.z, -44.4)
      assert.equal(desk.players, original.players)
    } else if (desk.section === 'Second violins' && desk.players === 1) {
      assert.deepEqual([desk.x, desk.z], [-8.54, -49.37],
        'the third second violin sits behind the gap between first violin 2 and second violin 1')
    } else if (desk.section === 'Second violins') {
      assert.equal(desk.x, original.x - 3,
        'second violins move inward from the previous cart layout')
      assert.equal(desk.z, original.z)
      assert.equal(desk.players, original.players)
    } else {
      assert.deepEqual(desk, original)
    }
  }
  const firstViolinDesk = crossroadsCompact.musicianDesks.find(({ section }) => section === 'First violins')!
  const frontCelloDesk = crossroadsCompact.musicianDesks.find(({ section, x }) =>
    section === 'Cellos' && x === 5)!
  const distanceFromConductor = (desk: typeof firstViolinDesk) => Math.hypot(desk.x, desk.z + 44)
  assert.ok(Math.abs(distanceFromConductor(firstViolinDesk) - distanceFromConductor(frontCelloDesk)) < 0.01,
    'first-violin and front-cello desk centers should be equally far from the conductor')

  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const items = createStagePlan('barber', crossroadsCompact)
    const hub = items.find(({ name }) => name.startsWith('Audio hub:'))!
    assert.ok(hub, 'the hub must be visible in the shared 3D and stage plan scene')
    assert.ok(hub.z < -44, 'hub belongs on the orchestra side of the conductor')
    assert.ok(hub.footprint && hub.footprint.width === 1.5 && hub.footprint.depth === 3.3,
      'cart long side should run from the conductor toward the orchestra')
    assert.ok(hub.height >= 2.7, 'cart top shelf stands about 33 in high')
    for (const item of items.filter(({ kind }) =>
      kind === 'chair' || kind === 'musicStand' || kind === 'microphone')) {
      const gapX = Math.max(0, Math.abs(item.centerX - hub.centerX) - (item.width + hub.width) / 2)
      const gapZ = Math.max(0, Math.abs(item.centerZ - hub.centerZ) - (item.depth + hub.depth) / 2)
      assert.ok(Math.hypot(gapX, gapZ) >= 1, `${item.name} must clear the audio cart by at least 1 ft`)
    }
    const directInput = items.find(({ kind }) => kind === 'directInput')!
    assert.ok(directInput, 'the electric violin DI should be on the stage plan')
    assert.equal(directInput.name, 'DI: Electric violin (first violin 2)')
    const firstViolinChairs = stringDeskChairPositions(firstViolinDesk, firstViolinDesk.yaw!)
    const firstViolin2 = firstViolinChairs[firstViolinDesk.reverseSeatNumbers ? 0 : 1]
    assert.ok(Math.hypot(directInput.x - firstViolin2.x, directInput.z - firstViolin2.z) < 3,
      'the DI should be within 3 ft of first violin 2')
    const violinSplitter = createClickTrackPlan(crossroadsCompact).clickTrackSections
      .flatMap(({ splitters }) => splitters).find(({ label }) => label === 'Violin splitter')!
    assert.ok(Math.abs(directInput.x - violinSplitter.x) >= 1 || Math.abs(directInput.z - violinSplitter.z) >= 0.85,
      'the DI and headphone splitter symbols should not overlap')
    for (const item of items.filter(({ kind }) => kind !== 'directInput')) {
      const overlapX = Math.abs(item.centerX - directInput.centerX) < (item.width + directInput.width) / 2
      const overlapZ = Math.abs(item.centerZ - directInput.centerZ) < (item.depth + directInput.depth) / 2
      assert.ok(!(overlapX && overlapZ), `the DI box must not sit under ${item.name}`)
    }
  } finally {
    await server.close()
  }
})

const seatEdgeGap = (first: { x: number; z: number; yaw: number }, second: typeof first) => {
  const corners = (seat: typeof first) => [
    [-0.725, -0.7], [0.725, -0.7], [0.725, 0.7], [-0.725, 0.7],
  ].map(([x, z]) => ({
    x: seat.x + x * Math.cos(seat.yaw) + z * Math.sin(seat.yaw),
    z: seat.z - x * Math.sin(seat.yaw) + z * Math.cos(seat.yaw),
  }))
  const distanceToEdge = (point: { x: number; z: number }, start: typeof point, end: typeof point) => {
    const dx = end.x - start.x
    const dz = end.z - start.z
    const fraction = Math.max(0, Math.min(1,
      ((point.x - start.x) * dx + (point.z - start.z) * dz) / (dx * dx + dz * dz),
    ))
    return Math.hypot(point.x - start.x - fraction * dx, point.z - start.z - fraction * dz)
  }
  const firstCorners = corners(first)
  const secondCorners = corners(second)
  const distances = (points: typeof firstCorners, edges: typeof firstCorners) =>
    points.flatMap((point) => edges.map((start, index) =>
      distanceToEdge(point, start, edges[(index + 1) % edges.length]),
    ))
  return Math.min(...distances(firstCorners, secondCorners), ...distances(secondCorners, firstCorners))
}

test('Crossroads has the requested lineup and schematic feature flags', () => {
  const venue = venues.crossroads
  const counts = Object.fromEntries(musicianLineup(venue).map(({ section, count }) => [section, count]))
  assert.deepEqual(counts, {
    'First violins': 2, 'Second violins': 3, Violas: 1, Cellos: 4, Basses: 1,
    Flutes: 4, Oboes: 2, Clarinets: 3, Bassoons: 2,
    Horns: 3, Trumpets: 2, Trombones: 3, Tuba: 1,
  })
  assert.equal(venue.grandPianos.length, 1)
  assert.equal(venue.harps.length, 1)
  assert.equal(venue.audience, false)
  assert.equal(venue.pieceScenes, false)
})

test('four flutes extend the row outward while principal winds stay centered on the conductor', () => {
  const row = crossroadsCompact.musicianRows.find(({ section }) => section === 'Flutes')!
  const oboes = crossroadsCompact.musicianRows.find(({ section }) => section === 'Oboes')!
  const clarinets = crossroadsCompact.musicianRows.find(({ section }) => section === 'Clarinets')!
  const bassoons = crossroadsCompact.musicianRows.find(({ section }) => section === 'Bassoons')!
  const flutes = musicianRowSeats(row)
  assert.deepEqual(row.xs, [-1.5, -4.5, -7.5, -10.5])
  assert.deepEqual(oboes.xs, [1.5, 4.5])
  assert.deepEqual([row.xs[0], oboes.xs[0]], [clarinets.xs[0], bassoons.xs[0]], 'principals align front to back')
  assert.equal(row.xs[0] + oboes.xs[0], 0, 'principals flank the conductor center line')
  assert.equal(flutes.length, 4)
  assert.ok(flutes.every((seat, index) => index === 0 || flutes[index - 1].x - seat.x === 3))
  assert.equal(row.z, oboes.z, 'keep the flute and oboe row aligned')
})

test('Crossroads musician and large instrument marks fit its schematic deck', () => {
  const venue = venues.crossroads
  const tier = venue.tiers[0]
  const marks = [
    ...venue.musicianRows.flatMap(musicianRowSeats),
    ...venue.musicianGroups.flatMap(musicianGroupSeats),
    ...venue.musicianDesks,
    ...venue.grandPianos,
    ...venue.harps,
    ...venue.percussion,
  ]
  for (const { x, z } of marks) {
    assert.ok(Math.abs(x) < tier.width / 2, `x=${x} must fit the deck`)
    assert.ok(Math.abs(z - tier.z) < tier.depth / 2, `z=${z} must fit the deck`)
  }
})

test('string desk rows retain their player counts and stage positions', () => {
  const venue = venues.crossroads
  const secondViolins = venue.musicianDesks.filter((desk) => desk.section === 'Second violins')
  const cellos = venue.musicianDesks.filter((desk) => desk.section === 'Cellos')
  assert.deepEqual(secondViolins.map((desk) => desk.players), [2, 1])
  const conductor = { x: 0, z: -44 }
  const backDistance = (desk: typeof secondViolins[number]) => Math.hypot(desk.x - conductor.x, desk.z - conductor.z)
  const deskGap = Math.hypot(secondViolins[1].x - secondViolins[0].x, secondViolins[1].z - secondViolins[0].z)
  assert.ok(backDistance(secondViolins[1]) > backDistance(secondViolins[0]), 'single desk should be behind the shared desk')
  assert.ok(deskGap <= 4, `third second violin should sit close behind the pair: ${deskGap}`)
  const pairYaw = Math.atan2(secondViolins[0].x - conductor.x, secondViolins[0].z - conductor.z)
  const facing = { x: -Math.sin(pairYaw), z: -Math.cos(pairYaw) }
  // A player's right hand is facing × up = (-facing.z, facing.x) in stage x/z.
  const rightHand = { x: -facing.z, z: facing.x }
  const rightPlayer = stringDeskChairPositions(secondViolins[0], pairYaw)
    .reduce((a, b) => (b.x * rightHand.x + b.z * rightHand.z > a.x * rightHand.x + a.z * rightHand.z ? b : a))
  const back = { x: secondViolins[1].x - rightPlayer.x, z: secondViolins[1].z - rightPlayer.z }
  assert.ok(Math.abs(back.x * facing.z - back.z * facing.x) < 0.02,
    'third second violin should be directly behind the right-hand player')
  assert.ok(back.x * facing.x + back.z * facing.z < 0)
  assert.deepEqual(cellos.map((desk) => desk.players), [2, 2])
  assert.deepEqual(cellos.map(({ x }) => x), [5, 9], 'both cello desks should shift 1 ft toward stage left')
  const firstViolins = venue.musicianDesks.find((desk) => desk.section === 'First violins')!
  assert.ok(cellos.every((desk) => desk.yaw === firstViolins.yaw! + Math.PI), 'cellos should face opposite the first violins')
  assert.equal(cellos[0].z, cellos[1].z, 'cello desks should share the same center line')
  assert.ok(cellos[1].x > cellos[0].x, 'second cello desk should be behind the first')
  const bass = musicianRowSeats(venue.musicianRows.find((row) => row.section === 'Basses')!)[0]
  assert.ok(bass.x > cellos[1].x, 'bass should be behind the cellos')
  assert.equal(bass.z, cellos[1].z, 'bass should be centered behind the back cello desk')
  const backCelloSeats = stringDeskChairPositions(cellos[1], cellos[1].yaw!)
  assert.ok(backCelloSeats.every((seat) => Math.hypot(bass.x - seat.x, bass.z - seat.z) >= 5),
    'bass should leave about 5 ft for its instrument behind the back cellists')
})

test('brass angle toward the conductor from stage left, with horns behind the winds', () => {
  const rows = venues.crossroads.musicianRows
  const groups = venues.crossroads.musicianGroups
  const groupSeats = groups.flatMap(musicianGroupSeats)
  const seatsFor = (section: string) => [
    ...rows.filter((row) => row.section === section).flatMap(musicianRowSeats),
    ...groupSeats.filter((seat) => seat.section === section),
  ]
  const center = (seats: { x: number; z: number }[]) => ({
    x: seats.reduce((sum, seat) => sum + seat.x, 0) / seats.length,
    z: seats.reduce((sum, seat) => sum + seat.z, 0) / seats.length,
  })
  const lowBrass = [...seatsFor('Trombones'), ...seatsFor('Tuba')]
  const lowBrassGroup = groups.find((group) => group.members.some((member) => member.section === 'Tuba'))!
  assert.deepEqual(lowBrassGroup.members.map(({ section }) => section), ['Tuba', 'Trombones', 'Trombones', 'Trombones'])
  const trumpets = seatsFor('Trumpets')
  const brassYaw = Math.PI - 15 * Math.PI / 180
  for (const seat of [...lowBrass, ...trumpets]) {
    assert.ok(Math.abs(seat.yaw - brassYaw) < 1e-9, 'brass should turn 15° toward the conductor')
    assert.ok(seat.x > 0, 'brass should sit stage left')
  }
  const facing = { x: -Math.sin(brassYaw), z: -Math.cos(brassYaw) }
  const across = (seat: { x: number; z: number }) => seat.x * facing.z - seat.z * facing.x
  const normal = (seat: { x: number; z: number }) =>
    -seat.x * Math.sin(Math.PI - brassYaw) + seat.z * Math.cos(Math.PI - brassYaw)
  const tromboneLanes = seatsFor('Trombones').map(across).sort((a, b) => a - b)
  const trumpetLanes = trumpets.map(across).sort((a, b) => a - b)
  const tuba = seatsFor('Tuba')[0]
  const tubaLane = across(tuba)
  assert.ok(tubaLane < tromboneLanes[0], 'tuba should be on the opposite end of the trombones from before')
  const lowBrassNormal = lowBrass.map(normal)
  assert.ok(lowBrassNormal.every((position) => Math.abs(position - lowBrassNormal[0]) < 1e-9),
    'tuba and trombones should lie on the same rotated group axis')
  const trombones = seatsFor('Trombones').sort((a, b) => across(a) - across(b))
  const groupPlayers = [tuba, ...trombones]
  for (let index = 1; index < groupPlayers.length; index += 1) {
    const gap = Math.hypot(groupPlayers[index].x - groupPlayers[index - 1].x, groupPlayers[index].z - groupPlayers[index - 1].z)
    assert.ok(Math.abs(gap - 3) < 1e-9, 'tuba and trombones should be spaced 3 feet apart after group rotation')
  }
  trumpetLanes.forEach((lane, index) => assert.ok(
    Math.abs(lane - (tromboneLanes[index] + tromboneLanes[index + 1]) / 2) < 1e-9,
    'each trumpet should aim through a gap between trombones'))
  const offset = { x: center(trumpets).x - center(lowBrass).x, z: center(trumpets).z - center(lowBrass).z }
  assert.ok(offset.x * facing.x + offset.z * facing.z < 0, 'trumpets should be behind the low brass')

  const winds = ['Flutes', 'Oboes', 'Clarinets', 'Bassoons'].flatMap(seatsFor)
  const horns = seatsFor('Horns')
  const bassoons = seatsFor('Bassoons')
  const tubaStandRightDepth = tuba.z - Math.cos(tuba.yaw) * 1.35 - Math.sin(tuba.yaw) * 0.7
  assert.ok(horns.every((seat) => Math.abs(tubaStandRightDepth - (seat.z - Math.cos(seat.yaw) * 1.35)) < 0.005),
    'the player-right edge of the tuba stand should align with the horn stands')
  assert.ok(tuba.x - Math.max(...bassoons.map((seat) => seat.x)) >= 3,
    'tuba should sit a full wind spacing clear of the bassoon column')
  assert.deepEqual(horns.slice(0, 2).map((seat) => seat.x).sort((a, b) => a - b),
    bassoons.map((seat) => seat.x).sort((a, b) => a - b), 'first two horns should align behind the bassoons')
  const hornPair = horns.slice(0, 2).toSorted((a, b) => a.x - b.x)
  const hornTubaGap = seatEdgeGap(hornPair[1], tuba)
  const tubaTromboneGap = seatEdgeGap(tuba, trombones[0])
  const hornGap = seatEdgeGap(hornPair[0], hornPair[1])
  assert.ok(Math.abs(hornTubaGap - tubaTromboneGap) < 0.02 && Math.abs(hornTubaGap - hornGap) < 0.02,
    `seat-edge gaps should match: horns=${hornGap}, horn/tuba=${hornTubaGap}, tuba/trombone=${tubaTromboneGap}`)
  assert.ok(Math.max(...horns.map((seat) => seat.z)) < Math.min(...winds.map((seat) => seat.z)))
  const strings = venues.crossroads.musicianDesks
  for (const brass of [...lowBrass, ...trumpets]) {
    for (const desk of strings) {
      assert.ok(Math.hypot(brass.x - desk.x, brass.z - desk.z) > 18, 'brass should stay well clear of the string mics')
    }
  }
})

test('third horn sits player-right of horn 2 with the microphone centered behind it', async () => {
  const hornRow = venues.crossroads.musicianRows.find(({ section }) => section === 'Horns')
  assert.ok(hornRow)
  const horns = musicianRowSeats(hornRow)
  assert.equal(horns.length, 3)
  const second = horns[1]
  const third = horns[2]
  const forward = { x: -Math.sin(second.yaw), z: -Math.cos(second.yaw) }
  const right = { x: -forward.z, z: forward.x }
  const thirdOffset = { x: third.x - second.x, z: third.z - second.z }
  assert.ok(Math.abs(thirdOffset.x * right.x + thirdOffset.z * right.z - 3) < 1e-9
    && Math.abs(thirdOffset.x * forward.x + thirdOffset.z * forward.z) < 1e-9,
  'horn 3 should be 3 ft to the player-right of horn 2')

  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const mic = createStagePlan('barber', venues.crossroads).find(({ name }) => name === 'Mic: Horns')
    assert.ok(mic)
    assert.equal(mic.capsules.length, 1)
    const standOffset = { x: mic.x - second.x, z: mic.z - second.z }
    assert.ok(Math.abs(standOffset.x * forward.x + standOffset.z * forward.z + 3.3) < 1e-9,
      'horn microphone stand should stay 3.3 ft behind horn 2')
    for (const [label, point] of [['stand', mic], ['capsule', mic.capsules[0]]] as const) {
      const offset = { x: point.x - second.x, z: point.z - second.z }
      assert.ok(Math.abs(offset.x * right.x + offset.z * right.z) < 1e-9,
        `${label} should be centered behind horn 2`)
      assert.ok(offset.x * forward.x + offset.z * forward.z < 0,
        `${label} should be behind horn 2`)
    }
    const capsuleAdvance = (mic.capsules[0].x - mic.x) * forward.x + (mic.capsules[0].z - mic.z) * forward.z
    assert.ok(capsuleAdvance > 1.5, 'the capsule should point toward horn 2 beyond the 1.5 ft boom')

    const movedVenue = {
      ...venues.crossroads,
      musicianRows: venues.crossroads.musicianRows.map((row) =>
        row === hornRow ? { ...row, xs: row.xs.map((x) => x + 1), z: row.z - 0.5 } : row),
    }
    const movedMic = createStagePlan('barber', movedVenue).find(({ name }) => name === mic.name)
    assert.ok(movedMic)
    assert.ok(Math.abs(movedMic.x - mic.x - 1) < 1e-9 && Math.abs(movedMic.z - mic.z + 0.5) < 1e-9,
      'horn microphone should follow the horn row')
  } finally {
    await server.close()
  }
})

test('wind mono booms follow the inner flute and oboe pairs without stereo bars', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan, createRoomOrchestra, disposeObject, roomOrchestraBounds } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    for (const venue of [venues.crossroads, crossroadsCompact]) {
      const plan = createStagePlan('barber', venue)
      assert.ok(!plan.some(({ name }) => name === 'Mic: Wind stereo pair'))
      for (const section of ['Flutes', 'Oboes']) {
        const [principal, second] = venue.musicianRows
          .filter((row) => row.section === section).flatMap(musicianRowSeats)
        const mic = plan.find(({ name }) => name === `Mic: Winds between ${section} 1 and 2`)
        assert.ok(mic)
        assert.equal(mic.capsules.length, 1)
        assert.ok(Math.abs(mic.x - (principal.x + second.x) / 2) < 1e-9)
        assert.ok(Math.abs(mic.z - (principal.z + second.z) / 2 - 2.5) < 1e-9)
        assert.ok(Math.abs(mic.capsules[0].x - mic.x) < 1e-9,
          'capsule should remain centered between the first two players')
        assert.ok(mic.capsules[0].z < mic.z && mic.capsules[0].z > principal.z,
          'boom should reach toward the row without extending behind the players')

        const moved = createStagePlan('barber', {
          ...venue,
          musicianRows: venue.musicianRows.map((row) => row.section === section
            ? { ...row, xs: row.xs.map((x) => x + 0.5), z: row.z - 1 } : row),
        }).find(({ name }) => name === mic.name)
        assert.ok(moved)
        assert.ok(Math.abs(moved.x - mic.x - 0.5) < 1e-9 && Math.abs(moved.z - mic.z + 1) < 1e-9)
      }
    }
    const orchestra = createRoomOrchestra()
    try {
      const before = roomOrchestraBounds(orchestra)
      const room = orchestra.children.find((child) => child.userData.roomAmbience === true)
      assert.ok(room)
      room.position.z += 2
      assert.ok(roomOrchestraBounds(orchestra).equals(before),
        'moving the room mic should not move the orchestra placement anchor')
      for (const section of ['Flutes', 'Oboes']) {
        const stand = orchestra.getObjectByName(`Mic: Winds between ${section} 1 and 2`)
        assert.ok(stand?.getObjectByName('Microphone boom'))
        assert.ok(!stand.getObjectByName('Stereo bar'))
        const mic = stand.getObjectByName('Condenser microphone')
        assert.ok(mic)
        const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(mic.quaternion)
        assert.ok(direction.y < 0 && direction.z > 0, 'local capsule should aim down and back along the boom')
      }
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('room microphones use a 17 cm, 110 degree ORTF pair behind the main pair', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const microphones: THREE.Object3D[] = []
    const originalGetWorldPosition = THREE.Object3D.prototype.getWorldPosition
    THREE.Object3D.prototype.getWorldPosition = function (target: THREE.Vector3) {
      if (this.name === 'Condenser microphone' && this.parent?.name === 'Mic: Room ORTF stereo pair behind main pair') {
        microphones.push(this)
      }
      return originalGetWorldPosition.call(this, target)
    }
    let plan: ReturnType<typeof createStagePlan>
    try {
      plan = createStagePlan('barber', venues.crossroads)
    } finally {
      THREE.Object3D.prototype.getWorldPosition = originalGetWorldPosition
    }

    assert.equal(microphones.length, 2)
    microphones.forEach((mic) => {
      assert.ok(mic instanceof THREE.Mesh)
      mic.geometry.computeBoundingBox()
      assert.ok(mic.geometry.boundingBox && Math.abs(mic.geometry.boundingBox.max.y) < 1e-7,
        'microphone origin should mark the front capsule tip')
    })
    const capsules = microphones.map((mic) => mic.getWorldPosition(new THREE.Vector3()))
    assert.ok(Math.abs(capsules[0].distanceTo(capsules[1]) * 30.48 - 17) < 1e-8,
      'capsule tips should be 17 cm apart')
    const directions = microphones.map((mic) =>
      new THREE.Vector3(0, 1, 0).applyQuaternion(mic.getWorldQuaternion(new THREE.Quaternion())))
    assert.ok(Math.abs(THREE.MathUtils.radToDeg(directions[0].angleTo(directions[1])) - 110) < 1e-8,
      'capsules should face 110 degrees apart')
    assert.ok(directions[0].x < 0 && directions[1].x > 0
      && directions.every((direction) => direction.y < 0 && direction.z < 0),
    'microphones should face outward and down toward the winds')

    const stand = microphones[0].parent
    assert.ok(stand && stand === microphones[1].parent)
    const stage = stand.parent
    assert.ok(stage)
    const target = new THREE.Vector3(0, venues.crossroads.tiers[0].height + 4, -58 + stage.position.z)
    const midpoint = capsules[0].clone().add(capsules[1]).multiplyScalar(0.5)
    const bisector = directions[0].clone().add(directions[1]).normalize()
    assert.ok(bisector.distanceTo(target.sub(midpoint).normalize()) < 1e-8,
      'the center of the room pair should aim at the orchestra')
    assert.ok(capsules.every((capsule) =>
      capsule.y - venues.crossroads.tiers[0].height > 7.8
        && capsule.y - venues.crossroads.tiers[0].height <= 8),
    'capsules should sit about 8 feet above the deck')
    const boom = stand.getObjectByName('Microphone boom')
    const bar = stand.getObjectByName('Stereo bar')
    assert.equal(boom, undefined, 'room pair should use an upright stand')
    assert.ok(bar instanceof THREE.Mesh && bar.geometry instanceof THREE.CylinderGeometry)
    assert.ok(Math.abs(bar.geometry.parameters.height * 30.48 - 20) < 1e-8,
      'stereo bar should be 20 cm long')

    const mainMic = plan.find(({ name }) => name === 'Mic: Main stereo pair behind conductor')
    const conductor = plan.find(({ name }) => name.startsWith('Conductor mannequin'))
    const windMic = plan.find(({ name }) => name === 'Mic: Room ORTF stereo pair behind main pair')
    assert.ok(mainMic && conductor)
    assert.ok(windMic)
    assert.ok(Math.abs(windMic.z - mainMic.z - 10) < 1e-9)
    assert.equal(windMic.x, conductor.x)
    assert.ok(windMic.z > mainMic.z && mainMic.z > conductor.z)
    const { planToRoom } =
      await server.ssrLoadModule('/src/AmpPowerLayout.ts') as typeof import('../src/AmpPowerLayout.ts')
    for (const facing of ['windows', 'rear'] as const) {
      const placement = placementForFacing(defaultComparison.placement, facing)
      const roomPosition = planToRoom(windMic, placement)
      const mainPosition = planToRoom(mainMic, placement)
      const conductorPosition = planToRoom(conductor, placement)
      assert.ok(roomPosition.x > 1 && roomPosition.x < communityRoom.width - 1
        && roomPosition.z < -1 && roomPosition.z > -communityRoom.length + 1,
      'room stand should remain inside the room in either orientation')
      assert.ok(Math.abs(roomPosition.x - conductorPosition.x) < 1e-9)
      assert.ok(Math.abs(roomPosition.z - conductorPosition.z) > Math.abs(mainPosition.z - conductorPosition.z),
        'room pair should remain farther behind the conductor after reversing')
    }
    assert.equal(windMic.capsules.length, 2)
    assert.ok(Math.abs(Math.hypot(
      windMic.capsules[0].x - windMic.capsules[1].x,
      windMic.capsules[0].z - windMic.capsules[1].z,
    ) * 30.48 - 17) < 1e-8, 'stage plan should show the 17 cm capsule spacing')
  } finally {
    await server.close()
  }
})

test('brass pair is set back from and centered on the second trombone', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const group = venues.crossroads.musicianGroups.find(({ members }) =>
      members.some(({ section }) => section === 'Tuba'))
    assert.ok(group)
    const secondTrombone = musicianGroupSeats(group).filter(({ section }) => section === 'Trombones')[1]
    assert.ok(secondTrombone)
    const facing = { x: -Math.sin(secondTrombone.yaw), z: -Math.cos(secondTrombone.yaw) }
    const mic = createStagePlan('barber', venues.crossroads).find(({ name }) => name === 'Mic: Brass stereo pair')
    assert.ok(mic)
    const offset = { x: mic.x - secondTrombone.x, z: mic.z - secondTrombone.z }
    assert.ok(Math.abs(offset.x * facing.x + offset.z * facing.z - 6.3) < 1e-9,
      'stand should be 6.3 feet in front of trombone 2')
    assert.ok(Math.abs(offset.x * facing.z - offset.z * facing.x) < 1e-9,
      'stand should remain centered on trombone 2')
    assert.equal(mic.capsules.length, 2)
    const center = {
      x: (mic.capsules[0].x + mic.capsules[1].x) / 2 - secondTrombone.x,
      z: (mic.capsules[0].z + mic.capsules[1].z) / 2 - secondTrombone.z,
    }
    assert.ok(Math.abs(center.x * facing.z - center.z * facing.x) < 1e-9,
      'stereo pair should remain centered on trombone 2')
  } finally {
    await server.close()
  }
})

test('Crossroads trumpets share a raised 2 m by 1 m riser', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const items = createStagePlan('barber', venues.crossroads)
    const riser = items.find(({ name }) => name === 'Trumpets riser')
    const trumpets = items.filter(({ name, kind }) => name === 'Trumpets' && kind === 'chair')
    const musicStands = items.filter(({ name }) => name === 'Trumpets individual music stand')
    assert.ok(riser)
    assert.equal(trumpets.length, 2)
    assert.equal(musicStands.length, 2)
    assert.ok(Math.abs(riser.height - 5.4 / 12) < 1e-5, 'riser should be 5.4 inches tall')
    const width = 2 / 0.3048
    const depth = 1 / 0.3048
    const cos = Math.abs(Math.cos(riser.yaw))
    const sin = Math.abs(Math.sin(riser.yaw))
    assert.ok(Math.abs(riser.width - (cos * width + sin * depth)) < 1e-5,
      'riser should be 2 meters wide along the trumpet row')
    assert.ok(Math.abs(riser.depth - (sin * width + cos * depth)) < 1e-5,
      'riser should be 1 meter deep')
    const raisedElevation = venues.crossroads.tiers[0].height + 5.4 / 12
    assert.ok(trumpets.every(({ elevation }) => Math.abs(elevation - raisedElevation) < 1e-9),
      'trumpet chairs should sit on the raised deck')
    assert.ok(musicStands.every(({ elevation }) => Math.abs(elevation - venues.crossroads.tiers[0].height) < 1e-9),
      'trumpet music stands should stand on the stage floor')
    assert.ok(riser.footprint && Math.abs(riser.footprint.width - width) < 1e-9
      && Math.abs(riser.footprint.depth - depth) < 1e-9, 'plan should draw the riser at its true rotated size')
    const forward = { x: -Math.sin(riser.yaw), z: -Math.cos(riser.yaw) }
    const standBaseRadius = 0.42
    for (const stand of musicStands) {
      const ahead = (stand.x - riser.x) * forward.x + (stand.z - riser.z) * forward.z
      assert.ok(ahead - standBaseRadius > depth / 2, 'trumpet stand bases should clear the riser front edge')
      assert.ok(ahead - standBaseRadius - depth / 2 < 0.3, 'trumpet stands should stay close to the riser')
    }
  } finally {
    await server.close()
  }
})

test('double bass mic and music stands stay outside the seated instrument space', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const { doubleBassSpace } = await server.ssrLoadModule('/src/Venues.ts') as typeof import('../src/Venues.ts')
    const items = createStagePlan('barber', venues.crossroads)
    const stool = items.find(({ name, kind }) => name === 'Basses' && kind === 'chair')
    const mic = items.find(({ name }) => name === 'Mic: Double bass')
    const musicStand = items.find(({ name }) => name === 'Basses individual music stand')
    assert.ok(stool && mic && musicStand)
    assert.ok(!items.some(({ name }) => name === 'Double bass'), 'the bass instrument should not be displayed')
    const forward = { x: -Math.sin(stool.yaw), z: -Math.cos(stool.yaw) }
    const right = { x: -forward.z, z: forward.x }
    const spaceCenter = {
      x: stool.x + forward.x * doubleBassSpace.forward + right.x * doubleBassSpace.right,
      z: stool.z + forward.z * doubleBassSpace.forward + right.z * doubleBassSpace.right,
    }
    const local = (point: { x: number; z: number }) => {
      const dx = point.x - spaceCenter.x
      const dz = point.z - spaceCenter.z
      return { right: dx * right.x + dz * right.z, forward: dx * forward.x + dz * forward.z }
    }
    const standOffset = local(musicStand)
    assert.ok(Math.abs(standOffset.forward - (2.6 - doubleBassSpace.forward)) < 1e-9
      && Math.abs(standOffset.right - (1.5 - doubleBassSpace.right)) < 1e-9,
    'music stand should retain its position relative to the stool')
    assert.ok(Math.abs(local(mic).forward - (doubleBassSpace.depth / 2 + 1.15)) < 1e-9
      && Math.abs(local(mic).right) < 1e-9, 'mic stand should retain its position relative to the stool')
    const outside = (point: { x: number; z: number }, radius: number) => {
      const { right: r, forward: f } = local(point)
      return Math.hypot(
        Math.max(0, Math.abs(r) - doubleBassSpace.width / 2),
        Math.max(0, Math.abs(f) - doubleBassSpace.depth / 2),
      ) - radius
    }
    const standBaseRadius = 0.42
    assert.ok(outside(mic, standBaseRadius) >= 0.5, 'mic stand base should be clear of the bass')
    assert.ok(local(mic).forward > doubleBassSpace.depth / 2, 'mic stand should be in front of the bass')
    assert.equal(mic.capsules.length, 1)
    assert.ok(outside(mic.capsules[0], 0.05) > 0.25, 'mic capsule should be outside the instrument space')
    const capsuleGap = local(mic.capsules[0]).forward - doubleBassSpace.depth / 2
    assert.ok(capsuleGap < 1, 'mic capsule should stay close to the bass')
    assert.ok(outside(musicStand, standBaseRadius) >= 0, 'music stand base should be clear of the bass')
  } finally {
    await server.close()
  }
})

test('Crossroads conductor pair matches the Meydenbauer AKG C414 overheads', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const crossroads = createStagePlan('barber', venues.crossroads)
      .find(({ name }) => name === 'Mic: Main stereo pair behind conductor')
    const meydenbauer = createStagePlan('barber', venues.meydenbauer)
      .find(({ name }) => name === 'Inputs 1-2: Overheads L/R')
    assert.ok(crossroads && meydenbauer)
    assert.equal(crossroads.label, 'M')
    assert.equal(crossroads.capsules.length, 2)
    const offsets = (mic: typeof crossroads) => mic.capsules.map(({ x, z }) => ({ x: x - mic.x, z: z - mic.z }))
    offsets(crossroads).forEach((offset, index) => {
      const expected = offsets(meydenbauer)[index]
      assert.ok(Math.abs(offset.x - expected.x) < 1e-9 && Math.abs(offset.z - expected.z) < 1e-9,
        'capsules should use the same spaced C414 layout')
    })
    assert.ok(Math.abs(crossroads.height - meydenbauer.height) < 1e-9, 'stand should be the same height')
  } finally {
    await server.close()
  }
})

test('compact strings stay close to the conductor with clear chairs and music-stand bases', () => {
  const desks = venues.crossroads.musicianDesks
  const first = desks.find((desk) => desk.section === 'First violins')!
  const second = desks.find((desk) => desk.section === 'Second violins')!
  const viola = desks.find((desk) => desk.section === 'Violas')!
  const cello = desks.find((desk) => desk.section === 'Cellos')!
  const conductor = { x: 0, z: -44 }
  const yawFor = (desk: typeof viola) =>
    desk.yaw ?? Math.atan2(desk.x - conductor.x, desk.z - conductor.z)
  const chairsFor = (desk: typeof viola) => stringDeskChairPositions(desk, yawFor(desk))
  const violaChairs = chairsFor(viola)
  const violaPair = stringDeskChairPositions({ x: viola.x, z: viola.z, players: 2 }, yawFor(viola))
  assert.equal(violaChairs.length, 1)
  assert.ok(Math.abs(violaChairs[0].x - (violaPair[0].x + violaPair[1].x) / 2) < 1e-9
    && Math.abs(violaChairs[0].z - (violaPair[0].z + violaPair[1].z) / 2) < 1e-9,
  'viola should be centered in the space of a two-person desk')

  for (const [desk, maximumDistance] of [[first, 5], [cello, 6]] as const) {
    for (const seat of chairsFor(desk)) {
      assert.ok(Math.hypot(seat.x - conductor.x, seat.z - conductor.z) <= maximumDistance,
        `${desk.section} should remain close to the conductor`)
    }
  }
  assert.ok(chairsFor(second).every((seat) => seat.x >= first.x + 1),
    'second violins should shift inward clear of the first violins')
  assert.ok(cello.x - viola.x >= 1.5 && cello.x - viola.x <= 2.5 && viola.z < cello.z,
    'viola should sit upstage and toward stage right of the front cello desk')

  const seats = desks.flatMap((desk) => chairsFor(desk).map((seat) => ({ ...seat, yaw: yawFor(desk) })))
  for (let firstIndex = 0; firstIndex < seats.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < seats.length; secondIndex += 1) {
      const gap = seatEdgeGap(seats[firstIndex], seats[secondIndex])
      assert.ok(gap >= 1, `string chair edges should have at least 1 ft clearance: ${gap}`)
    }
  }
  const compactSeats = crossroadsCompact.musicianDesks.flatMap((desk) =>
    chairsFor(desk).map((seat) => ({ ...seat, yaw: yawFor(desk) })))
  for (let firstIndex = 0; firstIndex < compactSeats.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < compactSeats.length; secondIndex += 1) {
      const gap = seatEdgeGap(compactSeats[firstIndex], compactSeats[secondIndex])
      assert.ok(gap >= 1, `moved string chairs should keep at least 1 ft clearance: ${gap}`)
    }
  }
  const distanceToRectangle = (
    point: { x: number; z: number },
    rectangle: { x: number; z: number; yaw: number },
    halfWidth: number,
    halfDepth: number,
  ) => {
    const dx = point.x - rectangle.x
    const dz = point.z - rectangle.z
    const localX = dx * Math.cos(rectangle.yaw) - dz * Math.sin(rectangle.yaw)
    const localZ = dx * Math.sin(rectangle.yaw) + dz * Math.cos(rectangle.yaw)
    return Math.hypot(Math.max(0, Math.abs(localX) - halfWidth), Math.max(0, Math.abs(localZ) - halfDepth))
  }
  for (const desk of desks) {
    const yaw = yawFor(desk)
    const forwardDistance = desk.players === 1 ? 1.6 : 1.35
    const stand = { x: desk.x - Math.sin(yaw) * forwardDistance, z: desk.z - Math.cos(yaw) * forwardDistance }
    for (const seat of seats) {
      const clearance = distanceToRectangle(stand, seat, 0.725, 0.7) - 0.42
      assert.ok(clearance >= 0.4, `music-stand bases should clear string chairs by at least 0.4 ft: ${clearance}`)
    }
    assert.ok(distanceToRectangle(stand, { ...conductor, yaw: 0 }, 1.25, 1.25) - 0.42 >= 0.4,
      'music-stand bases should clear the conductor podium')
  }
})

test('winds sit close behind the strings with walking room, and the harp clears the piano', () => {
  const venue = venues.crossroads
  const backSecondViolin = venue.musicianDesks.find((desk) => desk.section === 'Second violins' && desk.players === 1)!
  const flutes = venue.musicianRows.find((row) => row.section === 'Flutes')!
  // Chair back half-depth plus stand offset in front of each wind chair.
  const clearance = (backSecondViolin.z - 0.7) - (flutes.z + 1.35)
  assert.ok(clearance >= 3 && clearance <= 4, `flute stands should sit 3 to 4 ft behind the strings: ${clearance}`)
  const [harp] = venue.harps
  const [piano] = venue.grandPianos
  assert.equal(piano.z, -45, 'piano should move 2 ft downstage')
  assert.equal(harp.z, -51.5, 'harp should move 1 additional ft downstage')
  assert.ok(harp.z > -53.5, 'harp should move downstage')
  assert.ok(piano.z - harp.z >= 5, 'harp should stay upstage and clear of the piano')
  const outerFluteX = Math.min(...musicianRowSeats(flutes).map((seat) => seat.x))
  assert.ok(harp.x > -16.4, 'harp should move toward center stage')
  assert.ok(harp.x + 39.5 / 24 + 0.25 < outerFluteX, 'harp should stay outside the outer flute player')
})

test('open piano has one downstage microphone aimed over the body and following the piano', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } = await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const plan = createStagePlan('barber', venues.crossroads)
    const piano = plan.find(({ name }) => name === 'Grand piano')
    const pianoMics = plan.filter(({ name }) => name.startsWith('Mic: Piano'))
    assert.ok(piano)
    assert.ok(piano.height > 4 && piano.height < 6, 'piano lid should be partly raised')
    assert.equal(pianoMics.length, 1)
    const [mic] = pianoMics
    assert.equal(mic.name, 'Mic: Piano (mono)')
    assert.equal(mic.capsules.length, 1)
    assert.ok(mic.z - 0.42 > piano.centerZ + piano.depth / 2, 'stand base should clear the piano downstage')
    const stage = venues.crossroads.tiers[0]
    assert.ok(mic.z + 0.42 < stage.z + stage.depth / 2, 'stand base should stay on the stage')
    const [capsule] = mic.capsules
    assert.ok(capsule.x > piano.x && capsule.x < piano.x + 5 && Math.abs(capsule.z - piano.z) < 1.5,
      'microphone should sit over the piano body')

    const [position] = venues.crossroads.grandPianos
    const movedVenue = {
      ...venues.crossroads,
      grandPianos: [{ x: position.x + 2, z: position.z - 1 }],
    }
    const movedMic = createStagePlan('barber', movedVenue).find(({ name }) => name === mic.name)
    assert.ok(movedMic)
    assert.ok(Math.abs(movedMic.x - mic.x - 2) < 1e-9 && Math.abs(movedMic.z - mic.z + 1) < 1e-9)
    assert.ok(Math.abs(movedMic.capsules[0].x - capsule.x - 2) < 1e-9
      && Math.abs(movedMic.capsules[0].z - capsule.z + 1) < 1e-9,
    'microphone and stand should move with the piano')
  } finally {
    await server.close()
  }
})

test('Crossroads percussion pivots at the suspended cymbal with bass drum then crash cymbals rearward', () => {
  for (const [venue, player] of [
    [venues.crossroads, { x: -15, z: -62.5 }],
    [crossroadsCompact, { x: -11.5, z: -71.5 }],
  ] as const) {
    const percussion = venue.percussion
    const find = (instrument: string) => percussion.find((item) => item.instrument === instrument)!
    const pivot = find('Suspended cymbal')
    const yaw = Math.atan2(player.x, player.z + 44)
    const local = (instrument: string) => {
      const item = find(instrument)
      const dx = item.x - player.x
      const dz = item.z - player.z
      return {
        forward: -dx * Math.sin(yaw) - dz * Math.cos(yaw),
        left: -dx * Math.cos(yaw) + dz * Math.sin(yaw),
      }
    }
    assert.equal(pivot.yaw, yaw)
    assert.ok(Math.abs(local('Suspended cymbal').forward - 2.2) < 1e-9)
    assert.ok(Math.abs(local('Suspended cymbal').left - 1.7) < 1e-9, 'pivot must not move')
    for (const instrument of ['Bass drum', 'Crash cymbals']) {
      assert.ok(Math.abs(local(instrument).left - local('Suspended cymbal').left) < 1e-9)
      assert.equal(find(instrument).yaw, yaw, 'heads and cymbal faces should point across the arm toward the player')
    }
    assert.ok(local('Suspended cymbal').forward > local('Bass drum').forward)
    assert.ok(local('Bass drum').forward > local('Crash cymbals').forward)
    for (const instrument of ['Mark tree', 'Triangle']) {
      assert.ok(Math.abs(local(instrument).forward - local('Suspended cymbal').forward) < 1e-9)
      assert.equal(find(instrument).yaw, yaw)
    }
    assert.ok(local('Triangle').left < local('Mark tree').left)
    assert.ok(local('Mark tree').left < local('Suspended cymbal').left)
    const wireless = createClickTrackPlan(venue).clickTrackWireless.find(({ label }) => label === 'Percussionist')!
    assert.ok(Math.hypot(wireless.x - player.x, wireless.z - player.z) < 1e-9,
      'swapping the instruments must not move the percussionist')
  }
})

test('front-mounted percussion spot clears the player and favors the triangle and mark tree', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createRoomOrchestra, disposeObject } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const orchestra = createRoomOrchestra('compact')
    try {
      orchestra.updateMatrixWorld(true)
      const stand = orchestra.getObjectByName('Mic: Auxiliary percussion — stage right')!
      const capsule = stand.getObjectByName('Condenser microphone')!
      const position = capsule.getWorldPosition(new THREE.Vector3())
      const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(capsule.getWorldQuaternion(new THREE.Quaternion()))
      const deckY = orchestra.position.y + venues.crossroads.tiers[0].height
      const pivot = orchestra.getObjectByName('Suspended cymbal')!
      const standOffset = stand.getWorldPosition(new THREE.Vector3())
        .sub(pivot.getWorldPosition(new THREE.Vector3()))
      const forwardOffset = -standOffset.x * Math.sin(pivot.rotation.y) - standOffset.z * Math.cos(pivot.rotation.y)
      assert.ok(forwardOffset - 0.42 - 0.54 >= 1,
        'stand base should clear the front arm by at least 1 ft, outside the player movement area')
      assert.ok(position.y - deckY > 5.5, 'boom should remain overhead')
      assert.ok(axis.y < -0.99, 'spot should point straight down over the quiet instruments')
      const at = (name: string, heightAboveDeck: number) => {
        const point = orchestra.getObjectByName(name)!.getWorldPosition(new THREE.Vector3())
        point.y = deckY + heightAboveDeck
        const offset = point.sub(position)
        return { distance: offset.length(), angle: THREE.MathUtils.radToDeg(axis.angleTo(offset)) }
      }
      const triangle = at('Triangle', 4)
      const markTree = at('Mark tree', 4)
      const crash = at('Crash cymbals on stand', 3.55)
      assert.ok(triangle.angle < 30 && markTree.angle < 30, 'quiet instruments should be on axis')
      assert.ok(crash.angle > 60, 'crash cymbals should stay well off axis')
      assert.ok(crash.distance > 1.5 * Math.max(triangle.distance, markTree.distance),
        'crash cymbals should be much farther from the spot than the quiet instruments')
    } finally {
      disposeObject(orchestra)
    }
  } finally {
    await server.close()
  }
})

test('Rehearsal Room renders the requested string arcs and centered winds on one floor', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const { default: StagePlan } =
      await server.ssrLoadModule('/src/StagePlan.tsx') as typeof import('../src/StagePlan.tsx')
    const venue = venues.rehearsal
    const plan = createStagePlan('barber', venue)
    const chairs = plan.filter(({ kind }) => kind === 'chair')
    const sections = Object.groupBy(chairs, ({ name }) => name)
    const expected = {
      'First violins': 16, 'Second violins': 15, Violas: 6, Cellos: 10, Basses: 4,
      Flutes: 7, Oboes: 3, Clarinets: 6, Bassoons: 3,
      Horns: 7, Trumpets: 5, Trombones: 4, Tuba: 1,
    }
    assert.deepEqual(Object.fromEntries(musicianLineup(venue).map(({ section, count }) => [section, count])), expected)
    assert.deepEqual(Object.fromEntries(Object.entries(sections)
      .filter(([name]) => name !== 'Harps')
      .map(([name, seats]) => [name, seats.filter(({ tentative }) => !tentative).length])), expected)
    // Two hoped-for violists complete the third arc but stay out of the headcount.
    assert.deepEqual(musicianLineup(venue).filter(({ tentative }) => tentative > 0)
      .map(({ section, tentative }) => [section, tentative]), [['Violas', 2]])
    const tentativeItems = plan.filter(({ tentative }) => tentative)
    assert.deepEqual(tentativeItems.map(({ kind }) => kind).sort(), ['chair', 'chair', 'musicStand'])

    const conductor = plan.find(({ name }) => name.startsWith('Conductor mannequin'))
    assert.ok(conductor)
    const [floor] = venue.tiers
    const front = floor.z + floor.depth / 2
    // Rows run straight back from the front edge, then turn as a half circle.
    const rowCenter = ({ across, deep }: (typeof rehearsalStringArcs)[number]) => front - (deep - across)
    const rowOffset = ({ x, z }: { x: number; z: number }, arc: (typeof rehearsalStringArcs)[number]) =>
      Math.abs((z >= rowCenter(arc) ? Math.abs(x) : Math.hypot(x, rowCenter(arc) - z)) - arc.across)
    const stringChairs = ['First violins', 'Cellos', 'Violas', 'Second violins']
      .flatMap((section) => sections[section])
      .map((seat) => {
        const sideFacing = Math.abs(seat.yaw) === Math.PI / 2
        const row = sideFacing
          ? rehearsalStringArcs.findIndex(({ across }) => Math.abs(Math.abs(seat.x) - across) < 0.01)
          : rehearsalStringArcs.map((arc) => rowOffset(seat, arc))
            .reduce((best, offset, index, offsets) => offset < offsets[best] ? index : best, 0)
        return {
          ...seat,
          sideFacing,
          row,
          angle: Math.atan2(seat.x, front - seat.z),
        }
      })
    assert.ok(stringChairs.every((seat) => seat.row >= 0 && (seat.sideFacing
      || rowOffset(seat, rehearsalStringArcs[seat.row]) < 0.3)), 'every string chair sits near a row arc')
    assert.ok(venue.musicianDesks.every((desk) => rehearsalStringArcs.some((arc) => {
      const center = rowCenter(arc)
      const facing = desk.z >= center ? Math.sign(desk.x) * Math.PI / 2 : Math.PI - Math.atan2(desk.x, center - desk.z)
      return rowOffset(desk, arc) < 1e-6 && Math.cos((desk.yaw ?? 0) - facing) > 1 - 1e-9
    })), 'every desk is centered on a row and faces across it')
    const arcs = rehearsalStringArcs.map((_, row) => stringChairs.filter((seat) => seat.row === row))
    const sectionNames = ['First violins', 'Cellos', 'Violas', 'Second violins']
    const requestedCounts = [[2, 2, 2, 2], [2, 4, 4, 2], [4, 4, 2, 6], [6, 0, 0, 3], [2, 0, 0, 2]]
    assert.deepEqual(arcs.map((arc) => arc.sort((a, b) => a.angle - b.angle).map(({ name }) => name)),
      requestedCounts.map((counts) => counts.flatMap((count, index) => Array(count).fill(sectionNames[index]))))
    assert.ok(arcs[0][0].sideFacing && arcs[0].at(-1)!.sideFacing && arcs[0][0].x < 0 && arcs[0].at(-1)!.x > 0,
      'the first arc wraps around the conductor from the front edge')
    assert.ok(arcs[2][0].sideFacing && Math.abs(arcs[2][0].angle + arcs[2].at(-1)!.angle) < 0.01,
      'the third arc starts and ends with violin desks equally close to the front edge')
    const thirdArcCellos = arcs[2].filter(({ name }) => name === 'Cellos')
    assert.ok(thirdArcCellos.every(({ angle }) => angle > -60 * Math.PI / 180 && angle < 0),
      'the third-arc cellos sit closer to the center line, leaving space for two first-violin desks')
    assert.ok(stringChairs.every(({ centerZ, depth }) => centerZ + depth / 2 <= front),
      'the ends of the arcs stay on the floor')
    for (const arc of arcs) {
      const squareEnds = arc.filter(({ sideFacing }) => sideFacing)
      assert.equal(squareEnds.length, 4)
      assert.ok(squareEnds.every(({ x, yaw, z }) =>
        yaw === Math.sign(x) * Math.PI / 2 && front - z < 4),
      'the outer desks sit at the front and face inward across the stage')
      for (const side of [-1, 1]) {
        const onSide = arc.filter(({ x }) => Math.sign(x) === side)
        if (onSide.every(({ sideFacing }) => sideFacing)) continue
        const gap = Math.min(...onSide.filter(({ sideFacing }) => sideFacing).flatMap((end) =>
          onSide.filter(({ sideFacing }) => !sideFacing).map((seat) => seatEdgeGap(end, seat))))
        assert.ok(gap > 1 && gap < 3.5, `the tighter arc still clears the flush desk (gap ${gap.toFixed(2)} ft)`)
      }
    }
    assert.ok(front - conductor.z > 0 && front - conductor.z <= 3,
      'the conductor stays near the center of the front edge')
    const firstRowInner = arcs[0].filter(({ sideFacing }) => !sideFacing)
    assert.ok(Math.max(...arcs[0].map(({ x }) => Math.abs(x))) <= 6, 'the first violin desks sit close to the conductor')
    assert.ok(firstRowInner.every(({ x, z }) => Math.hypot(x - conductor.x, z - conductor.z) > 4.5),
      'the first-row inner desks leave room around the podium')
    const centerPair = firstRowInner.toSorted((a, b) => Math.abs(a.x) - Math.abs(b.x)).slice(0, 2)
    const centerGap = seatEdgeGap(centerPair[0], centerPair[1])
    assert.ok(centerGap > 1 && centerGap < 1.5, `the center keeps a regular desk gap (gap ${centerGap.toFixed(2)} ft)`)

    const radii = arcs.map((arc) => Math.abs(arc.find(({ sideFacing }) => sideFacing)!.x))
    assert.ok(radii.slice(1).every((radius, index) => Math.abs(radius - radii[index] - 4) < 0.01),
      'string rows step out evenly across the stage')
    assert.deepEqual(rehearsalStringArcs.map(({ deep }) => deep), redmondStringArcs.map(({ deep }) => deep),
      'both layouts use the same tighter arc depths')
    const nextRowGap = Math.min(...arcs.slice(1).flatMap((arc, index) =>
      arc.flatMap((seat) => arcs[index].map((front) => seatEdgeGap(seat, front)))))
    assert.ok(nextRowGap > 1.25, `consecutive string rows keep clearance (gap ${nextRowGap.toFixed(2)} ft)`)
    const fourthRowSeconds = arcs[3].filter(({ name }) => name === 'Second violins')
    assert.equal(fourthRowSeconds.filter(({ sideFacing }) => sideFacing).length, 2,
      'the fourth-row outer second-violin desk is the pair')

    const fifthRowFirsts = arcs[4].filter(({ name }) => name === 'First violins')
    const outsideFifthRow = { across: rehearsalStringArcs[4].across + 0.75, deep: rehearsalStringArcs[4].deep + 0.75 }
    assert.ok(sections.Basses.every((bass) => rowOffset(bass, outsideFifthRow) < 1e-6),
      'basses follow the fifth-row arc just outside it, leaving instrument room')
    assert.ok(sections.Basses.every(({ x }) => x < 0), 'basses sit on the first-violin side')
    assert.ok(Math.max(...sections.Basses.map(({ z }) => z)) < Math.min(...fifthRowFirsts.map(({ z }) => z)) - 1,
      'basses curve on after the fifth-row first-violin desk')
    const deepest = (seats: typeof chairs) => Math.min(...seats.map(({ centerZ, depth }) => centerZ - depth / 2))
    assert.ok(deepest(sections.Basses) >= deepest(arcs[2].filter(({ name }) => name === 'Cellos')),
      'the basses reach no deeper than the third-row cellos')
    const bassStands = plan.filter(({ name }) => name === 'Basses individual music stand')
    assert.equal(bassStands.length, sections.Basses.length, 'each bass has its own stand')
    for (const bass of sections.Basses) {
      const forward = { x: -Math.sin(bass.yaw), z: -Math.cos(bass.yaw) }
      const stand = bassStands.toSorted((a, b) =>
        Math.hypot(a.x - bass.x, a.z - bass.z) - Math.hypot(b.x - bass.x, b.z - bass.z))[0]
      const ahead = (stand.x - bass.x) * forward.x + (stand.z - bass.z) * forward.z
      const sideways = (stand.x - bass.x) * forward.z - (stand.z - bass.z) * forward.x
      assert.ok(Math.abs(sideways) < 0.01 && ahead > 2, 'each bass stand is directly in front of its player')
    }
    const [flute, oboe, clarinet, bassoon] = ['Flutes', 'Oboes', 'Clarinets', 'Bassoons']
      .map((section) => sections[section][0])
    assert.equal(flute.x + oboe.x, 2 * conductor.x)
    assert.equal(flute.x, clarinet.x)
    assert.equal(oboe.x, bassoon.x)
    assert.equal(flute.z, oboe.z)
    assert.equal(clarinet.z, bassoon.z)
    assert.ok(clarinet.z < flute.z)
    assert.ok([flute, oboe, clarinet, bassoon].every((principal) => sections[principal.name].every(
      (seat) => Math.abs(principal.x - conductor.x) <= Math.abs(seat.x - conductor.x),
    )), 'the principal of each wind section is closest to the conductor line')

    const hornRows = [...new Set(sections.Horns.map(({ z }) => z))].sort((a, b) => b - a)
    assert.deepEqual(hornRows.map((z) => sections.Horns.filter((seat) => seat.z === z).length), [4, 3])
    const xsOf = (section: string, z?: number) => sections[section]
      .filter((seat) => z === undefined || seat.z === z).map(({ x }) => x).sort((a, b) => a - b)
    const spacings = (xs: number[]) => xs.slice(1).map((x, index) => +(x - xs[index]).toFixed(6))
    const frontHorns = xsOf('Horns', hornRows[0])
    assert.ok(spacings(frontHorns).every((gap) => gap === 3), 'horns use the winds\' 3 ft spacing')
    assert.deepEqual(xsOf('Horns', hornRows[1]), frontHorns.slice(1).map((x, index) => (x + frontHorns[index]) / 2),
      'second-row horns sit in the gaps of the first row')
    const backBrass = ['Trumpets', 'Trombones', 'Tuba'].flatMap((section) => sections[section])
    const frontBrass = [...sections.Horns.filter(({ z }) => z === hornRows[0]), ...backBrass]
    assert.equal(new Set(frontBrass.map(({ z }) => z)).size, 1,
      'trumpets, trombones and tuba share the front horn row')
    assert.ok(spacings(frontBrass.map(({ x }) => x).sort((a, b) => a - b)).every((gap) => gap === 3),
      'the front brass row uses the winds\' 3 ft spacing')
    const windXs = ['Clarinets', 'Bassoons'].flatMap((section) => sections[section]).map(({ x }) => x)
    assert.ok(frontBrass.every(({ x }) => windXs.every((windX) => Math.abs(x - windX) >= 1.5 - 1e-9))
      && frontBrass.some(({ x }) => windXs.some((windX) => Math.abs(x - windX - 1.5) < 1e-9)),
    'brass sit between the winds ahead of them')
    assert.equal(Math.max(...sections.Tuba.map(({ x }) => x)), 18, 'the tuba sits one chair closer to center')

    const harps = plan.filter(({ name }) => name === 'Concert harp')
    assert.equal(harps.length, 1)
    assert.equal(sections.Harps.length, 1)
    assert.ok(harps[0].x > 0 && sections.Harps[0].x > 0, 'harp and harpist are stage left')
    const thirdRowSeconds = arcs[2].filter(({ name, sideFacing }) => name === 'Second violins' && !sideFacing)
    const harpGap = Math.min(...thirdRowSeconds.map((seat) => Math.hypot(
      Math.max(Math.abs(harps[0].centerX - seat.centerX) - (harps[0].width + seat.width) / 2, 0),
      Math.max(Math.abs(harps[0].centerZ - seat.centerZ) - (harps[0].depth + seat.depth) / 2, 0),
    )))
    assert.ok(harpGap > 1.5 && harpGap < 3.5, `the harp sits close beside the third-row second violins (gap ${harpGap.toFixed(2)} ft)`)
    const strings = ['First violins', 'Second violins', 'Violas', 'Cellos', 'Basses']
      .flatMap((section) => sections[section])
    const others = ['Flutes', 'Oboes', 'Clarinets', 'Bassoons', 'Horns', 'Trumpets', 'Trombones', 'Tuba', 'Harps']
      .flatMap((section) => sections[section])
    const nearest = Math.min(...others.flatMap((seat) => strings.map((string) => seatEdgeGap(seat, string))))
    assert.ok(nearest > 1.5 && nearest < 5, `non-string players sit close behind the strings (gap ${nearest.toFixed(2)} ft)`)
    const timpani = plan.filter(({ name }) => name.endsWith('-inch timpano'))
    assert.ok(timpani.length > 0 && timpani.every(({ z }) => z < Math.min(...chairs.map((seat) => seat.z))))
    // The Rehearsal Room uses the Redmond percussion setup, shifted with its brass.
    const redmondPlan = createStagePlan('bald-mountain', venues.redmond)
    const percussionMarks = (items: typeof plan) => items.filter(({ percussionActive }) => percussionActive !== null)
      .map(({ name, x, z }) => ({ name, x: +x.toFixed(6), z: +z.toFixed(6) }))
    const shift = venues.rehearsal.musicianRows.find(({ section }) => section === 'Tuba')!.z
      - venues.redmond.musicianRows.find(({ section }) => section === 'Tuba')!.z
    assert.deepEqual(percussionMarks(plan),
      percussionMarks(redmondPlan).map((mark) => ({ ...mark, z: +(mark.z + shift).toFixed(6) })))
    const brassBack = Math.min(...['Trumpets', 'Trombones', 'Tuba'].flatMap((section) => sections[section])
      .map(({ centerZ, depth }) => centerZ - depth / 2))
    const auxiliary = plan.filter(({ percussionActive, name }) => percussionActive !== null && !name.endsWith('-inch timpano'))
    assert.ok(auxiliary.every(({ centerZ, depth }) => centerZ + depth / 2 < brassBack - 1),
      'the percussion row leaves room behind the brass chairs')
    assert.ok([...chairs, ...timpani].every(({ elevation }) => elevation === floor.height))

    const markup = renderToStaticMarkup(createElement(StagePlan, {
      scene: 'barber', venue, onLayerChange: () => {},
      layers: { musicians: true, microphones: true, clickWiring: true, power: true, cameras: true },
    }))
    assert.match(markup, /Orchestra lineup <span>91<\/span>/)
    assert.match(markup, /Violas<em class="stage-lineup-hoped"> \+(<!-- -->)?2(<!-- -->)? hoped<\/em>/)
    assert.match(markup, /Room dimensions and clearances are not yet confirmed/)
    assert.doesNotMatch(markup, /Mics &amp; DI|Click wiring|Amp power|Cameras|role="alert"/)
  } finally {
    await server.close()
  }
})

test('Redmond High School seats the rehearsal arcs between the proscenium walls', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { createStagePlan } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const { default: StagePlan } =
      await server.ssrLoadModule('/src/StagePlan.tsx') as typeof import('../src/StagePlan.tsx')
    const { pointInOutline, redmondHall } =
      await server.ssrLoadModule('/src/RedmondHall.ts') as typeof import('../src/RedmondHall.ts')
    const venue = venues.redmond
    assert.deepEqual(musicianLineup(venue), musicianLineup(venues.rehearsal), 'both arc venues seat the same orchestra')
    assert.deepEqual(venue.conductor, { x: 0, z: redmondHall.seamZ - 3 }, 'the conductor stands 3 ft upstage of the seam')

    // The flush outside violin desks stand in one line across the stage, facing across it.
    const outside = venue.musicianDesks.filter(({ yaw }) => Math.abs(Math.abs(yaw!) - Math.PI / 2) < 1e-9)
    assert.deepEqual(outside.map(({ section }) => section).toSorted(),
      [...Array(5).fill('First violins'), ...Array(5).fill('Second violins')])
    assert.ok(outside.every(({ z }) => Math.abs(z - outside[0].z) < 1e-9))

    const plan = createStagePlan('barber', venue)
    const offStage = plan.filter(({ centerX, centerZ, width, depth }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      .some(([sx, sz]) => !pointInOutline({ x: centerX + sx * width / 2, z: centerZ + sz * depth / 2 })))
    assert.deepEqual(offStage.map(({ name }) => name), [], 'everything fits on the stage outline')
    // The fifth row's chair backs leave 6 in to the proscenium walls, beside their downstage faces.
    const wallFront = redmondHall.prosceniumZ + redmondHall.prosceniumDepth
    const fifthRow = plan.filter(({ kind, name }) => kind === 'chair' && /violins/.test(name))
      .filter(({ centerX, width }) => Math.abs(centerX) + width / 2 > redmondHall.prosceniumHalfWidth - 0.6)
    assert.equal(fifthRow.length, 4)
    assert.ok(fifthRow.every(({ centerX, width }) =>
      Math.abs(redmondHall.prosceniumHalfWidth - Math.abs(centerX) - width / 2 - 0.5) < 0.01))
    assert.ok(fifthRow.some(({ centerZ, depth }) => centerZ - depth / 2 < wallFront), 'a fifth-row chair is beside the wall')
    const chairs = plan.filter(({ kind }) => kind === 'chair')
    const deepest = (name: string) => Math.min(...chairs.filter((chair) => chair.name === name).map(({ z }) => z))
    assert.ok(deepest('Basses') >= deepest('Cellos'), 'the basses reach no deeper than the third-row cellos')

    const timpani = plan.filter(({ name }) => name.endsWith('-inch timpano')).sort((a, b) => b.x - a.x)
    assert.deepEqual(timpani.map(({ name }) => name), [32, 29, 26, 23].map((size) => `${size}-inch timpano`))
    for (const [index, drum] of timpani.slice(1).entries()) {
      const previous = timpani[index]
      const dx = previous.x - drum.x
      const dz = drum.z - previous.z
      assert.ok(Math.abs(Math.hypot(dx, dz) - (previous.width + drum.width) / 2) < 0.001, 'adjacent rims touch')
      assert.ok(Math.abs(Math.atan2(dz, dx) - (1 - index) * Math.PI / 4) < 0.001, 'the arc opens upstage')
    }
    const [, drum29, drum26] = timpani
    assert.ok(Math.abs(drum29.x - drum29.width / 2) < 0.001)
    assert.ok(Math.abs(drum26.x + drum26.width / 2) < 0.001, 'the middle rims meet on centerline')

    const render = (shown: typeof venue) => renderToStaticMarkup(createElement(StagePlan, {
      scene: 'barber', venue: shown, onLayerChange: () => {},
      layers: { musicians: true, microphones: true, clickWiring: true, power: true, cameras: true },
    }))
    const markup = render(venue)
    assert.match(markup, /data-hall-walls="redmond"/)
    assert.equal([...markup.matchAll(/-inch timpano[^<]*<\/title><circle/g)].length, 4)
    assert.doesNotMatch(render(venues.rehearsal), /data-hall-walls/, 'the rehearsal room keeps its plain floor')
  } finally {
    await server.close()
  }
})

test('Redmond Pathétique scenes share one set of percussion marks on both sides of the timpani', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { default: SceneSelector } =
      await server.ssrLoadModule('/src/StageScenes.tsx') as typeof import('../src/StageScenes.tsx')
    const { stageSceneForVenue } =
      await server.ssrLoadModule('/src/StageProgram.ts') as typeof import('../src/StageProgram.ts')
    const { createStagePlan } =
      await server.ssrLoadModule('/src/Venue3D.tsx') as typeof import('../src/Venue3D.tsx')
    const venue = venues.redmond
    const program = ['bald-mountain', 'morning-mood', 'masquerade', 'tchaikovsky-6'] as const
    const selector = renderToStaticMarkup(createElement(SceneSelector, {
      venue: 'redmond', scene: stageSceneForVenue('redmond', 'barber'), onChange: () => {},
    }))
    assert.deepEqual([...selector.matchAll(/<option (?:disabled="" )?value="([^"]+)"/g)].map((match) => match[1]),
      [...program.slice(0, 3), 'intermission', program[3]])
    assert.match(selector, /value="bald-mountain" selected=""/)
    assert.equal(stageSceneForVenue('meydenbauer', 'masquerade'), 'barber')

    const plans = program.map((scene) => createStagePlan(scene, venue))
    const percussion = plans.map((plan) => plan.filter((item) => item.percussionActive !== null))
    const shared = ['Yamaha 7000 concert bass drum', 'Crash cymbals on stand', '20-inch tam-tam']
    const drums = [32, 29, 26, 23].map((size) => `${size}-inch timpano`)
    const expectedActive = [
      [...drums, ...shared, 'Snare drum', 'Xylophone', 'Mark tree'],
      drums,
      [...drums, ...shared, 'Snare drum', 'Suspended cymbal', 'Ride cymbal with chain', 'Masquerade table'],
      [...drums, ...shared],
    ]
    percussion.forEach((fixtures, index) => {
      assert.deepEqual(fixtures.filter((item) => index !== 1 || item.percussionActive).map((item) => item.name).sort(),
        expectedActive[index].toSorted(), program[index])
    })
    const marks = (fixtures: typeof percussion[number]) => fixtures.map(({ name, x, z }) => ({ name, x, z }))
    assert.deepEqual(marks(percussion[1]), marks(percussion[0]))
    const stageRight = ['Snare drum', 'Mark tree', 'Masquerade table']
    for (const fixtures of percussion) {
      const timpani = fixtures.filter(({ name }) => drums.includes(name))
      const rightEdge = Math.min(...timpani.map(({ centerX, width }) => centerX - width / 2))
      const leftEdge = Math.max(...timpani.map(({ centerX, width }) => centerX + width / 2))
      const middle = timpani.filter(({ name }) => name === drums[1] || name === drums[2])
      const downstageEdge = Math.max(...middle.map(({ centerZ, depth }) => centerZ + depth / 2))
      for (const { name, centerX, centerZ, width, depth } of fixtures.filter(({ name }) => !drums.includes(name))) {
        assert.ok(stageRight.includes(name) ? centerX + width / 2 < rightEdge : centerX - width / 2 > leftEdge,
          `${name} is on the correct side of the timpani`)
        assert.ok(Math.abs(centerZ + depth / 2 - downstageEdge) < 0.001,
          `${name} lines up with the downstage end of the middle timpani`)
      }
    }
    const rearHorn = plans[0].filter(({ kind, name }) => kind === 'chair' && name === 'Horns')
      .sort((a, b) => a.z - b.z || b.x - a.x)[0]
    const timpaniStageRightEdge = Math.min(...percussion[0].filter(({ name }) => drums.includes(name))
      .map(({ centerX, width }) => centerX - width / 2))
    const [table, snare] = ['Masquerade table', 'Snare drum'].map((name) => percussion[2].find((item) => item.name === name)!)
    const gaps = [
      table.centerX - table.width / 2 - (rearHorn.centerX + rearHorn.width / 2),
      snare.centerX - snare.width / 2 - (table.centerX + table.width / 2),
      timpaniStageRightEdge - (snare.centerX + snare.width / 2),
    ]
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.05 && Math.min(...gaps) > 1,
      `the table and snare space evenly between the rear horns and timpani (${gaps.map((gap) => gap.toFixed(2))})`)
    // Every scene uses the same marks, so changeovers only swap gear in place.
    const allMarks = new Map(percussion.flat().map(({ name, x, z }) => [name, { x, z }]))
    for (const fixtures of percussion) {
      for (const { name, x, z } of fixtures) assert.deepEqual({ x, z }, allMarks.get(name), `${name} keeps one mark`)
    }
    const order = (index: number) => percussion[index].filter(({ name }) => !drums.includes(name))
      .sort((a, b) => a.x - b.x).map(({ name }) => name)
    assert.deepEqual(order(0), ['Mark tree', 'Snare drum', ...shared, 'Xylophone'])
    assert.deepEqual(order(2), ['Masquerade table', 'Snare drum', ...shared, 'Suspended cymbal', 'Ride cymbal with chain'])
    const largeDrum = percussion[3].find(({ name }) => name === drums[0])!
    const bassDrum = percussion[3].find(({ name }) => name === shared[0])!
    const bassGap = bassDrum.centerX - bassDrum.width / 2 - (largeDrum.centerX + largeDrum.width / 2)
    assert.ok(bassGap > 1 && bassGap < 1.5, 'the bass drum sits close to the timpani without touching')
    assert.equal(percussion[2].find(({ name }) => name === 'Masquerade table')?.percussionDetails,
      'Triangle, castanets, low and high cowbells, slapstick (whip substitute), tambourine, ratchet, vibraslap, motor horn, 3 kazoos. Timpanist doubles on tambourine')
    assert.ok(!percussion[2].some(({ name }) => ['Triangle', 'Tambourine tray', 'Masquerade tray'].includes(name)),
      'small percussion uses only the shared table, including when parked')
    assert.equal(percussion[0].find(({ name }) => name === 'Mark tree')?.percussionDetails, 'Substitute for wind chimes')
    assert.equal(percussion[2].find(({ name }) => name === 'Ride cymbal with chain')?.percussionDetails, 'Substitute for sizzle cymbal')
    assert.deepEqual(plans[3].filter((item) => item.kind === 'chair'), plans[0].filter((item) => item.kind === 'chair'),
      'the orchestra chairs stay on their marks')

    for (const sceneIndex of [0, 2, 3]) {
      const fixtures = percussion[sceneIndex]
      const chairs = plans[sceneIndex].filter((item) => item.kind === 'chair')
      for (const [index, fixture] of fixtures.entries()) {
        for (const other of [...chairs, ...fixtures.slice(index + 1)]) {
          if (drums.includes(fixture.name) && drums.includes(other.name)) continue
          const xGap = Math.abs(fixture.centerX - other.centerX) - (fixture.width + other.width) / 2
          const zGap = Math.abs(fixture.centerZ - other.centerZ) - (fixture.depth + other.depth) / 2
          assert.ok(xGap >= 0.25 || zGap >= 0.25, `${fixture.name} and ${other.name} keep separated footprints`)
        }
      }
    }
  } finally {
    await server.close()
  }
})

test('Redmond audience photo registers the 360 floor tape and round trips its rays', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { perspectiveDirection, perspectiveUV } =
      await server.ssrLoadModule('/src/PanoramaProjection.ts') as typeof import('../src/PanoramaProjection.ts')
    const { redmondAudiencePhoto: photo, redmondDeckHeight, redmondHall, redmondPanorama: pano } =
      await server.ssrLoadModule('/src/RedmondHall.ts') as typeof import('../src/RedmondHall.ts')
    const { createRedmondHallProxy } =
      await server.ssrLoadModule('/src/RedmondHall3D.ts') as typeof import('../src/RedmondHall3D.ts')

    // Where the downstage-running tape lines and the far tape line cross the pit seam, picked in
    // the 4096 by 2048 panorama and the 889 by 500 audience photo.
    const landmarks = [
      [[3600.9, 1167.8], [175, 399]], [[3692.0, 1184.9], [245, 398]], [[3806.3, 1204.5], [310, 398]],
      [[3948.3, 1217.6], [383, 398]], [[8.7, 1224.1], [450, 399]], [[167.6, 1219.6], [518, 398]],
      [[311.7, 1206.6], [590, 398]],
    ]
    const errors = landmarks.map(([[pu, pv], [u, v]]) => {
      const ray = panoramaDirection(pu / 4096, pv / 2048, pano)
      const s = (redmondDeckHeight - pano.y) / ray.y
      const point = { x: pano.x + s * ray.x, y: redmondDeckHeight, z: pano.z + s * ray.z }
      assert.ok(Math.abs(point.z - redmondHall.seamZ) < 0.5, 'the landmarks lie on the pit seam')
      const uv = perspectiveUV(point, photo)
      assert.ok(uv)
      return Math.hypot(uv.u * photo.width - u, uv.v * photo.height - v)
    })
    assert.ok(Math.max(...errors) < 3, `each landmark registers within 3 px (${errors.map((e) => e.toFixed(1))})`)
    assert.ok(Math.sqrt(errors.reduce((sum, e) => sum + e * e, 0) / errors.length) < 2.5, 'the fit is about 2 px RMS')

    for (const [u, v] of [[0.5, 0.5], [0.02, 0.97], [0.93, 0.1], [0.3, 0.8]]) {
      const ray = perspectiveDirection(u, v, photo)
      assert.ok(Math.abs(Math.hypot(ray.x, ray.y, ray.z) - 1) < 1e-12)
      const uv = perspectiveUV({ x: photo.x + 40 * ray.x, y: photo.y + 40 * ray.y, z: photo.z + 40 * ray.z }, photo)
      assert.ok(uv && Math.abs(uv.u - u) < 1e-9 && Math.abs(uv.v - v) < 1e-9, `UV ${u},${v} should round trip`)
    }
    assert.ok(perspectiveDirection(0.5, 0.5, photo).z > 0.99, 'the photo faces the house')
    assert.equal(perspectiveUV({ x: 0, y: 5, z: -80 }, photo), null, 'the stage house is behind the photo camera')

    // The photo covers the raked house and booth, and the proxy gives the house its own material.
    const booth = perspectiveUV({ x: 0, y: redmondDeckHeight + 15.6, z: redmondHall.houseRearZ }, photo)
    assert.ok(booth && Math.abs(booth.u - 0.5) < 0.05 && booth.v > 0.4 && booth.v < 0.5, 'the booth window sits just above center')
    const proxy = createRedmondHallProxy(0)
    assert.deepEqual(proxy.group.children.map(({ name }) => name),
      ['Stage from the 360 photo', 'House from the audience, center house and 360 photos'])
    assert.equal(proxy.photoUniforms.map, proxy.uniforms.map, 'both meshes share the panorama texture')
    const house = proxy.group.children[1] as THREE.Mesh
    const positions = house.geometry.getAttribute('position')
    let seen = 0
    for (let i = 0; i < positions.count; i++) {
      const uv = perspectiveUV({ x: positions.getX(i), y: positions.getY(i), z: positions.getZ(i) }, photo)
      if (uv && uv.u >= 0 && uv.u <= 1 && uv.v >= 0 && uv.v <= 1) seen++
    }
    assert.ok(seen > positions.count * 0.2, 'a good share of the house proxy lands inside the audience photo')
  } finally {
    await server.close()
  }
})

test('venue URLs preserve old links and handle other query parameters', () => {
  assert.equal(venueFromSearch(''), 'meydenbauer')
  assert.equal(venueFromSearch('?venue=crossroads'), 'crossroads')
  assert.equal(venueFromSearch('?other=value&venue=crossroads'), 'crossroads')
  assert.equal(venueFromSearch('?venue=meydenbauer'), 'meydenbauer')
  assert.equal(venueFromSearch('?other=value&venue=rehearsal'), 'rehearsal')
  assert.equal(venueFromSearch('?venue=constructor'), 'meydenbauer')
})
