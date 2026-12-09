// Feet, from the 36 x 58 ft published envelope and the two-photo spherical fit.
// Feature positions remain approximate by 2-4 ft, with additional scale uncertainty.
export const communityRoom = {
  width: 36,
  length: 58,
  kitchen: { start: 21.960862, end: 42.719519, height: 3.145961 },
  window: { start: 10.033034, end: 36 },
  divider: { start: 31.046835, end: 34.120832 },
  doors: [
    { start: 35.912761, end: 39.074510, height: 7.360728 },
    { start: 26.495794, end: 29.471795, height: 7.305130 },
  ],
  // Rear-corner exit alcove on the kitchen side, estimated from the center photo only:
  // vertical-edge bearings against the rear-wall and kitchen-wall planes, cross-checked
  // by a 6 ft folding table leaning on the fin. Roughly +/-1 ft. The door wall is at
  // `doorWall` from the rear wall, x 0..doorWidth; a full-height fin spans
  // x finStart..finEnd and projects finDepth from the rear wall.
  rearAlcove: { doorWall: 6.8, doorWidth: 4.4, finStart: 6.0, finEnd: 6.93, finDepth: 8.9 },
  // Window-end fin and exit: edge bearings plus a partly obscured floor contact.
  // The door-wall depth is especially uncertain; confirm the whole alcove on site.
  windowAlcove: { doorWall: 2.5, doorStart: 4.5, doorEnd: 7.5, finStart: 9.3, finEnd: 10.0, finDepth: 5.5 },
}

// A 3 ft approach plus 3 ft for uncertainty in the window-door position.
const windowExitBand = {
  id: 'window',
  x: communityRoom.windowAlcove.finStart / 2,
  z: -communityRoom.length + communityRoom.windowAlcove.doorWall + 3,
  width: communityRoom.windowAlcove.finStart,
  depth: 6,
}

export const roomExitBands = [
  ...communityRoom.doors.map((door, index) => ({
    id: `side-${index + 1}`,
    x: communityRoom.width - 1.5, z: -(door.start + door.end) / 2,
    width: 3, depth: door.end - door.start + 4,
  })),
  {
    id: 'rear',
    x: communityRoom.rearAlcove.finStart / 2, z: -communityRoom.rearAlcove.doorWall - 1.5,
    width: communityRoom.rearAlcove.finStart, depth: 3,
  },
  windowExitBand,
]

// Floor outline in Three.js coordinates (Z negative into the room), walking the
// walls with the room interior on the left of each edge.
export const roomOutline: Point2[] = (() => {
  const { width, length, rearAlcove: a, windowAlcove: w } = communityRoom
  return [
    { x: width, z: 0 }, { x: a.finEnd, z: 0 }, { x: a.finEnd, z: -a.finDepth },
    { x: a.finStart, z: -a.finDepth }, { x: a.finStart, z: -a.doorWall },
    { x: 0, z: -a.doorWall }, { x: 0, z: -length + w.doorWall },
    { x: w.finStart, z: -length + w.doorWall }, { x: w.finStart, z: -length + w.finDepth },
    { x: w.finEnd, z: -length + w.finDepth }, { x: w.finEnd, z: -length },
    { x: width, z: -length },
  ]
})()

// Wall plates read from the center panorama (x, z in room feet, height above the floor).
// Only the two counter-face duplex receptacles show clearly in the photo. The plate by the
// grand piano is treated as an outlet too; the divider plate may be a data or AV jack.
// Chairs and the piano hide the window wall and parts of the exit wall.
export type RoomOutlet = { id: string; label: string; x: number; z: number; height: number; kind: 'duplex' | 'unidentified' }
export const roomOutlets: RoomOutlet[] = [
  { id: 'counter-rear', label: 'Counter outlet, rear end', x: 0, z: -26.7, height: 1.4, kind: 'duplex' },
  { id: 'counter-window', label: 'Counter outlet, window end', x: 0, z: -38.3, height: 1.2, kind: 'duplex' },
  { id: 'exit-rail', label: 'Outlet by the grand piano', x: 36, z: -17.4, height: 2.85, kind: 'duplex' },
  { id: 'divider-base', label: 'Plate at the divider pillar base', x: 36, z: -30.7, height: 0.46, kind: 'unidentified' },
]

export const panoramas = {
  photo1: {
    label: '360: center of community room',
    file: 'hwmg4.jpg',
    source: 'https://kuula.co/share/hwmg4/collection/7DsZx',
    x: 19.354884, y: 3.935825, z: -31.659996,
    yaw: 1.496744, pitch: -0.385222, roll: 0.602891,
  },
}

export type RoomView = 'projected' | 'model'
export const roomViews: RoomView[] = ['projected', 'model']
export type Placement = { x: number; z: number; yaw: number }
export type Point2 = { x: number; z: number }
export type RoomFacing = 'windows' | 'rear'
export type RoomComparison = { placement: Placement; view: RoomView; opacity: number; layout: 'compact' }
export const defaultComparison: RoomComparison = {
  placement: { x: 18, z: -34, yaw: 0 }, view: 'projected', opacity: 1, layout: 'compact',
}
export const comparisonStorageKey = 'crossroads-room-comparison-v3'

export const roomFacing = ({ yaw }: Placement): RoomFacing | 'custom' => {
  if (yaw === 180) return 'windows'
  if (yaw === 0 || yaw === 360) return 'rear'
  return 'custom'
}

export const placementForFacing = (placement: Placement, facing: RoomFacing): Placement => {
  const base = roomFacing(placement) === 'custom' ? defaultComparison.placement : placement
  if (roomFacing(base) === facing) return base
  return {
    x: communityRoom.width - base.x,
    z: -communityRoom.length - base.z,
    yaw: (base.yaw + 180) % 360,
  }
}

export const isRoomComparison = (value: unknown): value is RoomComparison => {
  if (!value || typeof value !== 'object' || !('placement' in value)
    || !('view' in value) || !('opacity' in value)) return false
  const { placement, view, opacity } = value
  if (!placement || typeof placement !== 'object') return false
  const inRange = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
  return 'x' in placement && 'z' in placement && 'yaw' in placement
    && inRange(placement.x, 0, communityRoom.width)
    && inRange(placement.z, -communityRoom.length, 0)
    && inRange(placement.yaw, 0, 360) && inRange(opacity, 0, 1)
    && roomViews.includes(view as RoomView)
    && 'layout' in value && value.layout === 'compact'
}

export const loadRoomComparison = (storage: Pick<Storage, 'getItem'> = localStorage) => {
  try {
    const current = storage.getItem(comparisonStorageKey)
    const previous = current ?? storage.getItem('crossroads-room-comparison-v2')
    const saved = previous ?? storage.getItem('crossroads-room-comparison-v1')
    if (saved === null) return { comparison: defaultComparison, error: '' }
    let parsed: unknown = JSON.parse(saved)
    let notice = ''
    if (previous === null && parsed && typeof parsed === 'object') {
      const view = 'view' in parsed ? parsed.view : undefined
      const layout = 'layout' in parsed ? parsed.layout : undefined
      if (!['photo1', 'photo5', 'schematic', 'projected', 'model'].includes(String(view))
        || (layout !== undefined && layout !== 'current' && layout !== 'compact')) {
        throw new Error('Invalid legacy room comparison')
      }
      let placement = 'placement' in parsed ? parsed.placement : undefined
      notice = 'Using the committed lengthwise layout and photo-projected overview. Saved placement was preserved.'
      if (placement && typeof placement === 'object'
        && 'x' in placement && 'z' in placement && 'yaw' in placement
        && placement.x === 18 && placement.z === -29 && placement.yaw === 90) {
        placement = defaultComparison.placement
        notice = 'Using the default rear-wall facing and photo-projected overview. Confirm exit access on site.'
      }
      parsed = { ...parsed, placement, view: 'projected', layout: 'compact', opacity: 1 }
    }
    if (!isRoomComparison(parsed)) throw new Error('Invalid saved room comparison')
    // The old default was saved even when no facing was explicitly chosen.
    if (current === null && parsed.placement.x === 18 && parsed.placement.yaw === 180
      && (parsed.placement.z === -24 || parsed.placement.z === -20.5)) {
      return { comparison: { ...parsed, placement: defaultComparison.placement }, error: '' }
    }
    return { comparison: parsed, error: notice }
  } catch (error) {
    console.warn('Could not restore the room comparison.', error)
    return { comparison: defaultComparison, error: 'Could not restore the saved comparison. Started with the default placement.' }
  }
}

type Point3 = { x: number; y: number; z: number }
type Bounds3 = { min: Point3; max: Point3 }
// Largest vertical half-angle tangent needed to fit every box corner at this aspect.
const fitTangent = (position: Point3, target: Point3, boxes: Bounds3[], aspect: number, camera: string) => {
  const dx = target.x - position.x, dy = target.y - position.y, dz = target.z - position.z
  const length = Math.hypot(dx, dy, dz), horizontal = Math.hypot(dx, dz)
  if (horizontal < 0.01) throw new Error(`Move the orchestra away from the ${camera}.`)
  const forward = { x: dx / length, y: dy / length, z: dz / length }
  const right = { x: -dz / horizontal, z: dx / horizontal }
  const up = { x: -forward.y * dx / horizontal, y: horizontal / length, z: -forward.y * dz / horizontal }
  let tangent = 0
  for (const bounds of boxes) for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
    for (const z of [bounds.min.z, bounds.max.z]) {
      const vx = x - position.x, vy = y - position.y, vz = z - position.z
      const depth = vx * forward.x + vy * forward.y + vz * forward.z
      if (depth <= 0) throw new Error(`Orchestra extends behind the ${camera}. Move it away from the camera wall.`)
      tangent = Math.max(tangent, Math.abs(vx * right.x + vz * right.z) / (depth * aspect),
        Math.abs(vx * up.x + vy * up.y + vz * up.z) / depth)
    }
  }
  return tangent
}
const boundsCenter = (bounds: Bounds3) => ({
  x: (bounds.min.x + bounds.max.x) / 2,
  y: (bounds.min.y + bounds.max.y) / 2,
  z: (bounds.min.z + bounds.max.z) / 2,
})

export const roomOverview = (bounds: Bounds3, aspect: number, facing: RoomFacing = 'windows') => {
  if (!Number.isFinite(aspect) || aspect <= 0) throw new Error('Room overview requires a positive viewport aspect ratio.')
  const position = {
    x: communityRoom.width / 2, y: 15,
    z: facing === 'windows' ? -communityRoom.length + 2 : -2,
  }
  const target = boundsCenter(bounds)
  const tangent = fitTangent(position, target, [bounds], aspect, `${facing === 'windows' ? 'window' : 'rear-wall'} overview camera`)
  return { position, target, fov: 2 * Math.atan(tangent * 1.12) * 180 / Math.PI }
}

export const videoAspect = 16 / 9
// Vertical viewport FOV that shows a full-frame-equivalent 16:9 frame inside the viewport.
export const cameraViewportFov = (focalLength: number, viewportAspect: number) => {
  const frameHeightFraction = Math.min(1, viewportAspect / videoAspect)
  return 2 * Math.atan((36 / videoAspect / (2 * focalLength)) / frameHeightFraction) * 180 / Math.PI
}

type CameraFacing = ReturnType<typeof roomFacing>
export const cameraLabels = (facing: CameraFacing) => facing === 'rear'
  ? {
      main: 'Main cam (rear wall)', stage: 'Stage DJI',
      table: 'Rear phone (glass)', brass: 'Brass cam (tripod)',
    }
  : {
      main: 'Rear camera (by glass)', stage: 'Stage DJI',
      table: 'Rear-wall table phone', brass: 'Kitchen sill phone (brass)',
    }

// The main tripod follows the conductor's center line on the audience side.
export const mainCamera = { height: 7.5, glassSetback: 1.5, rearWallSetback: 2 }
export const mainCameraPosition = (lensX: number, facing: CameraFacing = 'windows') => ({
  x: lensX, y: mainCamera.height,
  z: facing === 'rear' ? -mainCamera.rearWallSetback : -communityRoom.length + mainCamera.glassSetback,
})
export const mainCameraFrame = (boxes: Bounds3[], lensX: number, facing: CameraFacing = 'windows') => {
  if (!boxes.length) throw new Error('The main camera has no orchestra to frame.')
  const position = mainCameraPosition(lensX, facing)
  const center = boundsCenter({
    min: { x: Math.min(...boxes.map((box) => box.min.x)), y: 0, z: Math.min(...boxes.map((box) => box.min.z)) },
    max: { x: Math.max(...boxes.map((box) => box.max.x)), y: 0, z: Math.max(...boxes.map((box) => box.max.z)) },
  })
  const target = { x: center.x, y: 3, z: center.z }
  const tangent = fitTangent(position, target, boxes, videoAspect, 'main camera')
  // Full-frame horizontal half-width is 18 mm; whole millimeters, rounded wider, with a small margin.
  const focalLength = Math.floor(18 / (tangent * videoAspect * 1.05))
  if (focalLength < 8) throw new Error('The orchestra is too close to the main camera to frame.')
  return { position, target, focalLength }
}

// Phone main cameras are about 24-26 mm full-frame equivalent; 26 mm matches the conductor phone.
export const phoneMainFocalLength = 26
export const tableCamera = {
  rearWall: { x: 23.5, z: -1.6 },
  // Keep the table farther from the estimated window-side exit fin than a literal 180-degree rotation.
  windowWall: { x: 15, z: -communityRoom.length + 1.6 },
  width: 3, depth: 2, tableHeight: 2.5, lensHeight: 4, focalLength: phoneMainFocalLength,
}
export const tableCameraPosition = (facing: CameraFacing = 'windows'): Point2 =>
  facing === 'rear' ? tableCamera.windowWall : tableCamera.rearWall
export const tableCameraFrame = (conductor: Point3, facing: CameraFacing = 'windows') => ({
  position: { ...tableCameraPosition(facing), y: tableCamera.lensHeight },
  target: { x: conductor.x, y: conductor.y + 4.2, z: conductor.z },
  focalLength: tableCamera.focalLength,
})

export const isBrassObject = (name: string) => /^(Horns|Tuba|Trumpets|Trombones)\b/.test(name)
export const brassCamera = {
  kitchenSill: { x: 0.6, z: -26.5 },
  // A freestanding tripod on the brass side, outside the modeled side-exit bands.
  exitSide: { x: 31.5, z: -29 },
  tripodRadius: 0.75, sillHeight: communityRoom.kitchen.height, lensHeight: 3.9, focalLength: phoneMainFocalLength,
}
export const brassCameraPosition = (facing: CameraFacing = 'windows'): Point2 =>
  facing === 'rear' ? brassCamera.exitSide : brassCamera.kitchenSill
// Pans to the middle of the brass's horizontal angular spread, since the nearer trumpets and
// trombones otherwise crowd one edge of the frame while the bounding-box center favors the horns.
export const brassCameraFrame = (brass: Bounds3[], facing: CameraFacing = 'windows') => {
  if (!brass.length) throw new Error('The brass phone has no brass to frame.')
  const position = { ...brassCameraPosition(facing), y: brassCamera.lensHeight }
  const center = boundsCenter({
    min: { x: Math.min(...brass.map((b) => b.min.x)), y: Math.min(...brass.map((b) => b.min.y)), z: Math.min(...brass.map((b) => b.min.z)) },
    max: { x: Math.max(...brass.map((b) => b.max.x)), y: Math.max(...brass.map((b) => b.max.y)), z: Math.max(...brass.map((b) => b.max.z)) },
  })
  const reference = Math.atan2(center.z - position.z, center.x - position.x)
  const offsets = brass.flatMap((b) => [b.min.x, b.max.x].flatMap((x) => [b.min.z, b.max.z].map((z) => {
    const offset = Math.atan2(z - position.z, x - position.x) - reference
    return Math.atan2(Math.sin(offset), Math.cos(offset))
  })))
  const azimuth = reference + (Math.min(...offsets) + Math.max(...offsets)) / 2
  const distance = Math.hypot(center.x - position.x, center.z - position.z)
  return {
    position,
    target: { x: position.x + Math.cos(azimuth) * distance, y: center.y, z: position.z + Math.sin(azimuth) * distance },
    focalLength: brassCamera.focalLength,
  }
}

export const placePoint = ({ x, z }: Point2, placement: Placement): Point2 => {
  const a = placement.yaw * Math.PI / 180
  return {
    x: placement.x + x * Math.cos(a) + z * Math.sin(a),
    z: placement.z - x * Math.sin(a) + z * Math.cos(a),
  }
}

export const pointBounds = (points: Point2[]) => ({
  minX: Math.min(...points.map((p) => p.x)),
  maxX: Math.max(...points.map((p) => p.x)),
  minZ: Math.min(...points.map((p) => p.z)),
  maxZ: Math.max(...points.map((p) => p.z)),
})

export const placementWarnings = (points: Point2[], placement: Placement) => {
  const b = pointBounds(points.map((point) => placePoint(point, placement)))
  const warnings: string[] = []
  const excess = Math.max(-b.minX, b.maxX - communityRoom.width, -b.minZ - communityRoom.length, b.maxZ)
  if (excess > 0.01) warnings.push(`Bounding footprint extends up to ${excess.toFixed(1)} ft beyond the nominal room boundary.`)
  // Deliberately conservative bounding-box checks, not a walkable-path or code assessment.
  if (b.maxX > communityRoom.width - 3 && b.minX < communityRoom.width
    && communityRoom.doors.some((door) => b.minZ < -door.start + 2 && b.maxZ > -door.end - 2)) {
    warnings.push('Bounding footprint intersects an exit study band. Check actual door assemblies, swings and approaches on site.')
  }
  if (b.minX < 3 && b.maxX > 0 && b.minZ < -communityRoom.kitchen.start
    && b.maxZ > -communityRoom.kitchen.end) {
    warnings.push('Bounding footprint is within 3 ft of the serving-face plane. Counter depth and returns are unknown.')
  }
  const alcove = communityRoom.rearAlcove
  if (b.minX < alcove.finEnd && b.maxZ > -Math.max(alcove.finDepth, alcove.doorWall + 3)) {
    warnings.push('Bounding footprint reaches the rear-corner fin or the 3-ft approach to the rear exit door (photo estimate, about 1 ft). Keep that exit clear.')
  }
  const w = communityRoom.windowAlcove
  const overlaps = (minX: number, maxX: number, minZ: number, maxZ: number) =>
    b.minX < maxX && b.maxX > minX && b.minZ < maxZ && b.maxZ > minZ
  if (overlaps(w.finStart, w.finEnd, -communityRoom.length, -communityRoom.length + w.finDepth)
    || overlaps(windowExitBand.x - windowExitBand.width / 2, windowExitBand.x + windowExitBand.width / 2,
      windowExitBand.z - windowExitBand.depth / 2, windowExitBand.z + windowExitBand.depth / 2)) {
    warnings.push('Bounding footprint reaches the estimated window-end fin or extended exit study band. Verify the door approach on site.')
  }
  return { bounds: b, warnings }
}

export type PanoramaPose = { yaw: number; pitch: number; roll: number }

// Input UV is top-origin equirectangular image space. Apply R_y R_x R_z,
// then reflect Z into Three.js coordinates. Never copy optical Euler angles to a camera.
export const panoramaDirection = (u: number, v: number, pose: PanoramaPose) => {
  const a = 2 * Math.PI * (u - 0.5)
  const e = Math.PI * (0.5 - v)
  return opticalToRoom(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a), pose)
}

const opticalToRoom = (x: number, y: number, z: number, pose: PanoramaPose) => {
  const yaw = pose.yaw * Math.PI / 180
  const pitch = pose.pitch * Math.PI / 180
  const roll = pose.roll * Math.PI / 180
  const xr = x * Math.cos(roll) - y * Math.sin(roll)
  const yr = x * Math.sin(roll) + y * Math.cos(roll)
  const yp = yr * Math.cos(pitch) - z * Math.sin(pitch)
  const zp = yr * Math.sin(pitch) + z * Math.cos(pitch)
  return {
    x: xr * Math.cos(yaw) + zp * Math.sin(yaw),
    y: yp,
    z: xr * Math.sin(yaw) - zp * Math.cos(yaw),
  }
}

// Row-major 3x3 room-to-optical rotation (the transpose of optical-to-room,
// including the Z reflection). The projected-room shader uses the same matrix.
export const roomToOpticalMatrix = (pose: PanoramaPose) => {
  const columns = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => opticalToRoom(x, y, z, pose))
  return columns.flatMap((c) => [c.x, c.y, c.z])
}

// Inverse of panoramaDirection: a room-space ray from the tripod to top-origin image UV.
export const panoramaUV = (direction: { x: number; y: number; z: number }, pose: PanoramaPose) => {
  const m = roomToOpticalMatrix(pose)
  const length = Math.hypot(direction.x, direction.y, direction.z)
  const [x, y, z] = [0, 3, 6].map((row) =>
    (m[row] * direction.x + m[row + 1] * direction.y + m[row + 2] * direction.z) / length)
  const a = Math.atan2(x, z)
  const e = Math.asin(Math.max(-1, Math.min(1, y)))
  return { u: a / (2 * Math.PI) + 0.5, v: 0.5 - e / Math.PI }
}

// Butterfly ceiling estimated from the center photo: where the wood ceiling meets
// both long walls, fitted as two planes meeting in a valley at the divider track.
// Roughly +/-1.5 ft; the two halves disagree on the valley depth by about 2 ft.
export const roomCeiling = { valleyFromRear: 31.5, valleyHeight: 14.5, rearHeight: 23.5, windowHeight: 20.4 }
export const ceilingHeightAt = (z: number) => {
  const { valleyFromRear: v, valleyHeight, rearHeight, windowHeight } = roomCeiling
  const fromRear = Math.min(Math.max(-z, 0), communityRoom.length)
  return fromRear <= v
    ? rearHeight + (valleyHeight - rearHeight) * fromRear / v
    : valleyHeight + (windowHeight - valleyHeight) * (fromRear - v) / (communityRoom.length - v)
}
