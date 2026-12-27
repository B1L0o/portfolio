// Rendu, ciel, lumières et ombres
import { THREE, C } from './core.js';

export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// Le téléphone peut couper la 3D faute de mémoire : on le dit au lieu de laisser un écran blanc
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  const d = document.createElement('div'); d.className = 'boot-err fixed';
  d.innerHTML = '<strong>The 3D view stopped (the device ran out of graphics memory).</strong><span>Reload, and tick “Lite mode” on the welcome screen.</span><button type="button">Reload</button>';
  d.querySelector('button').onclick = () => location.reload(); document.body.append(d);
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C(0xbfeaff), 120, 380);
// ---------- Mode allégé : ombres, miroirs et haute résolution coupés sur les machines modestes ----------
// Choix mémorisé (ou ?lite=1 / ?lite=0 dans l'URL), sinon détection : rendu logiciel, écran tactile, peu de mémoire ou de cœurs
export const perf = { lite: false, mirrors: [], fakes: [] };   // fakes : sols brillants qui remplacent les miroirs en mode allégé
export const fakeMirrorMat = (() => {
  // Faux miroir (mode allégé) : dégradé non éclairé qui imite le reflet du ciel, sans second rendu de la scène
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 10, 128, 128, 181);
  gr.addColorStop(0, '#74c8f2'); gr.addColorStop(0.45, '#a6dcf2'); gr.addColorStop(1, '#cbe8ee');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  return new THREE.MeshBasicMaterial({ map: tex });
})();
{
  let saved = null;
  try { saved = localStorage.getItem('lite'); } catch (e) { /* stockage indisponible */ }
  const q = new URLSearchParams(location.search).get('lite');
  let weak = false;
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    weak = /swiftshader|llvmpipe|software|basic render/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
  } catch (e) { /* info GPU indisponible */ }
  weak = weak || matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  perf.lite = q != null ? q === '1' : saved != null ? saved === '1' : weak;
}
export const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, 1200);

export const SUN = new THREE.Vector3(0.35, 0.85, -0.4).normalize();

function skyMaterial(night = 0) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: SUN }, night: { value: night } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 vP; uniform vec3 sun; uniform float night;
      void main(){
        vec3 d = normalize(vP);
        vec3 top = vec3(0.0,0.38,1.0), mid = vec3(0.12,0.66,1.0), hor = vec3(0.78,0.95,1.0), bot = vec3(0.25,0.85,0.2);
        vec3 c = d.y > 0. ? mix(mix(hor, mid, smoothstep(0., .25, d.y)), top, smoothstep(.2, 1., d.y)) : mix(hor, bot, pow(-d.y, .4));
        float s = max(dot(d, sun), 0.);
        c += vec3(1.,.97,.85) * (pow(s, 500.) * 3. + pow(s, 16.) * .3);
        // Nuit : bleu nuit profond, horizon lumineux, lune à la place du soleil
        vec3 n = d.y > 0. ? mix(mix(vec3(.10,.22,.48), vec3(.03,.08,.26), smoothstep(0., .3, d.y)), vec3(.01,.02,.09), smoothstep(.25, 1., d.y)) : mix(vec3(.10,.22,.48), vec3(.02,.07,.05), pow(-d.y, .4));
        n += vec3(.85,.92,1.) * (smoothstep(.99935, .9996, s) * 1.6 + pow(s, 60.) * .25);
        gl_FragColor = vec4(mix(c, n, night), 1.);
      }`
  });
}
let sunHalo = null;
export const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMaterial());
scene.add(sky);

// Carte d'environnement pour les reflets brillants
// Carte de reflets : toujours celle du jour (une carte générée à partir du ciel de nuit, très sombre, donnait des reflets jaunes et roses)
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial()));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture;

const hemi = new THREE.HemisphereLight(C(0xd8f2ff), C(0x7ee06a), 0.7);
scene.add(hemi);
export const sunLight = new THREE.DirectionalLight(C(0xfffaf0), 1.15);
const SH = 30, SHADOW_RES = 1024;   // ombres plus légères (assez fines pour Lumo et les grands objets)
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(SHADOW_RES, SHADOW_RES);
Object.assign(sunLight.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 180 });
sunLight.shadow.bias = -0.0003;
sunLight.shadow.normalBias = 0.05;
scene.add(sunLight, sunLight.target);

// Halo du soleil
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,250,220,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(160, 160, 1); sky.add(sp); sp.position.copy(SUN).multiplyScalar(800);
  sunHalo = sp;
})();

// ---------- Mode nuit : ciel étoilé (comme dans le jeu de l'avion), lune, lumières bleutées ----------
const stars = (() => {
  const n = 2200, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 1.05 - 0.05, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 850;   // surtout au-dessus de l'horizon
    pos.set([Math.cos(a) * r, u * 850, Math.sin(a) * r], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdff6ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  p.visible = false; sky.add(p); return p;
})();
const DAY = { fog: C(0xbfeaff), sky: C(0xd8f2ff), ground: C(0x7ee06a), sun: C(0xfffaf0) };
const NIGHT = { fog: C(0x0c1a3a), sky: C(0x4a6ab8), ground: C(0x1a3a3a), sun: C(0xa8c4ff) };
let night = 0, nightTarget = 0;
export const isNight = () => nightTarget === 1;
export function setNight(on) { nightTarget = on ? 1 : 0; }
export function updateNight(dt) {
  if (night === nightTarget) return;
  night = nightTarget > night ? Math.min(1, night + dt / 1.5) : Math.max(0, night - dt / 1.5);
  const k = night;
  sky.material.uniforms.night.value = k;
  scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, k);
  hemi.color.copy(DAY.sky).lerp(NIGHT.sky, k); hemi.groundColor.copy(DAY.ground).lerp(NIGHT.ground, k); hemi.intensity = 0.7 - 0.38 * k;
  sunLight.color.copy(DAY.sun).lerp(NIGHT.sun, k); sunLight.intensity = 1.15 - 0.8 * k;
  sunHalo.material.opacity = 1 - k;
  stars.visible = k > 0.01; stars.material.opacity = k;
}

// L'ombre suit le joueur, calée sur la grille de texels pour éviter le scintillement
const texel = SH * 2 / SHADOW_RES;
const lz = SUN.clone().negate(), lx = new THREE.Vector3(0, 1, 0).cross(lz).normalize(), ly = lz.clone().cross(lx).normalize();
const q = new THREE.Vector3();
export function followShadow(p) {
  const a = Math.round(p.dot(lx) / texel) * texel, b = Math.round(p.dot(ly) / texel) * texel;
  q.copy(lx).multiplyScalar(a).addScaledVector(ly, b).addScaledVector(lz, p.dot(lz));
  sunLight.target.position.copy(q);
  sunLight.position.copy(q).addScaledVector(SUN, 90);
}

// Bascule à chaud (bouton de l'accueil, ou chute d'images par seconde)
export function setLite(on, remember = false) {
  perf.lite = on;
  renderer.setPixelRatio(on ? 1 : Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
  sunLight.castShadow = !on;
  perf.mirrors.forEach(m => { m.visible = !on; });
  perf.fakes.forEach(m => { m.visible = on; });
  if (remember) try { localStorage.setItem('lite', on ? '1' : '0'); } catch (e) { /* stockage indisponible */ }
}
setLite(perf.lite);
