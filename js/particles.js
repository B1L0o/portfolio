// Particules pixel rétro qui se désagrègent
import { THREE } from './core.js';
import { scene, renderer, camera } from './scene.js';

const PMAX = 1000;
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pLife = new Float32Array(PMAX), pSize = new Float32Array(PMAX), pSeed = new Float32Array(PMAX);
const pVel = new Float32Array(PMAX * 3), pDecay = new Float32Array(PMAX), pGrav = new Float32Array(PMAX);
let pHead = 0;

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
geo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
geo.setAttribute('aLife', new THREE.BufferAttribute(pLife, 1));
geo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
geo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
const mat = new THREE.ShaderMaterial({
  uniforms: { scale: { value: 1 } },
  vertexShader: `
    attribute vec3 aColor; attribute float aLife; attribute float aSize; attribute float aSeed;
    varying vec3 vC; varying float vL; varying float vS; uniform float scale;
    void main(){
      vC = aColor; vL = floor(aLife * 6.) / 6.; vS = aSeed;
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aLife > 0. ? aSize * scale / -mv.z : 0.;
    }`,
  fragmentShader: `
    varying vec3 vC; varying float vL; varying float vS;
    void main(){
      if (vL <= 0.) discard;
      vec2 c = floor(gl_PointCoord * 4.);
      float h = fract(sin(dot(c + vS * 17.13, vec2(12.9898, 78.233))) * 43758.5453);
      if (h > vL * 1.2 - .05) discard;
      float k = c.x + c.y;
      float shade = k < 2. ? 1.3 : (k > 4. ? .72 : 1.);
      gl_FragColor = vec4(vC * shade, 1.);
    }`
});
const points = new THREE.Points(geo, mat); points.frustumCulled = false; scene.add(points);

const pal = hs => hs.map(h => new THREE.Color(h));
export const PAL = {
  dust: pal(['#ffffff', '#8ff0ff', '#2ab4ff', '#c4ff6a']),
  jump: pal(['#ffffff', '#5fe8ff', '#00a2ff']),
  orb: pal(['#ffffff', '#6dffb0', '#2bff6a', '#d4ffe8']),
  boost: pal(['#ffffff', '#b4ff3a', '#3ee0ff', '#fff36a']),
  water: pal(['#ffffff', '#9ef0ff', '#3fd0ff']),
  run: pal(['#f4f1ea', '#e6e1d6', '#dcd6ca', '#ffffff'])   // petite poussière de course, neutre
};

export function emit(x, y, z, vx, vy, vz, colors, size = 0.2, life = 0.8, grav = 5) {
  const i = pHead; pHead = (pHead + 1) % PMAX;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
  pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
  const c = colors[Math.floor(Math.random() * colors.length)];
  pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
  pLife[i] = 1; pDecay[i] = 1 / life; pSize[i] = size * (0.7 + Math.random() * 0.6); pSeed[i] = Math.random(); pGrav[i] = grav;
}
export function puff(x, y, z, n, spd, up, colors, size, life) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, s = spd * (0.4 + Math.random() * 0.6);
    emit(x, y, z, Math.cos(a) * s, up * (0.3 + Math.random() * 0.7), Math.sin(a) * s, colors, size, life);
  }
}
export function updateParticles(dt) {
  const d = 1 - 1.6 * dt;
  for (let i = 0; i < PMAX; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] = Math.max(0, pLife[i] - pDecay[i] * dt);
    pVel[i * 3] *= d; pVel[i * 3 + 2] *= d; pVel[i * 3 + 1] = pVel[i * 3 + 1] * d - pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  for (const k of ['position', 'aLife', 'aColor', 'aSize', 'aSeed']) geo.attributes[k].needsUpdate = true;
}
export function setPointScale() {
  mat.uniforms.scale.value = renderer.getPixelRatio() * innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
setPointScale();
