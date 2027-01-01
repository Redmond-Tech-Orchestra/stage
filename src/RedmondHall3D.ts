import * as THREE from 'three'
import { createPanoramaMaterial } from './PanoramaProjection'
import { redmondCycArc, redmondDeckHeight, redmondHall as hall, redmondLiftFront, redmondPanorama, redmondStageOutline } from './RedmondHall'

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

// Low-poly proxy of the hall for the projected 360 photo: stage floor and raised lift, the lift
// front, house floor, walls and ceiling, proscenium walls and header, stage-house walls, cyclorama
// and fly ceiling. Each face points toward the room, so an orbiting camera sees a cutaway.
export const createRedmondHallProxy = (zOffset: number) => {
  const { material, uniforms } = createPanoramaMaterial({ ...redmondPanorama, z: redmondPanorama.z + zOffset })
  const positions: number[] = []
  const triangle = (a: Vec, b: Vec, c: Vec, toward: Vec) => {
    const ab = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const ac = new THREE.Vector3(...c).sub(new THREE.Vector3(...a))
    const centroid = new THREE.Vector3(...a).add(new THREE.Vector3(...b)).add(new THREE.Vector3(...c)).divideScalar(3)
    const facing = ab.cross(ac).dot(new THREE.Vector3(...toward).sub(centroid)) >= 0
    positions.push(...a, ...(facing ? b : c), ...(facing ? c : b))
  }
  const deck = redmondDeckHeight
  const house = deck - hall.houseFloorDrop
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
  const houseSide = (side: 1 | -1): Point[] => [
    { x: side * hall.seamHalfWidth, z: hall.seamZ },
    { x: side * wide, z: hall.sideStripFrontZ },
  ]
  const downstageEdge = [...houseSide(-1).reverse(), ...redmondLiftFront, ...houseSide(1)]

  level(redmondStageOutline, deck, true)
  band(downstageEdge, house, deck, [0, deck, 0])
  level([...downstageEdge, { x: wide, z: hall.houseRearZ }, { x: -wide, z: hall.houseRearZ }], house, true)
  const houseCenter: Vec = [0, deck + 10, (front + hall.houseRearZ) / 2]
  for (const side of [-1, 1] as const) {
    band([{ x: side * wide, z: front }, { x: side * wide, z: hall.houseRearZ }], house, deck + hall.houseCeiling, houseCenter)
    // Proscenium wall: house face, the opening's side face and the onstage face.
    band([{ x: side * opening, z: front }, { x: side * wide, z: front }], deck, deck + hall.houseCeiling, houseCenter)
    band([{ x: side * opening, z: hall.prosceniumZ }, { x: side * opening, z: front }], deck, deck + hall.prosceniumHeight,
      [0, deck + 5, front - 1])
    band([{ x: side * opening, z: hall.prosceniumZ }, { x: side * wide, z: hall.prosceniumZ }],
      deck, deck + hall.flyCeiling, [0, deck + 5, -60])
    // Stage-house side wall past the wings, then across behind the wing to the cyclorama.
    band([{ x: side * wide, z: hall.prosceniumZ }, { x: side * wide, z: hall.cycEdge.z }, { x: side * hall.cycEdge.x, z: hall.cycEdge.z }],
      deck, deck + hall.flyCeiling, [0, deck + 5, -60])
  }
  band([{ x: -wide, z: hall.houseRearZ }, { x: wide, z: hall.houseRearZ }], house, deck + hall.houseCeiling, houseCenter)
  level([{ x: -wide, z: front }, { x: wide, z: front }, { x: wide, z: hall.houseRearZ }, { x: -wide, z: hall.houseRearZ }],
    deck + hall.houseCeiling, false)
  // Header above the opening, facing the house and the stage.
  const header = [{ x: -opening, z: front }, { x: opening, z: front }]
  band(header, deck + hall.prosceniumHeight, deck + hall.houseCeiling, houseCenter)
  band([{ x: -opening, z: hall.prosceniumZ }, { x: opening, z: hall.prosceniumZ }],
    deck + hall.prosceniumHeight, deck + hall.flyCeiling, [0, deck + 5, -60])
  level([{ x: -opening, z: hall.prosceniumZ }, { x: opening, z: hall.prosceniumZ }, { x: opening, z: front }, { x: -opening, z: front }],
    deck + hall.prosceniumHeight, false)
  band(redmondCycArc, deck, deck + hall.flyCeiling, [0, deck + 5, -60])
  level([{ x: -wide, z: hall.prosceniumZ }, { x: wide, z: hall.prosceniumZ }, { x: wide, z: hall.cycEdge.z },
    ...redmondCycArc, { x: -wide, z: hall.cycEdge.z }],
    deck + hall.flyCeiling, false)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  const group = new THREE.Group()
  group.name = 'Redmond hall photo projection'
  group.position.z = zOffset
  group.add(new THREE.Mesh(geometry, material))
  return { group, uniforms }
}
