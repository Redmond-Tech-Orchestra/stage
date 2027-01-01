import * as THREE from 'three'
import { roomToOpticalMatrix, type PanoramaPose } from './CrossroadsRoom'

const projectionVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(modelMatrix) * normal;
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
#ifdef PERSPECTIVE_PHOTO
uniform sampler2D photo;
uniform float hasPhoto;
uniform vec3 photoCamera;
uniform mat3 photoRoomToOptical;
uniform vec2 photoFocal;
#endif
#ifdef FALLBACK_PHOTO
uniform sampler2D fallbackPhoto;
uniform float hasFallbackPhoto;
uniform vec3 fallbackCamera;
uniform mat3 fallbackRoomToOptical;
uniform vec2 fallbackFocal;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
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
  // Mirrors perspectiveUV(); t = 1 - v as above. Each photo covers only faces turned toward its
  // camera, feathered at its frame edges. The fallback photo fills faces the main photo cannot see.
  #ifdef FALLBACK_PHOTO
  vec3 fallbackSeen = fallbackRoomToOptical * (vWorld - fallbackCamera);
  if (hasFallbackPhoto > 0.5 && fallbackSeen.z > 0.01 && dot(vNormal, fallbackCamera - vWorld) > 0.0) {
    vec2 st = 0.5 + fallbackFocal * fallbackSeen.xy / fallbackSeen.z;
    float edge = min(min(st.x, 1.0 - st.x), min(st.y, 1.0 - st.y));
    color = mix(color, texture(fallbackPhoto, st), smoothstep(0.0, 0.04, edge));
  }
  #endif
  #ifdef PERSPECTIVE_PHOTO
  vec3 seen = photoRoomToOptical * (vWorld - photoCamera);
  if (hasPhoto > 0.5 && seen.z > 0.01 && dot(vNormal, photoCamera - vWorld) > 0.0) {
    vec2 st = 0.5 + photoFocal * seen.xy / seen.z;
    float edge = min(min(st.x, 1.0 - st.x), min(st.y, 1.0 - st.y));
    color = mix(color, texture(photo, st), smoothstep(0.0, 0.04, edge));
  }
  #endif
  gl_FragColor = vec4(color.rgb, 1.0);
  #include <colorspace_fragment>
}`

// A flat photo from a fitted camera, in the panorama's angle convention (yaw 0 faces -z).
// Focal length is in pixels of the width by height image.
export type PerspectivePose = PanoramaPose & {
  x: number; y: number; z: number; width: number; height: number; focal: number
}

// A room point to top-origin image UV, or null when it is behind the camera.
export const perspectiveUV = (point: { x: number; y: number; z: number }, pose: PerspectivePose) => {
  const m = roomToOpticalMatrix(pose)
  const d = [point.x - pose.x, point.y - pose.y, point.z - pose.z]
  const [x, y, z] = [0, 3, 6].map((row) => m[row] * d[0] + m[row + 1] * d[1] + m[row + 2] * d[2])
  if (z <= 0) return null
  return { u: 0.5 + pose.focal * x / z / pose.width, v: 0.5 - pose.focal * y / z / pose.height }
}

// Inverse of perspectiveUV: the unit room-space ray through a top-origin image UV.
export const perspectiveDirection = (u: number, v: number, pose: PerspectivePose) => {
  const m = roomToOpticalMatrix(pose)
  const optical = [(u - 0.5) * pose.width / pose.focal, (0.5 - v) * pose.height / pose.focal, 1]
  const length = Math.hypot(...optical)
  // The matrix is orthonormal, so its transpose takes optical rays back to the room.
  const [x, y, z] = [0, 1, 2].map((column) =>
    (m[column] * optical[0] + m[column + 3] * optical[1] + m[column + 6] * optical[2]) / length)
  return { x, y, z }
}

const rotation = (pose: PanoramaPose) => new THREE.Matrix3().set(...roomToOpticalMatrix(pose) as [
  number, number, number, number, number, number, number, number, number])

// The tripod is in world coordinates, so a proxy placed with an offset must offset the tripod too.
// With a photo, surfaces it sees take its colors, feathered into the panorama at its frame edges.
// A fallback photo colors faces the main photo cannot see, before falling back to the panorama.
export const createPanoramaMaterial = (
  pose: PanoramaPose & { x: number; y: number; z: number },
  photo?: PerspectivePose,
  fallback?: PerspectivePose,
) => {
  const uniforms = {
    map: { value: null as THREE.Texture | null },
    hasMap: { value: 0 },
    tripod: { value: new THREE.Vector3(pose.x, pose.y, pose.z) },
    roomToOptical: { value: rotation(pose) },
    photo: { value: null as THREE.Texture | null },
    hasPhoto: { value: 0 },
    photoCamera: { value: new THREE.Vector3(photo?.x ?? 0, photo?.y ?? 0, photo?.z ?? 0) },
    photoRoomToOptical: { value: photo ? rotation(photo) : new THREE.Matrix3() },
    photoFocal: { value: new THREE.Vector2(photo ? photo.focal / photo.width : 1, photo ? photo.focal / photo.height : 1) },
    fallbackPhoto: { value: null as THREE.Texture | null },
    hasFallbackPhoto: { value: 0 },
    fallbackCamera: { value: new THREE.Vector3(fallback?.x ?? 0, fallback?.y ?? 0, fallback?.z ?? 0) },
    fallbackRoomToOptical: { value: fallback ? rotation(fallback) : new THREE.Matrix3() },
    fallbackFocal: { value: new THREE.Vector2(fallback ? fallback.focal / fallback.width : 1, fallback ? fallback.focal / fallback.height : 1) },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { ...(photo ? { PERSPECTIVE_PHOTO: '' } : {}), ...(fallback ? { FALLBACK_PHOTO: '' } : {}) },
    vertexShader: projectionVertex,
    fragmentShader: projectionFragment,
    toneMapped: false,
  })
  return { material, uniforms }
}
