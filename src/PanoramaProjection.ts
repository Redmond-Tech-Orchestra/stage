import * as THREE from 'three'
import { roomToOpticalMatrix, type PanoramaPose } from './CrossroadsRoom'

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

// The tripod is in world coordinates, so a proxy placed with an offset must offset the tripod too.
export const createPanoramaMaterial = (pose: PanoramaPose & { x: number; y: number; z: number }) => {
  const uniforms = {
    map: { value: null as THREE.Texture | null },
    hasMap: { value: 0 },
    tripod: { value: new THREE.Vector3(pose.x, pose.y, pose.z) },
    roomToOptical: { value: new THREE.Matrix3().set(...roomToOpticalMatrix(pose) as [
      number, number, number, number, number, number, number, number, number]) },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: projectionVertex,
    fragmentShader: projectionFragment,
    toneMapped: false,
  })
  return { material, uniforms }
}
