import * as THREE from 'three'
import { createAmpPowerPlan, type ClickTrackSection } from './ClickTrackPlan'
import { defaultComparison, placePoint, roomOutlets, type Placement, type Point2 } from './CrossroadsRoom'
import { createRoomOrchestra, disposeObject, roomOrchestraBounds } from './Venue3D'

let cachedOrchestra: { center: Point2; camera: Point2 | null } | null = null
// The 3D room view recenters the orchestra on its bounding box before applying the room placement.
const orchestraInfo = () => {
  if (!cachedOrchestra) {
    const orchestra = createRoomOrchestra()
    const center = roomOrchestraBounds(orchestra).getCenter(new THREE.Vector3())
    const rig = orchestra.getObjectByName('Stage camera facing center winds')
    const pole = rig?.getWorldPosition(new THREE.Vector3())
    disposeObject(orchestra)
    cachedOrchestra = { center: { x: center.x, z: center.z }, camera: pole ? { x: pole.x, z: pole.z } : null }
  }
  return cachedOrchestra
}
const orchestraCenter = () => orchestraInfo().center

export const planToRoom = ({ x, z }: Point2, placement: Placement = defaultComparison.placement) => {
  const center = orchestraCenter()
  return placePoint({ x: x - center.x, z: z - center.z }, placement)
}

export const roomToPlan = ({ x, z }: Point2, placement: Placement = defaultComparison.placement): Point2 => {
  const center = orchestraCenter()
  const a = placement.yaw * Math.PI / 180
  const dx = x - placement.x
  const dz = z - placement.z
  return { x: center.x + dx * Math.cos(a) - dz * Math.sin(a), z: center.z + dx * Math.sin(a) + dz * Math.cos(a) }
}

export const createAmpPowerLayout = (sections: ClickTrackSection[], placement: Placement = defaultComparison.placement) => {
  const amps = sections.map(({ id, label, x, z }) => ({ id, label, ...planToRoom({ x, z }, placement) }))
  const { camera } = orchestraInfo()
  return { amps, strips: createAmpPowerPlan(amps, roomOutlets, camera ? planToRoom(camera, placement) : undefined) }
}
