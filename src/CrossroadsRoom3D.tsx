import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { aimCamera, computeFlightMovement, flightNavigationKeys, lookDragThreshold } from './FlightNavigation'
import { createRoomOrchestra, disposeObject, roomOrchestraBounds } from './Venue3D'
import {
  brassCamera, brassCameraFrame, cameraLabels, cameraViewportFov, ceilingHeightAt, communityRoom,
  isBrassObject, mainCamera, mainCameraFrame, panoramas, tableCamera, tableCameraFrame,
  roomCeiling, roomExitBands, roomFacing, roomOutline, roomOverview, roomToOpticalMatrix, videoAspect,
  type Point2, type RoomComparison, type RoomView,
} from './CrossroadsRoom'

const roomLines = (points: THREE.Vector3[], color: number) => new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints(points),
  new THREE.LineBasicMaterial({ color }),
)

const addRoomMarkers = (scene: THREE.Scene) => {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(communityRoom.width, communityRoom.length),
    new THREE.MeshStandardMaterial({ color: 0xcbb08b, roughness: 0.9, side: THREE.DoubleSide }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(18, -0.02, -29)
  scene.add(floor)
  const grid = new THREE.GridHelper(58, 29, 0x8b7861, 0xb6a086)
  grid.position.set(18, -0.01, -29)
  // Clip the square grid to the nominal rectangular room.
  grid.material.clippingPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), 36),
  ]
  scene.add(grid)
  scene.add(roomLines(roomOutline.flatMap(({ x, z }, i) => [
    new THREE.Vector3(x, 0.03, z),
    new THREE.Vector3(roomOutline[(i + 1) % roomOutline.length].x, 0.03, roomOutline[(i + 1) % roomOutline.length].z),
  ]), 0x604e35))
  const label = (text: string, x: number, z: number, color: string) => {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 80
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Room labels require a 2D canvas context.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = color
    context.font = 'bold 34px sans-serif'
    context.textAlign = 'center'
    context.fillText(text, 384, 52)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }))
    sprite.position.set(x, 5, z)
    sprite.scale.set(19, 2, 1)
    scene.add(sprite)
  }
  const face = (x1: number, z1: number, x2: number, z2: number, height: number, color: number) => {
    scene.add(roomLines([
      new THREE.Vector3(x1, 0, z1), new THREE.Vector3(x1, height, z1),
      new THREE.Vector3(x1, height, z1), new THREE.Vector3(x2, height, z2),
      new THREE.Vector3(x2, height, z2), new THREE.Vector3(x2, 0, z2),
    ], color))
  }
  face(communityRoom.window.start, -58, 36, -58, 6.74, 0x277ca8)
  label('Park windows', 23, -58, '#22678b')
  face(0, -communityRoom.kitchen.start, 0, -communityRoom.kitchen.end, communityRoom.kitchen.height, 0x936a23)
  label('Serving face: depth unknown', 0, -32, '#795412')
  face(36, -communityRoom.divider.start, 36, -communityRoom.divider.end, 3, 0x88599e)
  label('Divider: depth unknown', 39, -32.5, '#68417b')
  label('Rear wall', 18, 0, '#4d5b54')
  const alcove = communityRoom.rearAlcove
  face(alcove.finEnd, 0, alcove.finEnd, -alcove.finDepth, 9, 0x9b4a3c)
  face(0, -alcove.doorWall, alcove.doorWidth, -alcove.doorWall, 7.3, 0xb25b20)
  label('Rear exit alcove: photo estimate', 3, -alcove.finDepth - 2, '#8b4416')
  const windowAlcove = communityRoom.windowAlcove
  const glassZ = -communityRoom.length
  face(windowAlcove.finEnd, glassZ, windowAlcove.finEnd, glassZ + windowAlcove.finDepth, 9, 0x9b4a3c)
  face(windowAlcove.doorStart, glassZ + windowAlcove.doorWall,
    windowAlcove.doorEnd, glassZ + windowAlcove.doorWall, 7.3, 0xb25b20)
  label('Window exit: photo estimate', windowAlcove.finStart / 2, glassZ + windowAlcove.finDepth + 2, '#8b4416')
  addExitBands(scene)
  communityRoom.doors.forEach((door, index) => {
    face(36, -door.start, 36, -door.end, door.height, 0xb25b20)
    label(`Exit ${index + 1}: verify approach`, 42, -(door.start + door.end) / 2, '#8b4416')
  })
}

const addExitBands = (scene: THREE.Scene) => {
  const band = (width: number, depth: number, x: number, z: number) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({ color: 0xe9a551, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    )
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.04, z)
    scene.add(mesh)
  }
  roomExitBands.forEach(({ width, depth, x, z }) => band(width, depth, x, z))
}

const projectionVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

// Projects the equirectangular photo from the fitted tripod onto proxy surfaces.
// Mirrors panoramaUV() in CrossroadsRoom.ts; the image is loaded with flipY, so t = 1 - v.
const projectionFragment = /* glsl */ `
#define PI 3.141592653589793
uniform sampler2D map;
uniform float hasMap;
uniform vec3 tripod;
uniform mat3 roomToOptical;
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld - tripod);
  vec3 optical = roomToOptical * dir;
  float u = atan(optical.x, optical.z) / (2.0 * PI) + 0.5;
  float v = 0.5 - asin(clamp(optical.y, -1.0, 1.0)) / PI;
  vec2 uv = vec2(u, 1.0 - v);
  // Use seam-free derivatives so mip selection does not draw a line at u = 0 / 1.
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  float shifted = fract(u + 0.5);
  float sdx = dFdx(shifted);
  float sdy = dFdy(shifted);
  if (abs(sdx) + abs(sdy) < abs(dx.x) + abs(dy.x)) { dx.x = sdx; dy.x = sdy; }
  vec4 color = hasMap > 0.5 ? textureGrad(map, uv, dx, dy) : vec4(0.55, 0.55, 0.55, 1.0);
  gl_FragColor = vec4(color.rgb, 1.0);
  #include <colorspace_fragment>
}`

// Splits the floor outline at the ceiling valley so each half lifts onto one roof plane.
const clipOutline = (keepRear: boolean) => {
  const valley = -roomCeiling.valleyFromRear
  const inside = (p: Point2) => keepRear ? p.z >= valley : p.z <= valley
  const result: Point2[] = []
  roomOutline.forEach((a, i) => {
    const b = roomOutline[(i + 1) % roomOutline.length]
    if (inside(a)) result.push(a)
    if (inside(a) !== inside(b)) {
      const t = (valley - a.z) / (b.z - a.z)
      result.push({ x: a.x + t * (b.x - a.x), z: valley })
    }
  })
  return result
}

const triangles = (positions: number[]) => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

// Low-poly proxy: the measured outline with inward-facing walls rising to the
// estimated butterfly ceiling, so walls nearest an outside camera are culled
// and the room reads as a cutaway.
const createProjectedRoom = (pose: typeof panoramas.photo1) => {
  const shared = {
    map: { value: null as THREE.Texture | null },
    hasMap: { value: 0 },
    tripod: { value: new THREE.Vector3(pose.x, pose.y, pose.z) },
    roomToOptical: { value: new THREE.Matrix3().set(...roomToOpticalMatrix(pose) as [
      number, number, number, number, number, number, number, number, number]) },
  }
  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: projectionVertex,
    fragmentShader: projectionFragment,
    toneMapped: false,
  })
  const group = new THREE.Group()
  const valley = -roomCeiling.valleyFromRear
  const walls: number[] = []
  roomOutline.forEach((a, i) => {
    const b = roomOutline[(i + 1) % roomOutline.length]
    const points = [a]
    if ((a.z - valley) * (b.z - valley) < 0) {
      const t = (valley - a.z) / (b.z - a.z)
      points.push({ x: a.x + t * (b.x - a.x), z: valley })
    }
    points.push(b)
    // Counter-clockwise from inside: the interior is on the left of each outline edge.
    for (let j = 0; j < points.length - 1; j++) {
      const p = points[j], q = points[j + 1]
      const hp = ceilingHeightAt(p.z), hq = ceilingHeightAt(q.z)
      walls.push(p.x, 0, p.z, q.x, 0, q.z, q.x, hq, q.z, p.x, 0, p.z, q.x, hq, q.z, p.x, hp, p.z)
    }
  })
  group.add(new THREE.Mesh(triangles(walls), material))
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(
    new THREE.Shape(roomOutline.map(({ x, z }) => new THREE.Vector2(x, -z)))), material)
  floor.rotation.x = -Math.PI / 2
  group.add(floor)
  const ceiling: number[] = []
  for (const half of [clipOutline(true), clipOutline(false)]) {
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(half.map(({ x, z }) => new THREE.Vector2(x, z)), [])) {
      const [p, q, r] = [half[i], half[j], half[k]]
      // Face down into the room: flip triangles whose normal would point up.
      const up = (q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z) > 0
      for (const point of up ? [p, r, q] : [p, q, r]) ceiling.push(point.x, ceilingHeightAt(point.z), point.z)
    }
  }
  group.add(new THREE.Mesh(triangles(ceiling), material))
  return { group, uniforms: shared }
}

type CameraChoice = 'free' | 'rear' | 'stage' | 'table' | 'kitchen'
type CameraLens = { choice: Exclude<CameraChoice, 'free'>; focalLength: number; horizontalFov: number | null }
type ViewController = { update: (value: RoomComparison) => void; select: (choice: CameraChoice) => void }
const stageCameraName = 'Stage camera facing center winds'

// Same tripod and body as the Meydenbauer rear tech camera, without the tech platform.
const createMainCameraRig = () => {
  const rig = new THREE.Group()
  rig.name = 'Rear tech camera'
  const material = new THREE.MeshStandardMaterial({ color: 0x58645d, roughness: 0.8 })
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 1.2), material)
  body.position.set(0, mainCamera.height, -0.6)
  rig.add(body)
  const top = new THREE.Vector3(0, mainCamera.height - 0.3, -0.6)
  ;[0, 2 * Math.PI / 3, 4 * Math.PI / 3].forEach((angle) => {
    const foot = new THREE.Vector3(Math.cos(angle) * 1.4, 0, -0.6 + Math.sin(angle) * 1.4)
    const direction = top.clone().sub(foot)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, direction.length(), 8), material)
    leg.position.copy(top).add(foot).multiplyScalar(0.5)
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    rig.add(leg)
  })
  return rig
}

const createTableCameraRig = () => {
  const { width, depth, tableHeight, lensHeight } = tableCamera
  const rig = new THREE.Group()
  rig.name = 'Rear phone table'
  const tabletop = new THREE.MeshStandardMaterial({ color: 0x987954, roughness: 0.8 })
  const hardware = new THREE.MeshStandardMaterial({ color: 0x29302f, metalness: 0.4, roughness: 0.5 })
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, depth), tabletop)
  top.position.y = tableHeight - 0.05
  rig.add(top)
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, tableHeight - 0.1, 0.1), hardware)
    leg.position.set(side * (width / 2 - 0.15), (tableHeight - 0.1) / 2, end * (depth / 2 - 0.15))
    rig.add(leg)
  }
  const tripodTop = new THREE.Vector3(0, lensHeight - 0.15, 0)
  for (const angle of [0, 2 * Math.PI / 3, 4 * Math.PI / 3]) {
    const foot = new THREE.Vector3(Math.cos(angle) * 0.38, tableHeight, Math.sin(angle) * 0.38)
    const direction = tripodTop.clone().sub(foot)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, direction.length(), 8), hardware)
    leg.position.copy(tripodTop).add(foot).multiplyScalar(0.5)
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    rig.add(leg)
  }
  const camera = new THREE.Group()
  camera.name = 'Rear table phone'
  camera.position.y = lensHeight
  camera.add(...createLandscapePhone(hardware))
  rig.add(camera)
  return { rig, camera }
}

// Landscape phone in a small clamp; the main camera faces the group's -Z.
const createLandscapePhone = (hardware: THREE.Material) => {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.035), hardware)
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x3e5962, metalness: 0.5, roughness: 0.25 }),
  )
  lens.rotation.x = Math.PI / 2
  lens.position.set(-0.17, 0.05, -0.0275)
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.06), hardware)
  clamp.position.z = 0.04
  return [body, lens, clamp]
}

const createBrassCameraRig = () => {
  const rig = new THREE.Group()
  rig.name = 'Brass phone mount'
  const hardware = new THREE.MeshStandardMaterial({ color: 0x29302f, metalness: 0.4, roughness: 0.5 })
  const sillMount = new THREE.Group()
  const sillPad = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.42), new THREE.MeshStandardMaterial({
    color: 0x987954, roughness: 0.8,
  }))
  sillPad.position.set(-0.2, brassCamera.sillHeight, 0)
  sillMount.add(sillPad)
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), hardware)
  bracket.position.set(0, brassCamera.sillHeight + 0.3, 0)
  sillMount.add(bracket)
  const tripod = new THREE.Group()
  const tripodTop = new THREE.Vector3(0, brassCamera.lensHeight - 0.15, 0)
  for (const angle of [0, 2 * Math.PI / 3, 4 * Math.PI / 3]) {
    const foot = new THREE.Vector3(Math.cos(angle) * brassCamera.tripodRadius, 0, Math.sin(angle) * brassCamera.tripodRadius)
    const direction = tripodTop.clone().sub(foot)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, direction.length(), 8), hardware)
    leg.position.copy(tripodTop).add(foot).multiplyScalar(0.5)
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    tripod.add(leg)
  }
  const camera = new THREE.Group()
  camera.name = 'Phone facing brass'
  camera.position.y = brassCamera.lensHeight
  camera.add(...createLandscapePhone(hardware))
  rig.add(sillMount, tripod, camera)
  return { rig, camera, sillMount, tripod }
}

export default function CrossroadsRoom3D({ comparison, setComparison, storageError, controlsHost }: {
  comparison: RoomComparison
  setComparison: Dispatch<SetStateAction<RoomComparison>>
  storageError: string
  controlsHost?: HTMLDivElement | null
}) {
  const [renderError, setRenderError] = useState('')
  const [photoStatus, setPhotoStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [cameraChoice, setCameraChoice] = useState<CameraChoice>('free')
  const [lens, setLens] = useState<CameraLens | null>(null)
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 })
  const mount = useRef<HTMLDivElement>(null)
  const current = useRef(comparison)
  const controller = useRef<ViewController | null>(null)
  const { view, layout } = comparison
  const isProjected = view === 'projected'
  const chooseView = (view: RoomView) => {
    setRenderError('')
    setPhotoStatus('loading')
    setComparison((old) => ({ ...old, view }))
  }
  const retryPreview = () => {
    setRenderError('')
    setPhotoStatus('loading')
    setRetry((old) => old + 1)
  }

  useEffect(() => {
    current.current = comparison
    controller.current?.update(comparison)
  }, [comparison])

  useEffect(() => {
    const host = mount.current
    if (!host) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch (error) {
      console.error('Could not initialize the room renderer.', error)
      // oxlint-disable-next-line react/set-state-in-effect
      setRenderError('3D rendering is unavailable. Try a WebGL-enabled browser or use the Stage plan.')
      return
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.localClippingEnabled = true
    const canvas = renderer.domElement
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', view === 'projected'
        ? 'Photo-projected room preview. Drag to look around, Shift-drag to pan. WASD to fly, Q down, E up, Shift to move faster. Scroll to back out, Home restores the default view.'
        : '3D room preview. Drag to orbit, right-drag to pan, scroll to zoom. Home restores the default view.')
    host.appendChild(canvas)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xe5e9e4)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x74664f, 2.5))
    const light = new THREE.DirectionalLight(0xffffff, 2.5)
    light.position.set(10, 30, 5)
    scene.add(light)
    const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 700)
    const orchestra = createRoomOrchestra(layout)
    const bounds = roomOrchestraBounds(orchestra)
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    orchestra.position.x -= center.x
    orchestra.position.z -= center.z
    const points = [
      { x: -size.x / 2, z: -size.z / 2 }, { x: size.x / 2, z: -size.z / 2 },
      { x: size.x / 2, z: size.z / 2 }, { x: -size.x / 2, z: size.z / 2 },
    ]
    const placed = new THREE.Group()
    placed.add(orchestra)
    scene.add(placed)
    const conductor = orchestra.children.find((child) => child.name.startsWith('Conductor mannequin'))
    const mainRig = createMainCameraRig()
    scene.add(mainRig)
    const tableRig = createTableCameraRig()
    scene.add(tableRig.rig)
    const brassRig = createBrassCameraRig()
    scene.add(brassRig.rig)
    let mainFrame: ReturnType<typeof mainCameraFrame> | null = null
    let tableFrame: ReturnType<typeof tableCameraFrame> | null = null
    let brassFrame: ReturnType<typeof brassCameraFrame> | null = null
    let mainError = ''
    const placeCameras = (value: RoomComparison) => {
      const facing = roomFacing(value.placement)
      placed.updateMatrixWorld(true)
      if (conductor) {
        tableFrame = tableCameraFrame(conductor.getWorldPosition(new THREE.Vector3()), facing)
        tableRig.rig.position.set(tableFrame.position.x, 0, tableFrame.position.z)
        const direction = new THREE.Vector3(
          tableFrame.target.x - tableFrame.position.x,
          tableFrame.target.y - tableFrame.position.y,
          tableFrame.target.z - tableFrame.position.z,
        ).normalize()
        tableRig.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction)
      } else {
        tableFrame = null
      }
      const brass = orchestra.children.filter((child) => isBrassObject(child.name))
      if (brass.length) {
        brassFrame = brassCameraFrame(brass.map((child) => new THREE.Box3().setFromObject(child)), facing)
        brassRig.rig.position.set(brassFrame.position.x, 0, brassFrame.position.z)
        brassRig.sillMount.visible = facing !== 'rear'
        brassRig.tripod.visible = facing === 'rear'
        const direction = new THREE.Vector3(
          brassFrame.target.x - brassFrame.position.x,
          brassFrame.target.y - brassFrame.position.y,
          brassFrame.target.z - brassFrame.position.z,
        ).normalize()
        brassRig.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction)
      } else {
        brassFrame = null
      }
      try {
        const lensX = conductor ? conductor.getWorldPosition(new THREE.Vector3()).x : placed.position.x
        const boxes = orchestra.children.filter((child) => child.userData.roomAmbience !== true)
          .map((child) => new THREE.Box3().setFromObject(child)).filter((box) => !box.isEmpty())
        mainFrame = mainCameraFrame(boxes, lensX, facing)
        mainError = ''
        mainRig.position.set(mainFrame.position.x, 0, mainFrame.position.z)
        mainRig.lookAt(mainFrame.target.x, 0, mainFrame.target.z)
      } catch (error) {
        mainFrame = null
        mainError = error instanceof Error ? error.message : 'Could not frame the orchestra from the main camera.'
      }
      mainRig.visible = mainFrame !== null
    }
    const materials = new Map<THREE.Material, { opacity: number; transparent: boolean }>()
    orchestra.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return
      const list = Array.isArray(part.material) ? part.material : [part.material]
      list.forEach((material) => materials.set(material, {
        opacity: material.opacity, transparent: material.transparent,
      }))
    })
    const update = (value: RoomComparison) => {
      placed.position.set(value.placement.x, 0, value.placement.z)
      placed.rotation.y = THREE.MathUtils.degToRad(value.placement.yaw)
      placed.visible = value.opacity > 0
      materials.forEach((base, material) => {
        material.opacity = base.opacity * value.opacity
        const transparent = base.transparent || value.opacity < 1
        if (transparent !== material.transparent) {
          material.transparent = transparent
          material.needsUpdate = true
        }
      })
      placeCameras(value)
    }
    update(current.current)
    let orbit: OrbitControls | null = null
    let active = true
    let projected: ReturnType<typeof createProjectedRoom> | null = null
    const tripodPose = panoramas.photo1
    const loadPhoto = (onTexture: (texture: THREE.Texture) => void) => new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}crossroads/${tripodPose.file}`, (texture) => {
        if (!active) {
          texture.dispose()
          return
        }
        texture.colorSpace = THREE.SRGBColorSpace
        onTexture(texture)
        setPhotoStatus('ready')
      }, undefined, (error) => {
        if (!active) return
        console.error(`Could not load community-room panorama ${tripodPose.file}.`, error)
        setPhotoStatus('error')
      })
    camera.fov = view === 'model' ? 45 : 70
    camera.updateProjectionMatrix()
    if (view === 'model') addRoomMarkers(scene)
    else {
      const room = createProjectedRoom(tripodPose)
      projected = room
      scene.add(room.group)
      addExitBands(scene)
      loadPhoto((texture) => {
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
        room.uniforms.map.value = texture
        room.uniforms.hasMap.value = 1
      })
    }
    const footprintLine = roomLines(points.flatMap((p, index) => [
      new THREE.Vector3(p.x, 0.06, p.z),
      new THREE.Vector3(points[(index + 1) % 4].x, 0.06, points[(index + 1) % 4].z),
    ]), 0x245e88)
    placed.add(footprintLine)
    camera.position.set(66, 52, 16)
    orbit = new OrbitControls(camera, canvas)
    orbit.target.set(18, 1, -29)
    if (view === 'model') {
      orbit.enableDamping = true
      orbit.minDistance = 2
      orbit.maxDistance = 240
      orbit.maxPolarAngle = Math.PI / 2 - 0.01
    } else {
      // OrbitControls pans and dollies; left-drag look and WASD/QE flight are handled below.
      orbit.enableRotate = false
      orbit.minDistance = 0.5
      orbit.maxDistance = 90
      orbit.maxPolarAngle = Math.PI - 0.01
    }
    orbit.update()
    const freeOrbitPolar = view === 'model' ? Math.PI / 2 - 0.01 : Math.PI - 0.01
    const recenter = () => {
      if (!orbit) return
      // Clear any remaining orbit inertia before setting the reset position.
      const damping = orbit.enableDamping
      orbit.enableDamping = false
      orbit.update()
      orbit.enableDamping = damping
      orbit.maxPolarAngle = freeOrbitPolar
      camera.fov = 45
      camera.updateProjectionMatrix()
      camera.position.set(66, 52, 16)
      orbit.target.set(current.current.placement.x, 1, current.current.placement.z)
      orbit.update()
    }
    const resetProjectedView = () => {
      if (!orbit) return false
      placed.updateMatrixWorld(true)
      try {
        const facing = roomFacing(current.current.placement)
        const frame = roomOverview(roomOrchestraBounds(orchestra), camera.aspect,
          facing === 'custom' ? 'windows' : facing)
        camera.position.set(frame.position.x, frame.position.y, frame.position.z)
        camera.fov = frame.fov
        camera.updateProjectionMatrix()
        orbit.target.set(frame.target.x, frame.target.y, frame.target.z)
        orbit.update()
        return true
      } catch (error) {
        console.error('Could not frame the orchestra from the room overview.', error)
        setRenderError(error instanceof Error ? error.message : 'Could not frame the orchestra from the room overview.')
        return false
      }
    }
    // Fixed camera positions keep a 16:9 full-frame-equivalent frame, like the venue 3D camera presets.
    let activeChoice: CameraChoice | null = null
    let activeLens: CameraLens | null = null
    const applyLens = () => {
      if (!activeLens) return
      camera.fov = cameraViewportFov(activeLens.focalLength, camera.aspect)
      camera.updateProjectionMatrix()
    }
    const lookThrough = (position: THREE.Vector3, target: THREE.Vector3, nextLens: CameraLens) => {
      if (!orbit) return
      // Camera presets may look upward, so the model view's below-horizon orbit limit is lifted until the next drag.
      orbit.maxPolarAngle = Math.PI - 0.01
      camera.position.copy(position)
      orbit.target.copy(target)
      orbit.update()
      activeLens = nextLens
      applyLens()
    }
    const select = (choice: CameraChoice) => {
      if (!orbit) return
      activeLens = null
      if (choice === 'free') {
        if (projected) {
          if (!resetProjectedView()) return
        } else recenter()
      } else if (choice === 'rear') {
        if (!mainFrame) {
          setRenderError(mainError || 'Could not frame the orchestra from the main camera.')
          return
        }
        lookThrough(
          new THREE.Vector3(mainFrame.position.x, mainFrame.position.y, mainFrame.position.z),
          new THREE.Vector3(mainFrame.target.x, mainFrame.target.y, mainFrame.target.z),
          { choice, focalLength: mainFrame.focalLength, horizontalFov: null },
        )
      } else if (choice === 'table') {
        if (!tableFrame) {
          setRenderError('The table phone cannot find the conductor.')
          return
        }
        lookThrough(
          new THREE.Vector3(tableFrame.position.x, tableFrame.position.y, tableFrame.position.z),
          new THREE.Vector3(tableFrame.target.x, tableFrame.target.y, tableFrame.target.z),
          { choice, focalLength: tableFrame.focalLength, horizontalFov: null },
        )
      } else if (choice === 'kitchen') {
        if (!brassFrame) {
          setRenderError('The brass phone cannot find the brass section.')
          return
        }
        lookThrough(
          new THREE.Vector3(brassFrame.position.x, brassFrame.position.y, brassFrame.position.z),
          new THREE.Vector3(brassFrame.target.x, brassFrame.target.y, brassFrame.target.z),
          { choice, focalLength: brassFrame.focalLength, horizontalFov: null },
        )
      } else {
        let model: THREE.Object3D | undefined
        orchestra.traverse((object) => {
          if (object.name === stageCameraName && object.userData.cameraView === true) model = object
        })
        const focalLength: unknown = model?.userData.focalLength
        if (!model || typeof focalLength !== 'number' || !(focalLength > 0)) {
          console.error('Stage DJI camera model not found.', model)
          setRenderError('The stage DJI viewpoint is unavailable.')
          return
        }
        model.updateWorldMatrix(true, false)
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()))
        const position = model.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, 0.14)
        lookThrough(position, position.clone().addScaledVector(forward, 60), {
          choice,
          focalLength,
          horizontalFov: typeof model.userData.horizontalFov === 'number' ? model.userData.horizontalFov : null,
        })
      }
      activeChoice = choice
      setRenderError('')
      setCameraChoice(choice)
      setLens(activeLens)
    }
    const startFreeNavigation = () => {
      if (activeChoice === null) return
      if (activeLens && orbit) {
        orbit.maxPolarAngle = freeOrbitPolar
      }
      activeChoice = null
      activeLens = null
      setCameraChoice('free')
      setLens(null)
    }
    orbit?.addEventListener('start', startFreeNavigation)
    select('free')
    let lastPlacement = current.current.placement
    controller.current = {
      update: (value) => {
        const moved = value.placement.x !== lastPlacement.x || value.placement.z !== lastPlacement.z
          || value.placement.yaw !== lastPlacement.yaw
        lastPlacement = value.placement
        update(value)
        if (activeChoice === 'rear' && !mainFrame) {
          select('free')
          setRenderError(mainError || 'Could not frame the orchestra from the main camera.')
        } else if (activeChoice && (activeChoice !== 'free' || moved)) {
          select(activeChoice)
        }
      },
      select,
    }
    // Flyaround-style navigation for the projected room, shared with the venue 3D view.
    // The camera may leave the proxy box for a cutaway, but stays above the floor
    // and within a loose margin; the target moves with it like the venue clamp.
    const flightKeys = new Set<string>()
    const flightStep = new THREE.Vector3()
    const flightSpeeds = { normal: 8, fast: 20 }
    let previousFrame = performance.now()
    const constrainFlight = () => {
      if (!orbit) return
      const p = camera.position
      const shift = new THREE.Vector3(
        THREE.MathUtils.clamp(p.x, -40, communityRoom.width + 40),
        THREE.MathUtils.clamp(p.y, 0.5, 90),
        THREE.MathUtils.clamp(p.z, -communityRoom.length - 40, 40),
      ).sub(p)
      if (shift.lengthSq() === 0) return
      p.add(shift)
      orbit.target.add(shift)
    }
    const stepFlight = () => {
      const now = performance.now()
      const deltaSeconds = Math.min((now - previousFrame) / 1000, 0.05)
      previousFrame = now
      if (!orbit || !computeFlightMovement(camera, flightKeys, deltaSeconds, flightStep, flightSpeeds)) return
      camera.position.add(flightStep)
      orbit.target.add(flightStep)
    }
    const onFlightKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Home') {
        event.preventDefault()
        select('free')
        return
      }
      if (!projected) return
      if (!flightNavigationKeys.has(event.code) || event.ctrlKey || event.altKey || event.metaKey) return
      event.preventDefault()
      startFreeNavigation()
      flightKeys.add(event.code)
    }
    const onFlightKeyUp = (event: KeyboardEvent) => { flightKeys.delete(event.code) }
    const clearFlightKeys = () => flightKeys.clear()
    let look: { id: number; x: number; y: number; lastX: number; lastY: number; dragged: boolean } | null = null
    const cancelLook = () => {
      canvas.classList.remove('is-aiming')
      if (look && canvas.hasPointerCapture(look.id)) canvas.releasePointerCapture(look.id)
      look = null
    }
    const onLookDown = (event: PointerEvent) => {
      startFreeNavigation()
      canvas.focus({ preventScroll: true })
      if (!event.isPrimary) {
        cancelLook()
        return
      }
      // Shift/Ctrl/Command+left-drag is left to OrbitControls, which pans.
      if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey) return
      look = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        lastX: event.clientX, lastY: event.clientY, dragged: false,
      }
      canvas.setPointerCapture(event.pointerId)
    }
    const onLookMove = (event: PointerEvent) => {
      if (!orbit || look?.id !== event.pointerId) return
      if (!look.dragged && Math.hypot(event.clientX - look.x, event.clientY - look.y) <= lookDragThreshold) return
      look.dragged = true
      canvas.classList.add('is-aiming')
      aimCamera(camera, orbit.target, event.clientX - look.lastX, event.clientY - look.lastY, canvas.clientHeight)
      look.lastX = event.clientX
      look.lastY = event.clientY
    }
    const onLookUp = (event: PointerEvent) => {
      if (look?.id === event.pointerId) cancelLook()
    }
    const onWindowBlur = () => {
      cancelLook()
      clearFlightKeys()
    }
    canvas.addEventListener('keydown', onFlightKeyDown)
    if (projected) {
      canvas.addEventListener('pointerdown', onLookDown)
      canvas.addEventListener('pointermove', onLookMove)
      canvas.addEventListener('pointerup', onLookUp)
      canvas.addEventListener('pointercancel', cancelLook)
      canvas.addEventListener('lostpointercapture', cancelLook)
      canvas.addEventListener('blur', clearFlightKeys)
      window.addEventListener('keyup', onFlightKeyUp)
      window.addEventListener('blur', onWindowBlur)
    }
    const contextLost = (event: Event) => {
      event.preventDefault()
      setRenderError('The graphics context was lost. Retry the preview or use the Stage plan.')
    }
    canvas.addEventListener('webglcontextlost', contextLost)
    const resize = new ResizeObserver(() => {
      const { width, height } = host.getBoundingClientRect()
      renderer.setSize(Math.max(1, width), Math.max(1, height))
      camera.aspect = Math.max(1, width) / Math.max(1, height)
      camera.updateProjectionMatrix()
      setFrameSize({ width: Math.min(width, height * videoAspect), height: Math.min(height, width / videoAspect) })
      if (activeChoice === 'free' && projected) resetProjectedView()
      else applyLens()
    })
    resize.observe(host)
    renderer.setAnimationLoop(() => {
      orbit?.update()
      if (projected) {
        stepFlight()
        constrainFlight()
      }
      renderer.render(scene, camera)
    })
    return () => {
      active = false
      controller.current = null
      renderer.setAnimationLoop(null)
      resize.disconnect()
      orbit?.dispose()
      orbit?.removeEventListener('start', startFreeNavigation)
      canvas.removeEventListener('pointerdown', onLookDown)
      canvas.removeEventListener('pointermove', onLookMove)
      canvas.removeEventListener('pointerup', onLookUp)
      canvas.removeEventListener('pointercancel', cancelLook)
      canvas.removeEventListener('lostpointercapture', cancelLook)
      canvas.removeEventListener('keydown', onFlightKeyDown)
      canvas.removeEventListener('blur', clearFlightKeys)
      window.removeEventListener('keyup', onFlightKeyUp)
      window.removeEventListener('blur', onWindowBlur)
      canvas.removeEventListener('webglcontextlost', contextLost)
      projected?.uniforms.map.value?.dispose()
      disposeObject(scene)
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [view, retry, layout])

  const facing = roomFacing(comparison.placement)
  const labels = cameraLabels(facing)
  const toolbar = <div className="room-toolbar">
      <label className="scene-selector" title="36 x 58 ft nominal. Not surveyed.">Room view
        <select value={view} onChange={(event) => chooseView(event.target.value as RoomView)}>
          <option value="projected">Photo-projected room</option>
          <option value="model">3D room model</option>
        </select>
      </label>
      <label className="scene-selector">Camera
        <select aria-label="Camera angle" value={cameraChoice} onChange={(event) => {
          const choice = event.target.value
          if (choice === 'free' || choice === 'rear' || choice === 'stage' || choice === 'table'
            || choice === 'kitchen') {
            controller.current?.select(choice)
          }
        }}>
          <option value="free">Free view</option>
          <option value="rear">{labels.main}</option>
          <option value="stage">{labels.stage}</option>
          <option value="table">{labels.table}</option>
          <option value="kitchen">{labels.brass}</option>
        </select>
      </label>
    </div>

  const isPhone = lens?.choice === 'table' || lens?.choice === 'kitchen'
  return <div className="crossroads-room" data-view={view}>
    {controlsHost ? createPortal(toolbar, controlsHost) : toolbar}
    <div className="room-workspace">
      <div className="room-canvas" ref={mount}>
        {lens && <div className="venue-camera-overlay" aria-label={`Approximate 16:9 framing, ${lens.horizontalFov ? `${lens.horizontalFov} degrees horizontal` : isPhone ? `phone main camera, about ${lens.focalLength}mm full-frame equivalent` : `${lens.focalLength}mm full-frame-equivalent lens`}`}>
          <div className="venue-camera-frame" style={{ width: frameSize.width, height: frameSize.height }}>
            <span>{lens.choice === 'rear' ? labels.main : lens.choice === 'stage' ? labels.stage
              : lens.choice === 'table' ? labels.table : labels.brass} · 16:9 ·
              {lens.horizontalFov ? `${lens.horizontalFov}° horizontal ultra-wide`
                : isPhone ? `phone main camera (~${lens.focalLength}mm equiv.)` : `${lens.focalLength}mm equivalent`} · approximate</span>
          </div>
        </div>}
        {((lens && lens.choice !== 'stage') || (!lens && !isProjected) || storageError) && <div className="room-caption">
          {lens?.choice === 'rear' ? <>{facing === 'rear'
              ? `Main camera: a tall tripod ${mainCamera.rearWallSetback} ft inside the rear wall`
              : `Rear camera: a tall tripod ${mainCamera.glassSetback} ft inside the park windows`} on the conductor's center line, lens {mainCamera.height} ft up. The lens is widened to {lens.focalLength} mm equivalent to frame the whole orchestra. Drag or move to leave the camera view.</>
            : lens?.choice === 'stage' ? null
            : lens?.choice === 'table' ? <>{labels.table}: the phone's main (1x) camera, roughly {lens.focalLength} mm full-frame equivalent, looking across the orchestra toward the conductor. The phone sits {tableCamera.lensHeight} ft above the floor on a tabletop tripod. Seated players may block the view; check the sightline and exit clearance on site. Drag or move to leave the camera view.</>
            : lens?.choice === 'kitchen' ? <>{labels.brass}: the phone's main (1x) camera, roughly {lens.focalLength} mm full-frame equivalent, aimed toward the brass. {facing === 'rear'
              ? `A proposed tripod holds it ${brassCamera.lensHeight} ft above the floor, outside the modeled exit bands. Verify exit access and its position on site.`
              : `A small sill clamp holds it ${brassCamera.lensHeight} ft above the floor. Confirm the opening and support on site.`} Check the sightline on site. Drag or move to leave the camera view.</>
            : isProjected ? null
            : 'Orbit / right-drag to pan / scroll to zoom. Schematic feature markers, not reconstructed walls or ceiling.'}
          {storageError && <p role="alert">{storageError}</p>}
        </div>}
        {isProjected && photoStatus === 'loading' && <p className="room-message" role="status">Loading community-room panorama...</p>}
        {(renderError || (isProjected && photoStatus === 'error')) && <div className="room-message" role="alert">
          <p>{renderError || 'The panorama could not be loaded. Retry it or switch to the 3D room model.'}</p>
          <button type="button" onClick={retryPreview}>Retry preview</button>
          <button type="button" onClick={() => chooseView('model')}>Use 3D room</button>
        </div>}
      </div>
    </div>
  </div>
}
