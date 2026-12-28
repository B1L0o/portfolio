// Accessoires de Lumo : casquette trucker blanche portée à l'envers, lunettes de soleil enveloppantes irisées
// (repère de la tête : avant en +z, rayon ≈ 0,5)
import { THREE } from './core.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); return t; };

// ---------- Casquette ----------
function cap() {
  const g = new THREE.Group();
  const r = 0.555, TH = 1.5;   // rayon de la calotte, angle du bord (depuis le sommet)
  const fabric = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.6 });
  // Filet trucker : trous ronds découpés dans la toile
  const mesh = canvas(128, 128, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000';
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 16 + 8 + (j % 2) * 8, j * 16 + 8, 5, 0, 7); x.fill(); }
  });
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.repeat.set(10, 5);
  const meshMat = new THREE.MeshStandardMaterial({ color: 0xf6f9fb, roughness: 0.8, alphaMap: mesh, alphaTest: 0.5, side: THREE.DoubleSide });
  const crown = new THREE.Group(); crown.scale.set(1, 0.78, 1); g.add(crown);
  // Devant structuré (vers -z, la casquette est à l'envers) et arrière en filet (vers le front de Lumo)
  const FRONT = 3 * Math.PI / 2, W = 1.2;
  crown.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 20, FRONT - W, W * 2, 0, TH), fabric));
  crown.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 20, FRONT + W, Math.PI * 2 - W * 2, 0, TH), meshMat));
  // Fond de calotte (on ne voit pas à travers la tête par le filet)
  const inner = new THREE.Mesh(new THREE.SphereGeometry(r - 0.02, 32, 12, 0, Math.PI * 2, 0, TH), new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.9, side: THREE.BackSide })); crown.add(inner);
  // Coutures des six panneaux : trois demi-cercles qui se croisent au sommet
  const P = (phi, th, rr = r + 0.004) => new THREE.Vector3(-rr * Math.cos(phi) * Math.sin(th), rr * Math.cos(th), rr * Math.sin(phi) * Math.sin(th));
  for (let k = 0; k < 3; k++) {
    const phi = FRONT + k * Math.PI / 3, pts = [];
    for (let i = -20; i <= 20; i++) { const th = i / 20 * TH; pts.push(P(th < 0 ? phi + Math.PI : phi, Math.abs(th))); }
    crown.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.007, 6), seamMat));
  }
  // Œillets d'aération sur chaque panneau, bouton au sommet
  const eye = new THREE.TorusGeometry(0.022, 0.006, 6, 16), eyeMat = new THREE.MeshStandardMaterial({ color: 0xcfd8de, roughness: 0.4, metalness: 0.3 });
  for (let k = 0; k < 6; k++) { const e = new THREE.Mesh(eye, eyeMat), p = P(FRONT + Math.PI / 6 + k * Math.PI / 3, 0.62); e.position.copy(p); e.lookAt(p.clone().multiplyScalar(2)); crown.add(e); }
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 8), fabric); btn.scale.y = 0.45; btn.position.y = r; crown.add(btn);
  // Liseré du bord et sangle réglable avec boucle (au-dessus du front, puisque la casquette est à l'envers)
  const by = r * Math.cos(TH) * 0.78, br = r * Math.sin(TH);
  const band = new THREE.Mesh(new THREE.TorusGeometry(br, 0.014, 8, 64), seamMat); band.rotation.x = Math.PI / 2; band.position.y = by; g.add(band);
  const sp = []; for (let k = 0; k <= 12; k++) { const a = -0.35 + k / 12 * 0.7; sp.push(new THREE.Vector3(Math.sin(a) * (br + 0.012), by + 0.04, Math.cos(a) * (br + 0.012))); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 24, 0.02, 6), fabric));
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.02), new THREE.MeshStandardMaterial({ color: 0xc9d3da, metalness: 0.8, roughness: 0.2 }));
  buckle.position.set(0.12, by + 0.04, br + 0.02); buckle.rotation.y = 0.22; g.add(buckle);
  // Visière incurvée (vers -z), avec un bord épais
  const NU = 28, NV = 10, pos = [], idx = [], edge = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU * 2 - 1, v = j / NV, a = FRONT + u * 1.05;
    const ix = -br * Math.cos(a), iz = br * Math.sin(a), L = 0.4 * Math.sqrt(1 - 0.8 * u * u);
    const x = ix * (1 - v * 0.25), z = iz - L * v, y = by - 0.02 - 0.13 * u * u * v - 0.06 * v;
    pos.push(x, y, z); if (j === NV) edge.push(new THREE.Vector3(x, y, z));
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
  g.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide })));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 48, 0.016, 8), fabric));
  // Coutures parallèles sur la visière
  [0.4, 0.8].forEach(f => {
    const pts = []; for (let i = 0; i <= NU; i++) { const p = new THREE.Vector3().fromArray(pos, ((Math.round(f * NV)) * (NU + 1) + i) * 3); p.y += 0.003; pts.push(p); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0025, 4), seamMat));
  });
  g.position.y = 0.08; g.rotation.x = -0.1;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- Lunettes enveloppantes ----------
// Tout est dessiné à plat en (s, y) — s = longueur d'arc autour de la tête — puis enroulé sur une sphère de rayon R
const S = 0.52, Y0 = -0.14, Y1 = 0.18;   // étendue du dessin
const wrap = (s, y, R) => { const a = s / R, b = y / R; return new THREE.Vector3(R * Math.cos(b) * Math.sin(a), R * Math.sin(b), R * Math.cos(b) * Math.cos(a)); };
const LENS = [[0.06, 0.085], [0.18, 0.105], [0.33, 0.11], [0.44, 0.115], [0.455, 0.07], [0.4, 0.0], [0.3, -0.07], [0.19, -0.088], [0.1, -0.062], [0.055, 0.0]];
const lensPts = sd => new THREE.CatmullRomCurve3(LENS.map(([s, y]) => new THREE.Vector3(sd * s, y, 0)), true).getPoints(80);
const BROW = [[-0.5, 0.105], [-0.44, 0.128], [-0.18, 0.122], [-0.06, 0.1], [0, 0.088], [0.06, 0.1], [0.18, 0.122], [0.44, 0.128], [0.5, 0.105]];
const toPx = (s, y, w, h) => [(s + S) / (2 * S) * w, (Y1 - y) / (Y1 - Y0) * h];
function sheet(R, mat) {   // plaque enroulée couvrant tout le dessin
  const geo = new THREE.PlaneGeometry(2 * S, Y1 - Y0, 64, 16), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...wrap(p.getX(i), p.getY(i) + (Y0 + Y1) / 2, R).toArray());
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}
function glasses() {
  const g = new THREE.Group(), W = 1024, Hh = 316;
  const trace = (x, pts) => { x.beginPath(); pts.forEach((v, i) => { const [px, py] = toPx(v.x, v.y, W, Hh); i ? x.lineTo(px, py) : x.moveTo(px, py); }); };
  const px = W / (2 * S);   // pixels par mètre
  // Verres : forme en amande (masque) et reflets irisés bleu → turquoise → violet
  const lensAlpha = canvas(W, Hh, x => { x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#fff'; [-1, 1].forEach(sd => { trace(x, lensPts(sd)); x.closePath(); x.fill(); }); });
  const lensCol = canvas(W, Hh, x => {
    const gr = x.createLinearGradient(0, 0, W * 0.3, Hh); gr.addColorStop(0, '#2d5bff'); gr.addColorStop(0.45, '#14c8d8'); gr.addColorStop(0.8, '#3a8cff'); gr.addColorStop(1, '#8a4cff');
    x.fillStyle = gr; x.fillRect(0, 0, W, Hh);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(W * 0.1, 0); x.lineTo(W * 0.22, 0); x.lineTo(W * 0.12, Hh); x.lineTo(0, Hh); x.fill();   // reflet en biais
    x.beginPath(); x.moveTo(W * 0.62, 0); x.lineTo(W * 0.68, 0); x.lineTo(W * 0.6, Hh); x.lineTo(W * 0.54, Hh); x.fill();
  });
  lensCol.encoding = THREE.sRGBEncoding;
  const lensMat = new THREE.MeshPhysicalMaterial({ map: lensCol, alphaMap: lensAlpha, transparent: true, opacity: 0.95, metalness: 0.55, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.5, side: THREE.DoubleSide, depthWrite: false });
  const lens = sheet(0.548, lensMat); lens.renderOrder = 6; g.add(lens);   // dessinés après la tête gélatineuse (translucide)
  // Monture : contour épais des verres, barre de front et pont, en plastique bleu translucide
  const frameAlpha = canvas(W, Hh, x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.strokeStyle = '#fff'; x.lineJoin = x.lineCap = 'round';
    x.lineWidth = 0.032 * px; [-1, 1].forEach(sd => { trace(x, lensPts(sd)); x.closePath(); x.stroke(); });
    x.lineWidth = 0.04 * px; trace(x, BROW.map(([s, y]) => ({ x: s, y }))); x.stroke();
  });
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x4fb2ff, alphaMap: frameAlpha, transparent: true, depthWrite: false, opacity: 0.82, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, emissive: 0x0a3c90, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  const frame = sheet(0.556, frameMat); frame.renderOrder = 7; g.add(frame);
  // Relief : jonc autour de chaque verre et le long du front
  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x6cc4ff, transparent: true, opacity: 0.9, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.8 });
  [-1, 1].forEach(sd => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lensPts(sd).map(v => wrap(v.x, v.y, 0.562)), true), 120, 0.009, 6, true), rimMat)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(BROW.map(([s, y]) => wrap(s, y + 0.01, 0.562))), 80, 0.011, 6), rimMat));
  // Branches : partent des charnières et longent les côtés de la tête
  [-1, 1].forEach(sd => {
    const pts = []; for (let k = 0; k <= 12; k++) { const a = sd * (0.5 / 0.556 + k / 12 * 0.9); pts.push(new THREE.Vector3(Math.sin(a) * (0.556 + k * 0.003), 0.105 - k * 0.004, Math.cos(a) * (0.556 + k * 0.003))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.014, 6), rimMat));
  });
  g.position.y = -0.065;   // à hauteur des yeux, sous le bord de la casquette
  return g;
}

export function addGear(head) { head.add(cap(), glasses()); }
