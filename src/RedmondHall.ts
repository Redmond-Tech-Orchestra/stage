// Redmond High School Performing Arts Center stage, fitted from the Facilitron listing's 360 photo.
// Venue coordinates: stage left is +x, upstage is -z. The pit-lift seam (lift raised to
// stage level) lands on z = -37, the front line the string arcs open from.
type Point = { x: number; z: number }

export const redmondDeckHeight = 0.25
// The photo fixes every distance as a multiple of the lens height. The stage-right wing door
// behind the lectern gives 3.96 ft for a 7 ft opening, and its 3 ft width agrees once its wall's
// angle is allowed for. The lectern gives 4.27 ft if it is 46 in tall. Weighting the door more,
// the lens is 4.05 ft up, putting the floor pocket beside the tripod at a plausible 17 by 8 in lid.
// Expect roughly 5% scale error.
export const redmondLensHeight = 4.05
const scale = (lensHeights: number) => lensHeights * redmondLensHeight
const seamZ = -37
// Camera-forward distances fitted from the panorama, in lens heights upstage of the tripod.
const fitted = {
  seam: -3.199, proscenium: -1.539, liftFront: -5.19, liftSide: -4.948, sideStrip: -3.56,
  cycEdge: 6.571, cycCenter: 7.115,
}
const tripodZ = seamZ + scale(fitted.seam)
const atForward = (lensHeights: number) => tripodZ - scale(lensHeights)

export const redmondHall = {
  seamZ,
  seamHalfWidth: scale(5.276),
  // Onstage (upstage) face of the proscenium walls, and their downstage face in front.
  prosceniumZ: atForward(fitted.proscenium),
  prosceniumDepth: scale(0.562),
  prosceniumHalfWidth: scale(5.461),
  prosceniumHeight: 24,
  // Raised pit lift: a shallow arc across the center, then angled corners back to the seam.
  liftFrontZ: atForward(fitted.liftFront),
  liftArcPoint: { x: scale(2.862), z: atForward(fitted.liftSide) },
  liftCornerX: scale(3.981),
  // Stage-level strips run from the seam ends to the house side walls.
  houseHalfWidth: scale(7.33),
  sideStripFrontZ: atForward(fitted.sideStrip),
  cycEdge: { x: scale(5.564), z: atForward(fitted.cycEdge) },
  cycCenterZ: atForward(fitted.cycCenter),
  // Rough heights above the stage deck; the house floor is a guess.
  houseCeiling: 28,
  flyCeiling: 45,
  houseFloorDrop: 3,
  houseRearZ: 20,
}

// The fitted 360 camera, yawed a degree toward stage right.
export const redmondPanorama = {
  file: 'redmond-pac-360.jpg',
  x: scale(-0.073),
  y: redmondDeckHeight + redmondLensHeight,
  z: tripodZ,
  yaw: -0.96,
  pitch: 0.02,
  roll: -0.09,
}

// Circle through a sagitta: chord half-width, apex z and the z at the chord's ends.
const arcPoints = (halfWidth: number, apexZ: number, endZ: number, from: number, to: number, steps: number) => {
  const sagitta = Math.abs(apexZ - endZ)
  const radius = (halfWidth ** 2 + sagitta ** 2) / (2 * sagitta)
  const direction = Math.sign(apexZ - endZ)
  return Array.from({ length: steps + 1 }, (_, index) => {
    const x = from + (to - from) * index / steps
    return { x, z: apexZ - direction * (radius - Math.sqrt(radius ** 2 - x ** 2)) }
  })
}

const h = redmondHall
const liftArc = (from: number, to: number) => {
  const sagitta = h.liftFrontZ - h.liftArcPoint.z
  const radius = (h.liftArcPoint.x ** 2 + sagitta ** 2) / (2 * sagitta)
  const endZ = h.liftFrontZ - (radius - Math.sqrt(radius ** 2 - h.liftCornerX ** 2))
  return arcPoints(h.liftCornerX, h.liftFrontZ, endZ, from, to, 16)
}
const prosceniumFront = h.prosceniumZ + h.prosceniumDepth
const stageLeftSide: Point[] = [
  { x: h.seamHalfWidth, z: h.seamZ },
  { x: h.houseHalfWidth, z: h.sideStripFrontZ },
  { x: h.houseHalfWidth, z: prosceniumFront },
  { x: h.prosceniumHalfWidth, z: prosceniumFront },
  { x: h.prosceniumHalfWidth, z: h.prosceniumZ },
  // Wings: offstage floor behind the proscenium walls, roughly as wide as the house.
  { x: h.houseHalfWidth, z: h.prosceniumZ },
  { x: h.houseHalfWidth, z: h.cycEdge.z },
  h.cycEdge,
]
const mirror = (points: Point[]) => points.map(({ x, z }) => ({ x: -x, z })).reverse()

// The stage-level floor: lift, side strips, proscenium notches and the stage house to the cyclorama.
export const redmondStageOutline: Point[] = [
  ...liftArc(0, h.liftCornerX),
  ...stageLeftSide,
  ...arcPoints(h.cycEdge.x, h.cycCenterZ, h.cycEdge.z, h.cycEdge.x, -h.cycEdge.x, 24).slice(1, -1),
  ...mirror(stageLeftSide),
  ...liftArc(-h.liftCornerX, 0).slice(0, -1),
]

export const redmondCycArc = arcPoints(h.cycEdge.x, h.cycCenterZ, h.cycEdge.z, h.cycEdge.x, -h.cycEdge.x, 24)
export const redmondLiftFront = liftArc(-h.liftCornerX, h.liftCornerX)

// The downstage edge of the stage-level floor at a given x: the lift arc, its angled corner,
// then the side strip out to the house wall.
export const redmondApronEdgeZ = (x: number) => {
  const edge = [...liftArc(0, h.liftCornerX), stageLeftSide[0], stageLeftSide[1]]
  const across = Math.min(Math.abs(x), h.houseHalfWidth)
  const index = Math.max(1, edge.findIndex((point) => point.x >= across))
  const [a, b] = [edge[index - 1], edge[index]]
  return a.z + (b.z - a.z) * (across - a.x) / (b.x - a.x)
}

export const pointInOutline = ({ x, z }: Point, outline: Point[] = redmondStageOutline) => {
  let inside = false
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length]
    if ((a.z > z) !== (b.z > z) && x < a.x + (z - a.z) * (b.x - a.x) / (b.z - a.z)) inside = !inside
  })
  return inside
}
