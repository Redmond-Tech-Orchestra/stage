import * as THREE from 'three'
import { createPanoramaMaterial } from './PanoramaProjection'
import { redmondAudiencePhoto, redmondCenterPhoto, redmondCycArc, redmondDeckHeight, redmondHall as hall, redmondHouse, redmondHouseHalfWidth, redmondLiftFront, redmondPanorama, redmondStageOutline } from './RedmondHall'

type Point = { x: number; z: number }
type Vec = [number, number, number]

// Schematic walls that limit what the audience sees: the proscenium walls and header, and the
// cyclorama. The wings behind the proscenium walls are open floor.
// They are plain meshes, so the stage plan does not list them as equipment.
export const createRedmondHallShell = () => {
  const deck = redmondDeckHeight
  const front = hall.prosceniumZ + hall.prosceniumDepth
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4f4c, roughness: 0.9 })
  const headerMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a4f4c, roughness: 0.9, transparent: true, opacity: 0.35, depthWrite: false,
  })
  const cycMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9c8dc, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide,
  })
  const box = (name: string, minX: number, maxX: number, minY: number, maxY: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, maxY - minY, hall.prosceniumDepth), material)
    mesh.name = name
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (hall.prosceniumZ + front) / 2)
    mesh.castShadow = material === wallMaterial
    mesh.receiveShadow = true
    mesh.userData.redmondShell = true
    return mesh
  }
  // A vertical sheet along a polyline.
  const sheet = (name: string, points: Point[], height: number, material: THREE.Material) => {
    const positions: number[] = []
    points.slice(1).forEach((q, index) => {
      const p = points[index]
      positions.push(p.x, deck, p.z, q.x, deck, q.z, q.x, deck + height, q.z,
        p.x, deck, p.z, q.x, deck + height, q.z, p.x, deck + height, p.z)
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.userData.redmondShell = true
    return mesh
  }
  const scenery = 20
  return [
    box('Stage-right proscenium wall', -hall.houseHalfWidth, -hall.prosceniumHalfWidth, 0, deck + hall.houseCeiling, wallMaterial),
    box('Stage-left proscenium wall', hall.prosceniumHalfWidth, hall.houseHalfWidth, 0, deck + hall.houseCeiling, wallMaterial),
    box('Proscenium header (estimated 24 ft opening)', -hall.prosceniumHalfWidth, hall.prosceniumHalfWidth,
      deck + hall.prosceniumHeight, deck + hall.houseCeiling, headerMaterial),
    sheet('Cyclorama', redmondCycArc, scenery, cycMaterial),
  ]
}

// Low-poly proxy of the hall for the projected photos. The stage floor and raised lift, proscenium,
// stage house, cyclorama and fly ceiling take the 360. The house (lift front, floor, raked seating,
// back wall, splayed side walls, side galleries and ceiling) takes the audience photo where it sees
// it, then the center house photo on faces turned toward the house that neither the audience photo
// nor the 360 can see, such as the proscenium's and header's house faces and the lift front. Each face points toward the room, so an orbiting camera sees a cutaway.
export const createRedmondHallProxy = (zOffset: number) => {
  const pano = { ...redmondPanorama, z: redmondPanorama.z + zOffset }
  const stage = createPanoramaMaterial(pano)
  const audience = createPanoramaMaterial(pano, { ...redmondAudiencePhoto, z: redmondAudiencePhoto.z + zOffset },
    { ...redmondCenterPhoto, z: redmondCenterPhoto.z + zOffset })
  // Both materials share one panorama texture.
  audience.uniforms.map = stage.uniforms.map
  audience.uniforms.hasMap = stage.uniforms.hasMap
  const stagePositions: number[] = []
  const housePositions: number[] = []
  let positions = stagePositions
  const triangle = (a: Vec, b: Vec, c: Vec, toward: Vec) => {
    const ab = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const ac = new THREE.Vector3(...c).sub(new THREE.Vector3(...a))
    const centroid = new THREE.Vector3(...a).add(new THREE.Vector3(...b)).add(new THREE.Vector3(...c)).divideScalar(3)
    const facing = ab.cross(ac).dot(new THREE.Vector3(...toward).sub(centroid)) >= 0
    positions.push(...a, ...(facing ? b : c), ...(facing ? c : b))
  }
  const deck = redmondDeckHeight
  const house = deck - hall.houseFloorDrop
  const ceiling = deck + hall.houseCeiling
  // A vertical band along a polyline, facing the given interior point.
  const band = (points: Point[], bottom: number, top: number, toward: Vec) => points.slice(1).forEach((q, index) => {
    const p = points[index]
    triangle([p.x, bottom, p.z], [q.x, bottom, q.z], [q.x, top, q.z], toward)
    triangle([p.x, bottom, p.z], [q.x, top, q.z], [p.x, top, p.z], toward)
  })
  // A horizontal polygon facing up or down.
  const level = (outline: Point[], y: number, up: boolean) => {
    THREE.ShapeUtils.triangulateShape(outline.map(({ x, z }) => new THREE.Vector2(x, z)), []).forEach(([i, j, k]) => {
      const [a, b, c] = [outline[i], outline[j], outline[k]]
      triangle([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [a.x, y + (up ? 1 : -1), a.z])
    })
  }
  const front = hall.prosceniumZ + hall.prosceniumDepth
  const wide = hall.houseHalfWidth
  const opening = hall.prosceniumHalfWidth
  const rear = hall.houseRearZ
  const halfWidth = redmondHouseHalfWidth
  const houseSide = (side: 1 | -1): Point[] => [
    { x: side * hall.seamHalfWidth, z: hall.seamZ },
    { x: side * wide, z: hall.sideStripFrontZ },
  ]
  const downstageEdge = [...houseSide(-1).reverse(), ...redmondLiftFront, ...houseSide(1)]

  level(redmondStageOutline, deck, true)
  for (const side of [-1, 1] as const) {
    // Proscenium wall: the opening's side face and the onstage face.
    band([{ x: side * opening, z: hall.prosceniumZ }, { x: side * opening, z: front }], deck, deck + hall.prosceniumHeight,
      [0, deck + 5, front - 1])
    band([{ x: side * opening, z: hall.prosceniumZ }, { x: side * wide, z: hall.prosceniumZ }],
      deck, deck + hall.flyCeiling, [0, deck + 5, -60])
    // Stage-house side wall past the wings, then across behind the wing to the cyclorama.
    band([{ x: side * wide, z: hall.prosceniumZ }, { x: side * wide, z: hall.cycEdge.z }, { x: side * hall.cycEdge.x, z: hall.cycEdge.z }],
      deck, deck + hall.flyCeiling, [0, deck + 5, -60])
  }
  band([{ x: -opening, z: hall.prosceniumZ }, { x: opening, z: hall.prosceniumZ }],
    deck + hall.prosceniumHeight, deck + hall.flyCeiling, [0, deck + 5, -60])
  level([{ x: -opening, z: hall.prosceniumZ }, { x: opening, z: hall.prosceniumZ }, { x: opening, z: front }, { x: -opening, z: front }],
    deck + hall.prosceniumHeight, false)
  band(redmondCycArc, deck, deck + hall.flyCeiling, [0, deck + 5, -60])
  level([{ x: -wide, z: hall.prosceniumZ }, { x: wide, z: hall.prosceniumZ }, { x: wide, z: hall.cycEdge.z },
    ...redmondCycArc, { x: -wide, z: hall.cycEdge.z }],
    deck + hall.flyCeiling, false)

  positions = housePositions
  const houseCenter: Vec = [0, deck + 10, (front + rear) / 2]
  const overStage: Vec = [0, deck + 30, -45]
  const profile = redmondHouse.seatingProfile
  band(downstageEdge, house, deck, [0, deck, 0])
  level([...downstageEdge, { x: halfWidth(profile[0].z), z: profile[0].z }, { x: -halfWidth(profile[0].z), z: profile[0].z }], house, true)
  // Seat-top envelope: each step spans the splayed walls and faces up toward the stage.
  profile.slice(1).forEach((q, index) => {
    const p = profile[index]
    const [pw, qw] = [halfWidth(p.z), halfWidth(q.z)]
    triangle([-pw, deck + p.height, p.z], [pw, deck + p.height, p.z], [qw, deck + q.height, q.z], overStage)
    triangle([-pw, deck + p.height, p.z], [qw, deck + q.height, q.z], [-qw, deck + q.height, q.z], overStage)
  })
  const rearWidth = halfWidth(rear)
  band([{ x: -rearWidth, z: rear }, { x: rearWidth, z: rear }], deck + profile[profile.length - 1].height, ceiling, houseCenter)
  const wall = (side: 1 | -1, to: number): Point[] => [
    { x: side * wide, z: front }, { x: side * wide, z: hall.sideStripFrontZ }, { x: side * halfWidth(to), z: to },
  ]
  const { depth, underside, railTop, endZ } = redmondHouse.gallery
  for (const side of [-1, 1] as const) {
    band(wall(side, rear), house, ceiling, houseCenter)
    // Proscenium wall's house face.
    band([{ x: side * opening, z: front }, { x: side * wide, z: front }], deck, ceiling, houseCenter)
    // Side gallery: its front face and underside, and the end facing the back of the house.
    const gallery = wall(side, endZ)
    const galleryFront = gallery.map(({ x, z }) => ({ x: x - side * depth, z }))
    band(galleryFront, deck + underside, deck + railTop, houseCenter)
    level([...gallery, ...galleryFront.toReversed()], deck + underside, false)
    band([galleryFront[galleryFront.length - 1], gallery[gallery.length - 1]], deck + underside, deck + railTop,
      [0, deck + 10, rear])
  }
  level([...wall(-1, rear), ...wall(1, rear).toReversed()], ceiling, false)
  band([{ x: -opening, z: front }, { x: opening, z: front }], deck + hall.prosceniumHeight, ceiling, houseCenter)

  const group = new THREE.Group()
  group.name = 'Redmond hall photo projection'
  group.position.z = zOffset
  for (const [list, { material }, name] of [
    [stagePositions, stage, 'Stage from the 360 photo'],
    [housePositions, audience, 'House from the audience, center house and 360 photos'],
  ] as const) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    group.add(mesh)
  }
  return { group, uniforms: stage.uniforms, photoUniforms: audience.uniforms }
}
