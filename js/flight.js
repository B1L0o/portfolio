// Mini-jeu de l'avion : on fait le tour d'une petite Terre et on survole les villes du parcours
import { THREE, C, clamp, damp } from './core.js';
import { renderer, camera, perf } from './scene.js';
import { setPointScale } from './particles.js';
import { keys, input } from './input.js';
import { bloop, tone, audioOut } from './audio.js';
import { P } from './player.js';
import { rig, snapCamera } from './camera.js';
import { makePlane } from './plane.js';
import { makeLabel, popSpring } from './interact.js';
import { CV } from './data/cv.js';
import { COUNTRIES } from './data/countries.js';
import { US_STATES } from './data/states.js';
import { COUNTRY_FACTS, STATE_FACTS, COUNTRY_SIGHTS, STATE_SIGHTS } from './data/facts.js';
import { buildLandmarks } from './landmarks.js';

const $ = id => document.getElementById(id);
export const flightScene = new THREE.Scene();
const fs = flightScene;
fs.background = new THREE.Color(C(0x04123a));

// ---------- Terre : océan bleu vif, continents vert citron, banquise blanche ----------
const R = 64, ALT = 0.4;   // grande Terre, avion en rase-mottes (altitude de départ, réglable avec E / Q)
// Terres et frontières : contours des pays Natural Earth (lon, lat à plat)
const drawCountries = (g, X, Y, fill) => {
  for (const c of COUNTRIES) for (const r of c.p) {
    g.beginPath(); for (let i = 0; i < r.length; i += 2) i ? g.lineTo(X(r[i]), Y(r[i + 1])) : g.moveTo(X(r[i]), Y(r[i + 1])); g.closePath();
    fill ? g.fill() : g.stroke();
  }
};
// Reliefs : chaînes de montagnes (lon, lat), largeur en degrés et hauteur relative
const RANGES = [
  [[[-150, 62], [-135, 58], [-125, 52], [-116, 45], [-110, 40], [-107, 35], [-105, 30]], 9, 1],     // Rocheuses
  [[[-155, 62], [-142, 61]], 5, 0.9], [[[-105, 27], [-100, 20], [-96, 17]], 5, 0.6],
  [[[-78, 8], [-77, 0], [-78, -8], [-72, -16], [-69, -22], [-70, -32], [-71, -40], [-73, -48]], 6, 1.1],   // Andes
  [[[-84, 34], [-78, 39], [-71, 45]], 5, 0.35], [[[-46, 64], [-40, 72], [-38, 78]], 14, 0.7],           // Appalaches, Groenland
  [[[5, 45], [8, 46], [13, 47], [16, 47]], 4, 0.8], [[[-1, 43], [3, 42.5]], 3, 0.6], [[[6, 60], [12, 64], [18, 68]], 5, 0.45],
  [[[-8, 31], [0, 34], [9, 36]], 4, 0.55], [[[38, 12], [39, 6], [36, -2], [35, -8], [33, -14]], 6, 0.6], [[[27, -32], [31, -26]], 4, 0.5],
  [[[40, 43], [48, 41]], 3, 0.7], [[[45, 36], [52, 30], [58, 27]], 5, 0.6], [[[60, 50], [60, 58], [64, 67]], 3, 0.35],
  [[[70, 36], [76, 35], [82, 31], [88, 28], [95, 29], [100, 30]], 7, 1.3], [[[80, 34], [96, 34]], 14, 0.8],   // Himalaya, Tibet
  [[[85, 48], [100, 47]], 6, 0.5], [[[131, 32], [140, 38], [142, 43]], 3, 0.5],
  [[[146, -38], [150, -30], [146, -18]], 4, 0.45], [[[168, -45], [175, -39]], 3, 0.6]
];
const DESERTS = [[10, 23, 22, 8], [45, 23, 10, 6], [62, 30, 8, 5], [105, 42, 14, 5], [130, -25, 13, 7], [-112, 33, 6, 4], [-70, -24, 3, 7]];
const ELEV = 0.38;   // hauteur des plus hauts sommets (rayon de la Terre : R)
const TW = 2048, TH = 1024;
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 1023) / 511.5 - 1; };
function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), l = (a, b, k) => a + (b - a) * k;
  return l(l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), v),
    l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), v), w);
}
// Flou en boîte séparable (3 passes ≈ gaussien), le long des longitudes avec raccord à ±180°
function blur(src, r) {
  const a = Float32Array.from(src), b = new Float32Array(a.length), n = 2 * r + 1;
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < TH; j++) { const o = j * TW; let s = 0; for (let i = -r; i <= r; i++) s += a[o + ((i + TW) % TW)]; for (let i = 0; i < TW; i++) { b[o + i] = s / n; s += a[o + (i + r + 1) % TW] - a[o + (i - r + TW) % TW]; } }
    for (let i = 0; i < TW; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, TH - 1) * TW + i]; for (let j = 0; j < TH; j++) { a[j * TW + i] = Math.max(0, s / n); s += b[Math.min(j + r + 1, TH - 1) * TW + i] - b[Math.max(j - r, 0) * TW + i]; } }
  }
  return a;
}
const X = lon => (lon + 180) / 360 * TW, Y = lat => (90 - lat) / 180 * TH;
const paint = draw => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, TW, TH); draw(g); const d = g.getImageData(0, 0, TW, TH).data, o = new Float32Array(TW * TH); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; };
const mix = (A, B, k) => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
const ramp = (stops, e) => { for (let i = 1; i < stops.length; i++) if (e <= stops[i][0]) { const [e0, c0] = stops[i - 1], [e1, c1] = stops[i]; return mix(c0, c1, (e - e0) / (e1 - e0)); } return stops[stops.length - 1][1]; };
const LAND = [[0, [120, 240, 70]], [0.18, [70, 205, 50]], [0.38, [40, 160, 50]], [0.55, [170, 180, 80]], [0.7, [175, 130, 80]], [0.82, [140, 100, 75]], [0.9, [245, 250, 255]], [1, [255, 255, 255]]];
const SAND = [235, 205, 120], ICE = [240, 250, 255];
let heights = null;
const heightAt = (lat, lon) => heights ? heights[Math.min(TH - 1, Math.floor(Y(lat))) * TW + Math.floor(X(lon)) % TW] * ELEV : 0;

// Terre en relief, couleurs selon l'altitude, déserts et banquise. Les grands champs (côtes, montagnes) sont
// calculés en 2048 × 1024, la texture finale en 4096 × 2048 avec du bruit fin : l'avion vole tout près du sol.
// Générée par petits morceaux en tâche de fond peu après le chargement, pour ne pas figer l'image.
let CW = 4096, CHT = 2048;   // 2048 × 1024 en mode allégé
const bil = (A, fx, fy) => {
  const x0 = Math.floor(fx), y0 = Math.min(Math.floor(fy), TH - 1), y1 = Math.min(y0 + 1, TH - 1), tx = fx - x0, ty = fy - y0;
  const i0 = (x0 + TW) % TW, i1 = (x0 + 1) % TW;
  return (A[y0 * TW + i0] * (1 - tx) + A[y0 * TW + i1] * tx) * (1 - ty) + (A[y1 * TW + i0] * (1 - tx) + A[y1 * TW + i1] * tx) * ty;
};
// Frontières terrestres seulement : un segment est une frontière s'il appartient à deux zones (les côtes n'en sont pas)
function sharedEdges(list) {
  const key = (a, b, c, d) => a < c || (a === c && b < d) ? `${a},${b},${c},${d}` : `${c},${d},${a},${b}`;
  const count = new Map(), out = [];
  for (const c of list) for (const r of c.p) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, k = key(r[i], r[i + 1], r[j], r[j + 1]); count.set(k, (count.get(k) || 0) + 1);
  }
  for (const c of list) for (const r of c.p) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, k = key(r[i], r[i + 1], r[j], r[j + 1]);
    if (count.get(k) >= 2) { count.set(k, 0); out.push([r[i], r[i + 1], r[j], r[j + 1]]); }
  }
  return out;
}
// Petits murets le long des frontières : bandes posées sur le relief (faces latérales + dessus), découpées tous les ~0,1
function borderWalls(edges, hgt, half, m) {
  const pos = [], nor = [], A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), q = [];
  const pt = (lo, la, lift) => latlon(la, lo).multiplyScalar(R + heightAt(la, lo) + lift);
  const quad = (a, b, c, d, n) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); for (let i = 0; i < 6; i++) nor.push(n.x, n.y, n.z); };
  for (const [lo0, la0, lo1, la1] of edges) {
    const n = Math.max(1, Math.ceil(latlon(la0, lo0).angleTo(latlon(la1, lo1)) * R / 0.25));   // un tronçon tous les ~0,25
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const loA = lo0 + (lo1 - lo0) * t0, laA = la0 + (la1 - la0) * t0, loB = lo0 + (lo1 - lo0) * t1, laB = la0 + (la1 - la0) * t1;
      A.copy(pt(loA, laA, 0)); B.copy(pt(loB, laB, 0));
      up.copy(A).add(B).normalize(); side.subVectors(B, A).cross(up).normalize().multiplyScalar(half);
      const a0 = A.clone().addScaledVector(up, -0.02), b0 = B.clone().addScaledVector(up, -0.02);
      const a1 = A.clone().addScaledVector(up, hgt), b1 = B.clone().addScaledVector(up, hgt);
      const sn = side.clone().normalize(), ns = sn.clone().negate();
      quad(a0.clone().add(side), b0.clone().add(side), b1.clone().add(side), a1.clone().add(side), sn);
      quad(b0.clone().sub(side), a0.clone().sub(side), a1.clone().sub(side), b1.clone().sub(side), ns);
      quad(a1.clone().add(side), b1.clone().add(side), b1.clone().sub(side), a1.clone().sub(side), up);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mesh = new THREE.Mesh(g, m); fs.add(mesh); return mesh;
}
const wallMat = new THREE.MeshPhysicalMaterial({ color: C(0x8e98a4), roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
const stateWallMat = new THREE.MeshPhysicalMaterial({ color: C(0xaab3bd), roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
let building = null, rush = false, buildP = 0;   // buildP : avancement de la génération (0 → 1), pour l'écran de chargement
const pause = () => new Promise(r => setTimeout(r, rush ? 0 : 16));
function buildEarth() {
  return building || (building = (async () => {
    if (perf.lite) { CW = TW; CHT = TH; }
    const rs = CW / TW;   // texels de couleur par texel de relief (2, ou 1 en mode allégé)
    const mask = paint(g => {
      g.fillStyle = '#fff';
      drawCountries(g, X, Y, true);
      [[-155.5, 19.6, 9], [-156.4, 20.8, 6], [-157.9, 21.4, 6], [-159.5, 22.1, 5]].forEach(([lo, la, r]) => { g.beginPath(); g.arc(X(lo), Y(la), r, 0, 7); g.fill(); });
    });
    const ridge = paint(g => {
      g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
      for (const [pts, w, hgt] of RANGES) for (const k of [1, 0.75, 0.5, 0.3, 0.15]) {
        g.strokeStyle = `rgba(255,255,255,${0.2 * hgt})`; g.lineWidth = w * k * TW / 360;
        g.beginPath(); pts.forEach(([lo, la], i) => i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la))); g.stroke();
      }
    });
    const desert = paint(g => { g.fillStyle = '#fff'; g.filter = 'blur(12px)'; for (const [lo, la, rx, ry] of DESERTS) { g.beginPath(); g.ellipse(X(lo), Y(la), rx * TW / 360, ry * TW / 360, 0, 0, 7); g.fill(); } });
    buildP = 0.05; await pause();
    const coast = blur(mask, 3); buildP = 0.08; await pause();
    const inland = blur(mask, 18); buildP = 0.12; await pause();
    const ridges = blur(ridge, 5); buildP = 0.15; await pause();
    const hraw = new Float32Array(TW * TH);
    const col = document.createElement('canvas'); col.width = CW; col.height = CHT;
    const cg = col.getContext('2d'), img = cg.createImageData(CW, CHT), px = img.data;
    const sc = document.createElement('canvas'); sc.width = TW; sc.height = TH;
    const sg = sc.getContext('2d'), simg = sg.createImageData(TW, TH), sp = simg.data;
    let t0 = performance.now();
    for (let j = 0; j < CHT; j++) {
      const lat = 90 - (j + 0.5) / CHT * 180, la = THREE.MathUtils.degToRad(lat), cy = Math.sin(la), cr = Math.cos(la), fy = (j + 0.5) / rs - 0.5;
      for (let i = 0; i < CW; i++) {
        const lo = ((i + 0.5) / CW * 2 - 1) * Math.PI, x = cr * Math.cos(lo), z = -cr * Math.sin(lo), fx = (i + 0.5) / rs - 0.5;
        let f = 4, a = 0.5, n = 0;
        for (let o = 0; o < 6; o++) { n += a * noise(x * f + 7, cy * f + 3, z * f + 11); f *= 2.1; a *= 0.5; }
        const antarctic = lat < -70 + n * 6, inl = bil(inland, fx, fy);
        const shore = antarctic ? 0.5 : bil(coast, fx, fy) + n * 0.18 - 0.5, land = shore > 0;
        // Couleur de terre partout (la mer est peinte par le shader), relief seulement sur la terre
        let e = 0, c;
        {
          e = clamp((0.02 + inl * 0.12 + Math.max(0, n) * 0.3) * clamp(shore * 6, 0.15, 1) + bil(ridges, fx, fy) * (0.85 + n * 0.5), 0, 1);
          if (antarctic) e = Math.max(e, 0.25 + n * 0.2);
          c = ramp(LAND, e);
          const d = bil(desert, fx, fy) * clamp(1 - e * 1.6, 0, 1); if (d > 0) c = mix(c, SAND, d);
          if (antarctic || lat > 66 + n * 8) c = mix(c, ICE, 0.9);
          const sh = 1 + n * 0.3; c = c.map(v => v * sh);
        }
        if (!land) e = 0;
        if (i % rs === 0 && j % rs === 0) { const k2 = (j / rs) * TW + i / rs, q2 = k2 * 4; hraw[k2] = e; sp[q2] = clamp(shore + 0.5, 0, 1) * 255; sp[q2 + 1] = inl * 255; sp[q2 + 3] = 255; }
        const q = (j * CW + i) * 4; px[q] = c[0]; px[q + 1] = c[1]; px[q + 2] = c[2]; px[q + 3] = 255;
      }
      buildP = 0.15 + 0.8 * (j + 1) / CHT;
      if (performance.now() - t0 > (rush ? 60 : 10)) { await pause(); t0 = performance.now(); }
    }
    const hs = blur(hraw, 2);   // relief adouci : pas de marches entre les sommets de la sphère
    const hc = document.createElement('canvas'); hc.width = TW; hc.height = TH;
    const hg = hc.getContext('2d'), himg = hg.createImageData(TW, TH), hp = himg.data;
    for (let k = 0; k < hs.length; k++) { const q = k * 4; hp[q] = hp[q + 1] = hp[q + 2] = hs[k] * 255; hp[q + 3] = 255; }
    cg.putImageData(img, 0, 0); hg.putImageData(himg, 0, 0); sg.putImageData(simg, 0, 0);
    shoreU.value = new THREE.CanvasTexture(sc);
    const map = new THREE.CanvasTexture(col), hmap = new THREE.CanvasTexture(hc);
    map.encoding = THREE.sRGBEncoding; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    Object.assign(earth.material, { map, displacementMap: hmap, displacementScale: ELEV, bumpMap: hmap, bumpScale: 0.25, color: new THREE.Color(0xffffff) });
    earth.material.needsUpdate = true;
    heights = hs;
    CITIES.forEach(c => { const h = heightAt(c.lat, c.lon); c.g.position.copy(c.q).multiplyScalar(R + h); c.label.position.copy(c.q).multiplyScalar(R + h + 0.75); });
    placeNames(); buildP = 1;
    buildLandmarks(fs, R, heightAt, latlon);
    borderWalls(sharedEdges(COUNTRIES), 0.035, 0.007, wallMat);
    borderWalls(sharedEdges(US_STATES), 0.022, 0.005, stateWallMat);
    if (F.on) updateHud();
  })());
}
setTimeout(buildEarth, 4000);
const earth = new THREE.Mesh(new THREE.SphereGeometry(R, perf.lite ? 384 : 768, perf.lite ? 192 : 384), new THREE.MeshPhysicalMaterial({ color: C(0x0a8cf0), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 }));
// Côtes nettes à toute distance : la limite terre/mer est recalculée au pixel près dans le shader
// à partir d'un champ lisse (comme les polices « distance field »), la mer est colorée dans le shader
const shoreU = { value: null };
earth.material.extensions = { derivatives: true };
earth.material.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { shoreMap: shoreU, deepC: { value: C(0x085ad7) }, shallowC: { value: C(0x3cd7ff) }, iceC: { value: C(0xf0faff) } });
  sh.fragmentShader = 'uniform sampler2D shoreMap; uniform vec3 deepC, shallowC, iceC;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  vec4 sd = texture2D(shoreMap, vUv);
  float sv = sd.r - 0.5, sw = fwidth(sv) * 0.8 + 1e-4;
  vec3 sea = mix(deepC, shallowC, clamp(pow(sd.g, 0.8) * 1.4, 0.0, 1.0));
  sea = mix(sea, iceC, step(0.944, vUv.y));
  diffuseColor.rgb = mix(sea, diffuseColor.rgb, smoothstep(-sw, sw, sv));
#endif`);
};
fs.add(earth);
// Étoiles
{
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 300; pos.set([Math.cos(a) * r, u * 300, Math.sin(a) * r], i * 3); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fs.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xdff6ff, size: 1.6, sizeAttenuation: false })));
}
fs.add(new THREE.HemisphereLight(0xffffff, 0x88bbee, 0.75));
const key = new THREE.DirectionalLight(0xffffff, 1.1); fs.add(key, key.target);

// Coordonnées : même convention que le plaquage de la texture sur la sphère de three.js
const latlon = (lat, lon) => {
  const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
};

// ---------- Villes du parcours : un phare lumineux par ville, infos tirées du CV ----------
const CITIES = [
  { key: 'Paris', name: 'Paris, France', lat: 48.86, lon: 2.35, col: 0x3ee81a },
  { key: 'Brussels', name: 'Brussels, Belgium', lat: 50.85, lon: 4.35, col: 0xffd21e },
  { key: 'Boston', name: 'Boston, USA', lat: 42.36, lon: -71.06, col: 0xff3fa8 },
  { key: 'Honolulu', name: 'Honolulu, Hawaii', lat: 21.31, lon: -157.86, col: 0x19b6ff }
].map(c => {
  const q = latlon(c.lat, c.lon), g = new THREE.Group();
  g.position.copy(q).multiplyScalar(R); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q); g.scale.setScalar(0.6); fs.add(g);
  const m = new THREE.MeshBasicMaterial({ color: C(c.col) });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.7, 10), m); col.position.y = 0.35; g.add(col);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), m); head.position.y = 0.75; g.add(head);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.32, 40), new THREE.MeshBasicMaterial({ color: C(c.col), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const label = makeLabel(c.name); fs.add(label); label.position.copy(q).multiplyScalar(R + 0.75);
  const items = [
    ...CV.education.filter(s => s.place.startsWith(c.key)).map(s => [s.school.replace(/ \(.*\)/, ''), s.degree, s.dates]),
    ...CV.experience.filter(j => j.place.startsWith(c.key)).map(j => [j.org.replace(' NV/SA', ''), j.role, j.dates])
  ];
  return { ...c, q, g, ring, head, label, items, seen: false, s: 0, v: 0 };
});

// ---------- Noms des capitales et des mers, posés sur le globe (toujours tournés vers l'écran) ----------
const CAPITALS = [
  ['London', 51.51, -0.13], ['Amsterdam', 52.37, 4.9], ['Berlin', 52.52, 13.4], ['Madrid', 40.42, -3.7], ['Lisbon', 38.72, -9.14],
  ['Rome', 41.9, 12.5], ['Bern', 46.95, 7.45], ['Vienna', 48.21, 16.37], ['Warsaw', 52.23, 21.01], ['Prague', 50.08, 14.44],
  ['Stockholm', 59.33, 18.07], ['Oslo', 59.91, 10.75], ['Copenhagen', 55.68, 12.57], ['Helsinki', 60.17, 24.94], ['Dublin', 53.35, -6.26],
  ['Athens', 37.98, 23.73], ['Moscow', 55.76, 37.62], ['Kyiv', 50.45, 30.52], ['Ankara', 39.93, 32.86], ['Reykjavik', 64.15, -21.94],
  ['Cairo', 30.04, 31.24], ['Rabat', 34.02, -6.84], ['Algiers', 36.75, 3.06], ['Tunis', 36.81, 10.18], ['Dakar', 14.72, -17.47],
  ['Abuja', 9.08, 7.4], ['Nairobi', -1.29, 36.82], ['Addis Ababa', 9.03, 38.74], ['Kinshasa', -4.44, 15.27], ['Pretoria', -25.75, 28.19],
  ['Riyadh', 24.71, 46.68], ['Tehran', 35.69, 51.39], ['Islamabad', 33.68, 73.05], ['New Delhi', 28.61, 77.21], ['Beijing', 39.9, 116.4],
  ['Tokyo', 35.68, 139.69], ['Seoul', 37.57, 126.98], ['Bangkok', 13.76, 100.5], ['Hanoi', 21.03, 105.85], ['Jakarta', -6.21, 106.85],
  ['Manila', 14.6, 120.98], ['Ulaanbaatar', 47.89, 106.91], ['Canberra', -35.28, 149.13], ['Wellington', -41.29, 174.78],
  ['Washington, D.C.', 38.9, -77.04], ['Ottawa', 45.42, -75.7], ['Mexico City', 19.43, -99.13], ['Havana', 23.11, -82.37],
  ['Bogotá', 4.71, -74.07], ['Caracas', 10.48, -66.9], ['Lima', -12.05, -77.04], ['Brasília', -15.79, -47.88],
  ['Buenos Aires', -34.6, -58.38], ['Santiago', -33.45, -70.67]
];
const SEAS = [
  ['ATLANTIC OCEAN', 30, -40, 3], ['ATLANTIC OCEAN', -20, -15, 3], ['PACIFIC OCEAN', 15, -140, 3], ['PACIFIC OCEAN', -25, -120, 3],
  ['PACIFIC OCEAN', 30, 165, 3], ['INDIAN OCEAN', -20, 80, 3], ['ARCTIC OCEAN', 80, 0, 3], ['SOUTHERN OCEAN', -60, 60, 3],
  ['Mediterranean Sea', 35.5, 18, 2], ['North Sea', 56, 3, 2], ['Caribbean Sea', 15, -75, 2], ['Gulf of Mexico', 25, -90, 2],
  ['Arabian Sea', 15, 63, 2], ['Bay of Bengal', 14, 88, 2], ['South China Sea', 14, 114, 2], ['Sea of Japan', 40, 134, 2],
  ['Coral Sea', -17, 155, 2], ['Tasman Sea', -40, 162, 2], ['Bering Sea', 58, -178, 2], ['Gulf of Guinea', 1, 3, 2],
  ['Red Sea', 20, 38.5, 1], ['Philippine Sea', 20, 132, 2]
];
const names = [];
function nameSprite(text, lat, lon, kind) {
  const sea = kind > 0 && kind < 4, c = document.createElement('canvas');
  if (kind === 5 && text.length > 16) text = text.replace('Republic', 'Rep.').replace('Democratic', 'Dem.'); c.width = 512; c.height = 160;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (sea) {
    g.font = `italic ${kind === 3 ? 'bold ' : ''}46px "Istok Web", "Segoe UI", sans-serif`;
    if ('letterSpacing' in g) g.letterSpacing = kind === 3 ? '8px' : '2px';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,60,150,.55)'; g.strokeText(text, 256, 80, 500);
    g.fillStyle = '#eafcff'; g.fillText(text, 256, 80, 500);
  } else if (kind === 5) {   // pays : grandes capitales blanches, contour vert foncé
    g.font = 'bold 50px "Varela Round", "Segoe UI", sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '5px';
    g.lineWidth = 10; g.strokeStyle = 'rgba(0,70,40,.75)'; g.strokeText(text.toUpperCase(), 256, 80, 500);
    g.fillStyle = '#ffffff'; g.fillText(text.toUpperCase(), 256, 80, 500);
  } else if (kind === 4) {   // État : petites capitales, sans point
    g.font = 'bold 40px "Varela Round", "Segoe UI", sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    g.lineWidth = 7; g.strokeStyle = 'rgba(40,20,110,.55)'; g.strokeText(text.toUpperCase(), 256, 80, 500);
    g.fillStyle = '#fff6c8'; g.fillText(text.toUpperCase(), 256, 80, 500);
  } else {
    g.font = 'bold 46px "Varela Round", "Segoe UI", sans-serif';
    g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(text, 256, 62, 500);
    g.fillStyle = '#053a70'; g.fillText(text, 256, 62, 500);
    g.beginPath(); g.arc(256, 130, 13, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(256, 130, 8, 0, 7); g.fillStyle = '#ff3b5c'; g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const w = [0.6, 1.1, 1.5, 2.6, 0.75, 1.4][kind]; sp.scale.set(w, w * 160 / 512, 1);
  if (kind === 0) sp.center.set(0.5, 30 / 160);   // le point rouge tombe pile sur la ville
  sp.renderOrder = 2; fs.add(sp);
  names.push({ sp, kind, q: latlon(lat, lon), lat, lon, far: [7, 11, 14, 30, 8, 13][kind], lift: kind === 5 ? 0.32 : kind ? 0.03 : 0.04 });
}
CAPITALS.forEach(([n, la, lo]) => nameSprite(n, la, lo, 0));
SEAS.forEach(([n, la, lo, k]) => nameSprite(n, la, lo, k));
US_STATES.forEach(st => nameSprite(st.n, st.y, st.x, 4));
COUNTRIES.forEach(c => nameSprite(c.n, c.y, c.x, 5));   // nom du pays au centre du pays
const placeNames = () => names.forEach(o => o.sp.position.copy(o.q).multiplyScalar(R + heightAt(o.lat, o.lon) + o.lift));

// ---------- Grande flèche verte en 3D qui flotte devant l'avion et pointe vers la prochaine destination ----------
const arrow3 = (() => {
  const sh = new THREE.Shape([[0, 0.55], [0.42, 0.08], [0.17, 0.08], [0.17, -0.45], [-0.17, -0.45], [-0.17, 0.08], [-0.42, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 });
  geo.rotateX(Math.PI / 2); geo.translate(0, 0.15, 0);   // à plat, pointe vers +z local
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C(0x2bd61a), emissiveIntensity: 0.35 }));
  const g = new THREE.Group(); g.add(m); g.visible = false; fs.add(g); return g;
})();

// ---------- Minimap : planisphère en haut à droite ----------
const mapEl = $('flMap'), mg = mapEl.getContext('2d'), MW = mapEl.width, MH = mapEl.height;
const mapBase = (() => {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d');
  const sea = g.createLinearGradient(0, 0, 0, MH); sea.addColorStop(0, '#5fd0ff'); sea.addColorStop(0.5, '#1a8cf0'); sea.addColorStop(1, '#5fd0ff');
  g.fillStyle = sea; g.fillRect(0, 0, MW, MH);
  const mx = lon => (lon + 180) / 360 * MW, my = lat => (90 - lat) / 180 * MH;
  g.fillStyle = '#5be63a'; g.strokeStyle = '#c8ff9a'; g.lineWidth = 1.5; g.lineJoin = 'round';
  drawCountries(g, mx, my, true); g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,255,255,.75)'; drawCountries(g, mx, my, false);
  g.lineWidth = 0.5; g.strokeStyle = 'rgba(255,255,255,.5)';
  for (const c of US_STATES) for (const r of c.p) { g.beginPath(); for (let i = 0; i < r.length; i += 2) i ? g.lineTo(mx(r[i]), my(r[i + 1])) : g.moveTo(mx(r[i]), my(r[i + 1])); g.closePath(); g.stroke(); }
  // Banquises : bord ondulé, blanc bleuté
  g.fillStyle = '#e4f7ff'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
  [[-74, MH], [84, 0]].forEach(([la, edge]) => {
    g.beginPath(); g.moveTo(0, edge);
    for (let x = 0; x <= MW; x += 8) g.lineTo(x, my(la) + Math.sin(x * 0.07) * 3 + Math.sin(x * 0.023) * 4);
    g.lineTo(MW, edge); g.closePath(); g.fill(); g.stroke();
  });
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
  for (let lo = -150; lo < 180; lo += 30) { g.beginPath(); g.moveTo(mx(lo), 0); g.lineTo(mx(lo), MH); g.stroke(); }
  for (let la = -60; la <= 60; la += 30) { g.beginPath(); g.moveTo(0, my(la)); g.lineTo(MW, my(la)); g.stroke(); }
  return c;
})();
const east = new THREE.Vector3(), north = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function drawMap(t, next) {
  const mx = lon => (lon + 180) / 360 * MW, my = lat => (90 - lat) / 180 * MH;
  mg.drawImage(mapBase, 0, 0);
  for (const c of CITIES) {
    const x = mx(c.lon), y = my(c.lat), pulse = c === next ? 1 + 0.5 * Math.sin(t * 6) : 1;
    if (c === next) { mg.beginPath(); mg.arc(x, y, 11 * pulse, 0, 7); mg.strokeStyle = 'rgba(62,232,26,.9)'; mg.lineWidth = 3; mg.stroke(); }
    mg.beginPath(); mg.arc(x, y, 6, 0, 7); mg.fillStyle = c.seen ? '#fff' : '#' + c.col.toString(16).padStart(6, '0'); mg.fill();
    mg.lineWidth = 2; mg.strokeStyle = c.seen ? '#3ee81a' : '#fff'; mg.stroke();
  }
  // Avion : position et cap (0 = nord, sens horaire)
  const lat = THREE.MathUtils.radToDeg(Math.asin(clamp(F.p.y, -1, 1))), lon = THREE.MathUtils.radToDeg(Math.atan2(-F.p.z, F.p.x));
  east.crossVectors(UP, F.p).normalize(); north.crossVectors(F.p, east);
  const hd = Math.atan2(F.h.dot(east), F.h.dot(north));
  mg.save(); mg.translate(mx(lon), my(lat)); mg.rotate(hd);
  mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath();
  mg.fillStyle = '#ffd21e'; mg.fill(); mg.lineWidth = 2.5; mg.strokeStyle = '#7a4a00'; mg.stroke(); mg.restore();
}

// ---------- Traînées de condensation (points doux qui grossissent et s'effacent) ----------
const TN = 400;
const trail = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 3), 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(TN), 1));
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(TN), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 400 } }, transparent: true, depthWrite: false,
    vertexShader: 'uniform float scale; attribute float alpha; attribute float size; varying float vA; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, vA * smoothstep(0.5, 0.05, d)); }'
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; fs.add(pts);
  return { g, m, life: new Float32Array(TN), next: 0, acc: 0 };
})();
function emitTrail(p) {
  const i = trail.next; trail.next = (i + 1) % TN;
  trail.g.attributes.position.setXYZ(i, p.x, p.y, p.z); trail.life[i] = 1;
}
function updateTrails(dt) {
  const a = trail.g.attributes.alpha, sz = trail.g.attributes.size;
  for (let i = 0; i < TN; i++) {
    const l = trail.life[i] = Math.max(0, trail.life[i] - dt * 0.9);
    a.array[i] = l * 0.9; sz.array[i] = 0.007 + (1 - l) * 0.02;   // à l'échelle du petit avion
  }
  a.needsUpdate = sz.needsUpdate = trail.g.attributes.position.needsUpdate = true;
  trail.m.uniforms.scale.value = renderer.domElement.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}

// ---------- Moteur à hélice : grondement grave, battement des pales, souffle du vent ----------
let eng = null;
function engine() {
  const o = audioOut(); if (!o) return null;
  if (eng) return eng;
  const { ac, out } = o, mk = (type, f) => { const x = ac.createOscillator(); x.type = type; x.frequency.value = f; x.start(); return x; };
  const g = ac.createGain(); g.gain.value = 0; g.connect(out);
  // Moteur : deux ondes désaccordées, filtrées, hachées par l'hélice
  const o1 = mk('sawtooth', 52), o2 = mk('square', 105), sub = mk('sine', 26);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 2;
  const chop = ac.createGain(); chop.gain.value = 0.6;
  const lfo = mk('sine', 30), depth = ac.createGain(); depth.gain.value = 0.35; lfo.connect(depth); depth.connect(chop.gain);
  const m1 = ac.createGain(); m1.gain.value = 0.5; const m2 = ac.createGain(); m2.gain.value = 0.18; const m3 = ac.createGain(); m3.gain.value = 0.7;
  o1.connect(m1); o2.connect(m2); sub.connect(m3); m1.connect(lp); m2.connect(lp); m3.connect(chop); lp.connect(chop); chop.connect(g);
  // Vent : bruit blanc en boucle, filtré en passe-bande
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(); ns.buffer = buf; ns.loop = true; ns.start();
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
  const wind = ac.createGain(); wind.gain.value = 0; ns.connect(bp); bp.connect(wind); wind.connect(g);
  return (eng = { ac, g, o1, o2, sub, lfo, lp, wind, bp });
}
function setEngine(on, k, turbo, bank) {
  const e = engine(); if (!e) return;
  const t = e.ac.currentTime, f = 48 + k * 40 + (turbo ? 18 : 0);   // régime moteur
  e.g.gain.setTargetAtTime(on ? 0.11 : 0, t, on ? 0.3 : 0.15);
  e.o1.frequency.setTargetAtTime(f, t, 0.25); e.o2.frequency.setTargetAtTime(f * 2.02, t, 0.25); e.sub.frequency.setTargetAtTime(f / 2, t, 0.25);
  e.lfo.frequency.setTargetAtTime(f * 0.55, t, 0.25);   // battement des pales
  e.lp.frequency.setTargetAtTime(500 + k * 900 + (turbo ? 700 : 0), t, 0.3);
  e.wind.gain.setTargetAtTime(on ? 0.05 + k * 0.25 + (turbo ? 0.3 : 0) + Math.abs(bank) * 0.15 : 0, t, 0.3);
  e.bp.frequency.setTargetAtTime(700 + k * 900 + (turbo ? 600 : 0), t, 0.3);
}

// ---------- Fiche du pays survolé (en bas à droite) : nom, continent, population, superficie, capitale, PIB ----------
const rad = THREE.MathUtils.degToRad;
const prep = list => list.map(c => {
  let area = 0;
  const rings = c.p.map(r => {
    let x0 = 180, x1 = -180, y0 = 90, y1 = -90, sum = 0;
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]);
      sum += rad(r[j] - r[i]) * (2 + Math.sin(rad(r[i + 1])) + Math.sin(rad(r[j + 1])));   // aire sphérique d'un polygone
    }
    area += Math.abs(sum) * 6371 * 6371 / 2;
    return { r, x0, x1, y0, y1 };
  });
  return { ...c, rings, area };
});
const inRing = (lon, lat, r) => {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const zoneAtLL = (list, lat, lon) => list.find(c => c.rings.some(g => lon >= g.x0 && lon <= g.x1 && lat >= g.y0 && lat <= g.y1 && inRing(lon, lat, g.r)));
const NATIONS = prep(COUNTRIES), STATES = prep(US_STATES);
// Capitales connues : celles de la liste des noms affichés sur le globe, rattachées au pays qui les contient
for (const [n, la, lo] of CAPITALS) { const c = zoneAtLL(NATIONS, la, lo); if (c && !c.capital) c.capital = n; }
for (const c of NATIONS) c.capital ||= { FRA: 'Paris', BEL: 'Brussels' }[c.a];   // villes du parcours, absentes de la liste
const fmtPop = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : n.toLocaleString('en-US');
const fmtMoney = m => m >= 1e6 ? '$' + (m / 1e6).toFixed(1) + ' trillion' : m >= 1e3 ? '$' + Math.round(m / 1e3) + ' billion' : '$' + m + ' million';
const fmtArea = a => '≈ ' + (a >= 1e5 ? Math.round(a / 1e3) * 1e3 : a >= 1e3 ? Math.round(a / 100) * 100 : Math.round(a)).toLocaleString('en-US') + ' km²';
let here = { c: null, st: null }, hereT = 0;
function updateCountry(dt) {
  if ((hereT -= dt) > 0 || !heights) return;
  hereT = 0.25;
  const lat = THREE.MathUtils.radToDeg(Math.asin(clamp(F.p.y, -1, 1))), lon = THREE.MathUtils.radToDeg(Math.atan2(-F.p.z, F.p.x));
  const c = zoneAtLL(NATIONS, lat, lon), st = c && c.a === 'USA' ? zoneAtLL(STATES, lat, lon) : null;
  if (c === here.c && st === here.st) return;
  here = { c, st };
  const el = $('flCountry');
  if (!c) { el.hidden = true; return; }
  const row = (k, v) => v ? `<div class="row"><span>${k}</span><strong>${v}</strong></div>` : '';
  el.innerHTML = (st ? `<h3>${st.n}</h3><p class="sub">State of the ${c.l}</p>` : `<h3>${c.n}</h3>${c.l !== c.n ? `<p class="sub">${c.l}</p>` : ''}`) +
    row('Region', [c.s, c.c].filter((v, i, a) => v && a.indexOf(v) === i).join(' · ')) +
    row('Capital', c.capital || '') +
    row('Must-see', st ? STATE_SIGHTS[st.a] : COUNTRY_SIGHTS[c.a]) +
    row(st ? 'Country population' : 'Population', c.pop ? `${fmtPop(c.pop)}${c.py ? ` (${c.py})` : ''}` : '') +
    row(st ? 'State area' : 'Area', fmtArea(st ? st.area : c.area)) +
    row('GDP', c.gdp ? fmtMoney(c.gdp) : '') +
    ((st ? STATE_FACTS[st.a] : COUNTRY_FACTS[c.a]) ? `<p class="fact"><span>Did you know?</span> ${st ? STATE_FACTS[st.a] : COUNTRY_FACTS[c.a]}</p>` : '');
  el.hidden = false;
}

// ---------- Avion et état du vol ----------
const plane = makePlane(); plane.scale.setScalar(0.02); fs.add(plane);
// Caméras au choix (fenêtre « How to play ») : distance, inclinaison (0 = à la verticale), décalage autour de l'avion
export const CAMS = { base: [1.3, 0.95, -0.5], behind: [0.75, 1.2, 0], top: [3.4, 0, 0] };
const camPreset = () => { let k = 'base'; try { k = localStorage.getItem('planeCam') || k; } catch (e) { /* stockage indisponible */ } return CAMS[k] || CAMS.base; };
const [CAM_H, CAM_TILT, CAM_YAW] = CAMS.base;   // par défaut : caméra inclinée, un peu à droite de l'avion, l'horizon en haut
const SPD = 10 / R;   // vitesses angulaires : même vitesse au sol qu'avant, donc des trajets bien plus longs
const F = { alt: ALT, altT: ALT, cyaw: CAM_YAW, ctilt: CAM_TILT, cdist: CAM_H, on: false, p: new THREE.Vector3(), h: new THREE.Vector3(), speed: 0.04 * SPD, cruise: 0.04 * SPD, showNames: true, bank: 0, back: null, near: null };
export const isFlightOn = () => F.on;
export const isFlightReady = () => !!heights;   // Terre prête : le compte à rebours peut commencer
const tmp = new THREE.Vector3(), right = new THREE.Vector3(), m4 = new THREE.Matrix4(), camAim = new THREE.Vector3();

export function enterFlight(back) {
  rush = true; buildEarth();
  trail.life.fill(0);
  F.on = true; F.back = back; F.near = null; F.speed = F.cruise = 0.04 * SPD; [F.cdist, F.ctilt, F.cyaw] = camPreset(); F.snapCam = true;
  CITIES.forEach(c => { c.seen = false; c.s = c.v = 0; c.label.visible = false; });
  // Départ juste au sud de Paris, cap au nord
  F.p.copy(latlon(44, 1)); F.h.copy(latlon(50, 1)).sub(tmp.copy(F.p).multiplyScalar(F.p.dot(latlon(50, 1)))).normalize();
  camera.fov = 50; camera.near = 0.3; camera.updateProjectionMatrix(); setPointScale();
  F.alt = F.altT = ALT; F.pitch = 0;
  camera.position.copy(F.p).multiplyScalar(R + ALT + CAM_H);
  $('flightUI').hidden = false; document.body.classList.add('flight'); updateHud();
  bloop(200, 700, 0.08, 0.5);
}
export function exitFlight() {
  F.on = false; setEngine(false, 0, false, 0);
  camera.up.set(0, 1, 0); camera.fov = rig.fov; camera.near = 0.25; camera.updateProjectionMatrix(); setPointScale();
  $('flightUI').hidden = true; document.body.classList.remove('flight');
  $('flCountry').hidden = true; here = { c: null, st: null };
  if (F.back) { P.pos.set(F.back.x, F.back.y, F.back.z); P.face = F.back.face; rig.yaw = P.face + Math.PI; rig.pitch = 0.24; snapCamera(P.pos); }
  bloop(700, 200, 0.06, 0.3);
}
$('flLeave').addEventListener('click', () => { if (F.on) exitFlight(); });
// ---------- Compteur de vitesse analogique : arc de 240°, 0 → 2 500 km/h, zone rouge au-delà de 2 000 ----------
{
  const pt = (v, r) => { const a = THREE.MathUtils.degToRad(-210 + v / 2500 * 240); return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r]; };
  const arc = (v0, v1, r) => { const [x0, y0] = pt(v0, r), [x1, y1] = pt(v1, r); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${(v1 - v0) / 2500 * 240 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  let ticks = '';
  for (let v = 0; v <= 2500; v += 125) {
    const major = v % 250 === 0, [x0, y0] = pt(v, major ? 70 : 74), [x1, y1] = pt(v, 80);
    ticks += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${v >= 2000 ? '#ff4040' : '#e8edf2'}" stroke-width="${major ? 2.4 : 1.2}"/>`;
    if (v % 500 === 0) { const [tx, ty] = pt(v, 58); ticks += `<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}">${v / 100}</text>`; }
  }
  $('flDial').innerHTML = `
    <defs><radialGradient id="dialG" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#2b3138"/><stop offset="1" stop-color="#0b0e12"/></radialGradient>
      <linearGradient id="bezG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".5" stop-color="#8a96a3"/><stop offset="1" stop-color="#dfe5ea"/></linearGradient></defs>
    <circle cx="100" cy="100" r="96" fill="url(#bezG)"/><circle cx="100" cy="100" r="90" fill="url(#dialG)"/>
    <path d="${arc(2000, 2500, 77)}" stroke="#ff2a2a" stroke-width="6" fill="none" opacity=".85"/>
    <g class="ticks">${ticks}</g>
    <text x="100" y="72" class="unit">km/h ×100</text>
    <g id="flNeedle" transform="rotate(-120 100 100)"><path d="M98 104 L100 26 L102 104 Z" fill="#ff3b30"/><circle cx="100" cy="100" r="7" fill="#1a1f24" stroke="#c9d2da" stroke-width="2"/></g>
    <rect x="70" y="118" width="60" height="20" rx="4" fill="#05080a" stroke="#3a444d"/>
    <text id="flSpeed" x="100" y="133" class="digits">0300</text>`;
}
// Bouton : afficher ou masquer la flèche 3D (affichée par défaut, choix mémorisé)
F.showArrow = (() => { try { return localStorage.getItem('planeArrow') !== '0'; } catch (e) { return true; } })();
const syncArrowBtn = () => { const b = $('flArrowBtn'); b.textContent = `Arrow · ${F.showArrow ? 'On' : 'Off'}`; b.setAttribute('aria-pressed', F.showArrow); };
syncArrowBtn();
$('flArrowBtn').addEventListener('click', e => {
  F.showArrow = !F.showArrow; syncArrowBtn(); e.currentTarget.blur();
  try { localStorage.setItem('planeArrow', F.showArrow ? '1' : '0'); } catch (e2) { /* stockage indisponible */ }
});
// Bouton : afficher ou masquer les noms des pays (affichés par défaut)
$('flNames').addEventListener('click', e => {
  F.showNames = !F.showNames;
  e.currentTarget.textContent = `Names · ${F.showNames ? "On" : "Off"}`; e.currentTarget.setAttribute('aria-pressed', F.showNames); e.currentTarget.blur();
});

function updateHud() {
  const seen = CITIES.filter(c => c.seen).length;
  $('flCount').textContent = seen === CITIES.length ? 'Tour complete! ✓' : `${seen}/${CITIES.length} places`;
  const card = $('flCard');
  if (F.near) {
    card.hidden = false;
    card.innerHTML = `<h3>${F.near.name}</h3>` + F.near.items.map(([a, b, d]) => `<p><strong>${a}</strong> · ${b}<br><span>${d}</span></p>`).join('');
  } else card.hidden = true;
}

export function updateFlight(dt, t, mv) {
  // Écran de chargement tant que la Terre se prépare
  const ld = $('flLoad');
  if (!heights) { ld.hidden = false; $('flLoadBar').style.width = `${Math.round(buildP * 100)}%`; $('flLoadPct').textContent = `${Math.round(buildP * 100)}%`; }
  else if (!ld.hidden) ld.hidden = true;
  const steer = clamp(-mv.ix, -1, 1);   // A/D (les flèches servent à la caméra)
  const thr = clamp(mv.iy, -1, 1);
  const turbo = mv.sprint;   // Shift : super vitesse
  // W / S règlent la vitesse de croisière (elle reste quand on relâche), de presque à l'arrêt à rapide
  F.cruise = clamp(F.cruise + thr * 0.035 * SPD * dt, 0.002 * SPD, 0.09 * SPD);
  F.speed += ((turbo ? 0.32 * SPD : F.cruise) - F.speed) * damp(turbo ? 1.2 : 3, dt);
  const fovT = turbo ? 64 : 50;
  if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * damp(3, dt); camera.updateProjectionMatrix(); }
  // Virage autour de la verticale locale, puis avance le long d'un grand cercle
  F.h.applyAxisAngle(F.p, steer * 0.9 * dt);
  tmp.crossVectors(F.p, F.h).normalize();
  F.p.applyAxisAngle(tmp, F.speed * dt); F.h.applyAxisAngle(tmp, F.speed * dt);
  F.h.addScaledVector(F.p, -F.p.dot(F.h)).normalize();
  F.bank += (-steer * 0.55 - F.bank) * damp(4, dt);

  right.crossVectors(F.h, F.p);
  // Altitude : E monte, Q descend ; jamais sous le relief survolé
  F.altT = clamp(F.altT + ((keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * 0.35 * dt, 0.12, 2.2);
  const ground = heightAt(THREE.MathUtils.radToDeg(Math.asin(clamp(F.p.y, -1, 1))), THREE.MathUtils.radToDeg(Math.atan2(-F.p.z, F.p.x))) + 0.08;
  const alt0 = F.alt;
  F.alt += (Math.max(F.altT, ground) - F.alt) * damp(3, dt);
  // Tangage : le nez se lève quand on monte, plonge quand on descend (selon la vitesse verticale)
  F.pitch = (F.pitch || 0) + (clamp(-(F.alt - alt0) / Math.max(dt, 1e-3) * 1.1, -0.5, 0.5) - (F.pitch || 0)) * damp(5, dt);
  plane.position.copy(F.p).multiplyScalar(R + F.alt + Math.sin(t * 1.7) * 0.02);
  m4.makeBasis(tmp.copy(right).negate(), F.p, F.h); plane.quaternion.setFromRotationMatrix(m4);
  plane.rotateX(F.pitch); plane.rotateZ(F.bank);
  plane.userData.prop.rotation.z += dt * 40;
  // Traînées blanches au bout des ailes : en virage serré et en super vitesse
  plane.updateMatrixWorld();
  const tw = clamp((Math.abs(F.bank) - 0.12) * 3, 0, 1) + (turbo ? 0.8 : 0);
  trail.acc += tw * 70 * dt;
  while (trail.acc >= 1) { trail.acc -= 1; for (const tip of plane.userData.tips) emitTrail(tmp.copy(tip).applyMatrix4(plane.matrixWorld)); }
  updateTrails(dt);
  setEngine(true, clamp((F.speed / SPD - 0.02) / 0.3, 0, 1), turbo, F.bank);

  // Caméra libre autour de l'avion : glisser pour tourner / incliner, molette pour zoomer (à la verticale par défaut)
  // Flèches : ←/→ tournent autour de l'avion, ↑ incline vers l'horizon, ↓ revient à la verticale
  F.cyaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 1.8 * dt - input.camDX * 0.006;
  F.ctilt = clamp(F.ctilt + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.1 * dt + input.camDY * 0.004, 0, 1.25);
  F.cdist = clamp(F.cdist * Math.exp(input.wheel * 0.0015), 0.6, 16);
  const back = camAim.copy(F.h).multiplyScalar(Math.cos(F.cyaw)).addScaledVector(right, Math.sin(F.cyaw));   // « avant » vu par la caméra
  const want = tmp.copy(F.p).multiplyScalar(Math.cos(F.ctilt)).addScaledVector(back, -Math.sin(F.ctilt)).multiplyScalar(F.cdist).add(plane.position);
  if (F.snapCam) { camera.position.copy(want); F.snapCam = false; } else camera.position.lerp(want, damp(7, dt));   // au départ : directement en place
  camera.up.copy(back).multiplyScalar(Math.cos(F.ctilt)).addScaledVector(F.p, Math.sin(F.ctilt)).normalize();
  camera.lookAt(plane.position);
  key.position.copy(F.p).multiplyScalar(R * 3).addScaledVector(right, -R * 2).addScaledVector(F.h, R); key.target.position.set(0, 0, 0);   // soleil rasant de côté : les reliefs ressortent

  // Villes : on les « visite » en passant au-dessus ; flèche vers la prochaine
  let near = null, next = null, nd = Infinity, show = null, sd = 0.2;
  for (const c of CITIES) { const a = F.p.angleTo(c.q); if (a < sd) { sd = a; show = c; } }   // une seule étiquette : la plus proche
  const busy = CITIES.some(c => c !== show && c.s > 0);
  for (const c of CITIES) {
    const a = F.p.angleTo(c.q);
    if (a < 0.05) { near = c; if (!c.seen) { c.seen = true; tone([523, 659, 784], 'sine', 0.08, 0.5, 0.08); } }
    if (!c.seen && a < nd) { nd = a; next = c; }
    const k = popSpring(c, c === show && !busy, dt);
    c.label.visible = k > 0.01;
    if (c.label.visible) { c.label.scale.setScalar(1.1 * k); c.label.quaternion.copy(camera.quaternion); }
    const pulse = (t * 0.8 + c.lat) % 1;
    c.ring.scale.setScalar(1 + pulse * 1.5); c.ring.material.opacity = 0.8 * (1 - pulse);
    c.head.material.color.set(C(c.seen ? 0xffffff : c.col));
  }
  if (near !== F.near) { F.near = near; updateHud(); }
  const arrow = $('flArrow');
  if (next) {
    tmp.copy(next.q).addScaledVector(F.p, -F.p.dot(next.q)).normalize();
    const ang = Math.atan2(tmp.dot(right), tmp.dot(F.h));
    arrow.style.transform = `rotate(${THREE.MathUtils.radToDeg(ang) - 90}deg)`;
    $('flNext').textContent = !heights ? 'Generating the Earth…' : `Next: ${next.name} · ${Math.round(nd * 6371).toLocaleString('en-US')} km`;
    arrow.hidden = !heights;
    // Flèche 3D : à plat au-dessus du sol, un peu devant l'avion, dans la direction de la ville
    const bob = 0.03 * Math.sin(t * 3);
    arrow3.position.copy(plane.position).addScaledVector(F.p, 0.06 + bob).addScaledVector(tmp, 0.22);
    m4.makeBasis(east.crossVectors(F.p, tmp), F.p, tmp); arrow3.quaternion.setFromRotationMatrix(m4);
    arrow3.scale.setScalar(0.14 * (1 + 0.06 * Math.sin(t * 5))); arrow3.visible = F.showArrow;
  } else { $('flNext').textContent = 'Every place visited'; arrow.hidden = true; arrow3.visible = false; }
  // Noms : fondus avec la distance pour ne pas encombrer quand on regarde loin
  for (const o of names) { const d = o.sp.position.distanceTo(camera.position); o.sp.material.opacity = clamp((o.far - d) / 2, 0, 1); o.sp.visible = o.sp.material.opacity > 0.01 && (o.kind !== 5 || F.showNames); }
  drawMap(t, next);
  updateCountry(dt);
  // Compteur : vitesse « de jeu » (croisière = 300 km/h) et position
  if ((F.gaugeT = (F.gaugeT || 0) - dt) <= 0) {
    F.gaugeT = 0.1;
    const la = THREE.MathUtils.radToDeg(Math.asin(clamp(F.p.y, -1, 1))), lo = THREE.MathUtils.radToDeg(Math.atan2(-F.p.z, F.p.x));
    const kmh = F.speed / (0.04 * SPD) * 300;
    $('flSpeed').textContent = String(Math.round(kmh)).padStart(4, '0');
    $('flNeedle').setAttribute('transform', `rotate(${-120 + clamp(kmh / 2500, 0, 1.04) * 240} 100 100)`);
    $('flLat').textContent = `${la >= 0 ? 'N' : 'S'} ${Math.abs(la).toFixed(4).padStart(7, '0')}°`;
    $('flLon').textContent = `${lo >= 0 ? 'E' : 'W'} ${Math.abs(lo).toFixed(4).padStart(8, '0')}°`;
    $('flAlt').textContent = `ALT ${String(Math.round(F.alt * 3000)).padStart(5, '0')} m`;
  }
  if (CITIES.every(c => c.seen) && !F.done) { F.done = true; updateHud(); }
  if (!CITIES.every(c => c.seen)) F.done = false;
  return F.speed / SPD;
}

export const renderFlight = () => renderer.render(fs, camera);
