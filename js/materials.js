// Géométries, matériaux et shaders partagés
import { THREE, C } from './core.js';

export const sphereGeo = new THREE.SphereGeometry(1, 40, 24);
export const lowSphere = new THREE.SphereGeometry(1, 18, 12);     // feuillages, nuages, haies
export const tinySphere = new THREE.SphereGeometry(1, 10, 8);     // pétales et petits détails
export const bowlGeo = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

export const whiteGloss = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.12 });
export const glassMat = new THREE.MeshPhysicalMaterial({ color: C(0xbdf0ff), transparent: true, opacity: 0.4, roughness: 0.02, clearcoat: 1, envMapIntensity: 2 });
export const leafMats = [0x1fd63e, 0x6cf03a, 0x00c46a].map(c => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }));
export const flowerCols = [0xff3fa8, 0xffe02e, 0x2ee6ff, 0xa64dff, 0xff8a1f, 0xffffff].map(c => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: 0.15, clearcoat: 1, emissive: C(c), emissiveIntensity: 0.15 }));
export const waterMat = new THREE.MeshPhysicalMaterial({ color: C(0x00c8ff), transparent: true, opacity: 0.8, roughness: 0.03, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 });
export const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });

// Boîte aux arêtes arrondies
export function rbox(w, h, d, r) {
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, Hh = h - 2 * r, q = Math.min(r, W / 2, Hh / 2) * 0.9;
  s.moveTo(x + q, y); s.lineTo(x + W - q, y); s.quadraticCurveTo(x + W, y, x + W, y + q);
  s.lineTo(x + W, y + Hh - q); s.quadraticCurveTo(x + W, y + Hh, x + W - q, y + Hh);
  s.lineTo(x + q, y + Hh); s.quadraticCurveTo(x, y + Hh, x, y + Hh - q);
  s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - 2 * r, 0.01), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 5, curveSegments: 6 });
  g.center(); return g;
}
export function rrShape(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}
export function starShape(ro, ri, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? ri : ro;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  // Redessine une fois les polices web chargées
  if (document.fonts) document.fonts.ready.then(() => { g.clearRect(0, 0, w, h); draw(g); t.needsUpdate = true; });
  return t;
}
export const stripeTex = (cols, reps) => canvasTex(256, 16, g => {
  const n = cols.length * reps, w = 256 / n;
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * w, 0, w + 1, 16); }
});

// Bulle irisée et contour lumineux de la gelée
export const fresnelVS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
export const bubbleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { time: { value: 0 } },
  vertexShader: fresnelVS,
  fragmentShader: `
    varying vec3 vN; varying vec3 vV; uniform float time;
    void main(){
      float f = 1. - abs(dot(vN, vV));
      float h = f * 2.2 + time * .2 + vN.y;
      vec3 rb = .5 + .5 * cos(6.2831 * (h + vec3(0., .33, .67)));
      vec3 c = mix(vec3(.85,.97,1.), rb, .65);
      float spec = pow(max(dot(vN, normalize(vec3(-.4,.6,.7))), 0.), 60.);
      gl_FragColor = vec4(c + spec, pow(f, 2.2) * .85 + .06 + spec);
    }`
});
export const rimMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: fresnelVS,
  fragmentShader: `
    varying vec3 vN; varying vec3 vV;
    void main(){
      float f = pow(1. - abs(dot(vN, vV)), 2.4);
      gl_FragColor = vec4(vec3(.55,.95,1.) * f * 1.3, f);
    }`
});
