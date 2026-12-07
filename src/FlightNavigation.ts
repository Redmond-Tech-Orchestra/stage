import * as THREE from 'three'

// Shared first-person navigation for the venue flyaround and the Crossroads
// projected room: left-drag looks, WASD/QE flies, Shift speeds up.

export const flightNavigationKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'])

// Pixels of pointer travel before a press becomes a look drag instead of a click.
export const lookDragThreshold = 6

// Turns the camera in place and keeps the orbit target at the same distance ahead.
export const aimCamera = (
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  deltaX: number,
  deltaY: number,
  viewportHeight: number,
) => {
  const distance = camera.position.distanceTo(target)
  const rotation = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
  const sensitivity = Math.PI / Math.max(viewportHeight, 1)
  rotation.y -= deltaX * sensitivity
  rotation.x = THREE.MathUtils.clamp(rotation.x - deltaY * sensitivity, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01)
  camera.quaternion.setFromEuler(rotation)
  target.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(distance).add(camera.position)
}

const flightForward = new THREE.Vector3()
const flightRight = new THREE.Vector3()

// Writes this frame's flight displacement into `out`; returns false when no keys move.
export const computeFlightMovement = (
  camera: THREE.Camera,
  keys: ReadonlySet<string>,
  deltaSeconds: number,
  out: THREE.Vector3,
  speeds = { normal: 30, fast: 80 },
) => {
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
  const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const up = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'))
  if (!forward && !right && !up) return false
  camera.getWorldDirection(flightForward)
  flightRight.set(1, 0, 0).applyQuaternion(camera.quaternion)
  out.copy(flightForward).multiplyScalar(forward).addScaledVector(flightRight, right)
  out.y += up
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? speeds.fast : speeds.normal
  out.normalize().multiplyScalar(speed * deltaSeconds)
  return true
}
