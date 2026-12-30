// Couloir des PC rétro et salon lumineux
import { THREE, C, FLOOR, CZ, CX0, CX1, CH, RX1, RZ, RH, HX, HW, HALLS, WHALL, rects, addSeg, addCol, animators } from '../core.js';
import { scene } from '../scene.js';
import { sphereGeo, bowlGeo, whiteGloss, glassMat, bubbleMat, rbox, rrShape } from '../materials.js';
import { box } from './common.js';
import { mergeStatic } from '../merge.js';
import { loadTV, TV } from '../models.js';

// Les intérieurs ne reçoivent pas l'ombre du soleil : éclairage uniforme et propre
const interior = new THREE.Group(); scene.add(interior);
const I = { parent: interior };

const wallWhite = new THREE.MeshPhysicalMaterial({ color: C(0xf4fbff), roughness: 0.15, clearcoat: 1, emissive: C(0xeaf6ff), emissiveIntensity: 0.12 });
const wallMint = new THREE.MeshPhysicalMaterial({ color: C(0xb4f5cf), roughness: 0.15, clearcoat: 1, emissive: C(0x9cf0c0), emissiveIntensity: 0.12 });
const floorMat = new THREE.MeshPhysicalMaterial({ color: C(0xf2f9ff), roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });
const chromeLite = new THREE.MeshPhysicalMaterial({ color: C(0xe4eef6), metalness: 0.7, roughness: 0.12, clearcoat: 1 });
const ledBlue = new THREE.MeshBasicMaterial({ color: C(0x22b8ff) }), ledSky = new THREE.MeshBasicMaterial({ color: C(0x8fe6ff) }), ledGreen = new THREE.MeshBasicMaterial({ color: C(0x6dff7a) });
const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x041030 });
const glassBlue = new THREE.MeshPhysicalMaterial({ color: C(0x7fdcff), transparent: true, opacity: 0.55, roughness: 0.02, clearcoat: 1, envMapIntensity: 2 });
const orange = new THREE.MeshPhysicalMaterial({ color: C(0xff7a1a), roughness: 0.4, clearcoat: 0.4 });

// ---------- PC rétro en plastique translucide, écrans animés ----------
const screenGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0, envMapIntensity: 2.5, depthWrite: false });
const KINDS = ['desk', 'bubbles', 'term', 'logo'];

const SW = 256, SHh = 192, screens = [];
function screenMat(kind, seed) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SHh;
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  if (kind.startsWith('img:')) {
    // Logo fixe sur fond uni, dessiné une fois l'image chargée
    const [file, bg] = kind.slice(4).split('|'), g = c.getContext('2d');
    c.width = SW * 2; c.height = SHh * 2;
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    const im = new Image();
    im.onload = () => {
      const s = Math.min((c.width - 48) / im.width, (c.height - 48) / im.height), w = im.width * s, h = im.height * s;
      g.drawImage(im, (c.width - w) / 2, (c.height - h) / 2, w, h);
      g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 2);
      tex.needsUpdate = true;
    };
    im.src = `assets/logos/${file}`;
    return new THREE.MeshBasicMaterial({ map: tex });
  }
  screens.push({ g: c.getContext('2d'), tex, kind, seed });
  return new THREE.MeshBasicMaterial({ map: tex });
}
function drawScreen(s, t) {
  const g = s.g, k = s.seed;
  if (s.kind === 'desk') {
    // Bureau : ciel, colline, fenêtre, barre des tâches, curseur
    const gr = g.createLinearGradient(0, 0, 0, SHh); gr.addColorStop(0, '#2b8cff'); gr.addColorStop(0.65, '#9fe2ff'); gr.addColorStop(0.66, '#4fd04a'); gr.addColorStop(1, '#2aa83a');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SHh);
    g.fillStyle = '#5fe05a'; g.beginPath(); g.ellipse(80, 150, 140, 40, 0, 0, 7); g.fill();
    ['#ffd21e', '#ffffff', '#ff7a1a', '#7be83a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(12, 12 + i * 30, 18, 16); });
    const wx = 60 + Math.sin(t * 0.5 + k) * 20, wy = 40;
    g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(wx, wy, 150, 90);
    const tb = g.createLinearGradient(0, wy, 0, wy + 16); tb.addColorStop(0, '#6fc8ff'); tb.addColorStop(1, '#1a7fe0'); g.fillStyle = tb; g.fillRect(wx, wy, 150, 16);
    g.fillStyle = '#2a6fd0'; for (let i = 0; i < 4; i++) g.fillRect(wx + 10, wy + 26 + i * 14, 60 + ((i * 37 + k * 13) % 70), 6);
    g.fillStyle = '#1a5fd0'; g.fillRect(0, SHh - 16, SW, 16); g.fillStyle = '#3ee81a'; g.fillRect(0, SHh - 16, 40, 16);
    const cx = 128 + Math.sin(t * 1.3 + k) * 80, cy = 90 + Math.cos(t * 0.9 + k) * 50;
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 14); g.lineTo(cx + 4, cy + 10); g.lineTo(cx + 9, cy + 11); g.closePath(); g.fill(); g.stroke();
  } else if (s.kind === 'bubbles') {
    // Économiseur d'écran à bulles
    const gr = g.createLinearGradient(0, 0, 0, SHh); gr.addColorStop(0, '#04206a'); gr.addColorStop(1, '#0a6fd6');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SHh);
    for (let i = 0; i < 14; i++) {
      const r = 6 + ((i * 53 + k * 7) % 22), x = ((i * 97 + k * 31) % SW) + Math.sin(t + i) * 8;
      const y = SHh + 30 - ((t * 30 * (0.5 + (i % 5) * 0.2) + i * 40 + k * 20) % (SHh + 60));
      const rg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,.9)'); rg.addColorStop(0.6, 'rgba(120,220,255,.25)'); rg.addColorStop(1, 'rgba(160,255,200,.7)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  } else if (s.kind === 'term') {
    // Terminal vert qui défile
    g.fillStyle = '#021208'; g.fillRect(0, 0, SW, SHh); g.fillStyle = '#3dff6a'; g.font = '12px monospace';
    const off = Math.floor(t * 4 + k * 3), chars = 'AERO01#$%{}<>=+';
    for (let i = 0; i < 12; i++) {
      const n = off + i; let str = '> ';
      for (let j = 0; j < 22; j++) str += chars[(n * 31 + j * 17 + (n * j) % 7) % chars.length];
      g.fillText(str.slice(0, 6 + (n * 7) % 22), 8, 16 + i * 14);
    }
    if (Math.sin(t * 6) > 0) g.fillRect(8 + (off * 5) % 120, 16 + 12 * 14 - 10, 8, 12);
  } else if (s.kind === 'shell') {
    // 42sh : commandes tapées au clavier
    g.fillStyle = '#0b1020'; g.fillRect(0, 0, SW, SHh); g.font = '12px monospace';
    const cmds = ['ls -la | grep .c', 'echo $((6 * 7))', 'make && ./42sh test.sh', 'for i in 1 2 3; do echo $i; done', 'cat < in.txt > out.txt', 'export PS1="42sh$ "'];
    const step = Math.floor(t * 9 + k * 5), line = Math.floor(step / 28), ch = step % 28;
    for (let i = 0; i < 8; i++) {
      const n = line - 7 + i; if (n < 0) continue;
      const c = cmds[n % cmds.length];
      g.fillStyle = '#7bff9a'; g.fillText('42sh$', 8, 22 + i * 21);
      g.fillStyle = '#e8f6ff'; g.fillText(i === 7 ? c.slice(0, ch) : c, 54, 22 + i * 21);
    }
  } else if (s.kind === 'ast') {
    // Tiger : arbre syntaxique avec un nœud qui s'allume
    g.fillStyle = '#f2faff'; g.fillRect(0, 0, SW, SHh);
    const nodes = [[128, 24, 'LetExp'], [64, 70, 'VarDec'], [192, 70, 'CallExp'], [32, 116, 'Id'], [96, 116, 'IntExp'], [150, 116, 'Id'], [212, 116, 'OpExp'], [180, 162, 'Int'], [232, 162, 'Int']];
    const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [6, 7], [6, 8]];
    g.strokeStyle = '#2a6fd0'; g.lineWidth = 2;
    edges.forEach(([a, b]) => { g.beginPath(); g.moveTo(nodes[a][0], nodes[a][1]); g.lineTo(nodes[b][0], nodes[b][1]); g.stroke(); });
    const act = Math.floor(t * 2 + k) % nodes.length;
    g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    nodes.forEach(([x, y, l], i) => { g.fillStyle = i === act ? '#3ee81a' : '#19b6ff'; g.fillRect(x - 22, y - 9, 44, 18); g.fillStyle = '#fff'; g.fillText(l, x, y); });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  } else if (s.kind === 'circuit') {
    // Shor : circuit quantique balayé par une ligne de lecture
    g.fillStyle = '#071a3a'; g.fillRect(0, 0, SW, SHh);
    g.strokeStyle = '#8fe6ff'; g.lineWidth = 2;
    for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(16, 36 + q * 38); g.lineTo(SW - 12, 36 + q * 38); g.stroke(); }
    const gates = [[40, 0, 'H'], [40, 1, 'H'], [80, 0, 'U'], [120, 1, 'U'], [160, 2, 'QFT'], [210, 3, 'M']];
    g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    gates.forEach(([x, q, l]) => { g.fillStyle = l === 'M' ? '#ffd21e' : '#3ee81a'; g.fillRect(x - 14, 24 + q * 38, 28, 24); g.fillStyle = '#071a3a'; g.fillText(l, x, 36 + q * 38); });
    g.strokeStyle = '#3ee81a'; [[80, 0, 3], [120, 1, 3]].forEach(([x, a, b]) => { g.beginPath(); g.moveTo(x, 48 + a * 38); g.lineTo(x, 36 + b * 38); g.stroke(); g.fillStyle = '#3ee81a'; g.beginPath(); g.arc(x, 36 + b * 38, 5, 0, 7); g.fill(); });
    const sx = 16 + ((t * 50 + k * 40) % (SW - 28));
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(sx, 14, 4, 150);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8fe6ff'; g.font = '11px monospace'; g.fillText('Shor · discrete log · Q#', 10, SHh - 8);
  } else if (s.kind === 'lattice') {
    // IQM : grille de surface code et syndromes qui clignotent
    g.fillStyle = '#04163a'; g.fillRect(0, 0, SW, SHh);
    const tick = Math.floor(t * 3 + k);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) {
      const x = 32 + i * 32, y = 28 + j * 30;
      if ((i + j) % 2 === 0) { g.fillStyle = '#3dff8a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      else {
        const lit = ((i * 7 + j * 13 + tick * 5) % 11) < 2;
        g.fillStyle = lit ? '#ffd21e' : (i % 2 ? '#2a7bff' : '#a64dff'); g.fillRect(x - 7, y - 7, 14, 14);
      }
    }
    g.fillStyle = '#8fe6ff'; g.font = '11px monospace'; g.fillText('1st place · IQM QEC Challenge', 10, SHh - 8);
  } else if (s.kind === 'qubo') {
    // Sopra Steria : graphe QUBO et énergie qui descend
    g.fillStyle = '#062a1a'; g.fillRect(0, 0, SW, SHh);
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([80 + Math.cos(a) * 52, 86 + Math.sin(a) * 52]); }
    g.strokeStyle = 'rgba(143,230,255,.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if ((i * 3 + j) % 3 === 0) { g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[j]); g.stroke(); }
    const step = Math.floor(t * 2);
    pts.forEach(([x, y], i) => { g.fillStyle = ((i * 5 + step) % 3) ? '#3ee81a' : '#ffffff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); });
    g.strokeStyle = '#ffd21e'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= 80; x += 4) { const e = 110 * Math.exp(-x / 30) + 6 * Math.sin(x * 0.4 + t * 3); x ? g.lineTo(160 + x, 40 + (110 - e)) : g.moveTo(160, 40 + (110 - e)); }
    g.stroke();
    g.fillStyle = '#8fe6ff'; g.font = '11px monospace'; g.fillText('QAOA · energy-network QUBO', 10, SHh - 8);
  } else if (s.kind === 'sql') {
    // EPITA : requête SQL et table de résultats
    g.fillStyle = '#f6fbff'; g.fillRect(0, 0, SW, SHh);
    g.fillStyle = '#1a5fd0'; g.font = '11px monospace';
    const q = 'SELECT name, score FROM students ORDER BY score DESC;', ch = Math.floor(t * 12) % (q.length + 20);
    g.fillText(q.slice(0, 28), 8, 18); if (ch > 28) g.fillText(q.slice(28, ch), 8, 32);
    g.fillStyle = '#19b6ff'; g.fillRect(8, 44, SW - 16, 18); g.fillStyle = '#fff'; g.fillText('name', 14, 57); g.fillText('score', 170, 57);
    for (let r = 0; r < 6; r++) {
      g.fillStyle = r % 2 ? '#e6f4ff' : '#ffffff'; g.fillRect(8, 62 + r * 18, SW - 16, 18);
      g.fillStyle = '#053a70'; g.fillText('student_' + String((r * 37 + Math.floor(t)) % 600).padStart(3, '0'), 14, 75 + r * 18); g.fillText(String(20 - r - (Math.floor(t) % 3)), 170, 75 + r * 18);
    }
  } else if (s.kind === 'telemetry') {
    // Space Applications : télémétrie satellite qui défile
    g.fillStyle = '#020c1a'; g.fillRect(0, 0, SW, SHh);
    ['#3ee81a', '#19b6ff', '#ffd21e'].forEach((c, ch) => {
      g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath();
      for (let x = 0; x < SW; x += 4) { const y = 40 + ch * 45 + Math.sin(x * 0.05 + t * (2 + ch) + ch) * 12 + Math.sin(x * 0.13 - t * 4) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    });
    g.fillStyle = '#8fe6ff'; g.font = '11px monospace'; g.fillText('UDP telemetry → Kafka · Rust/Tokio', 10, SHh - 8);
  } else if (s.kind.startsWith('title:')) {
    // Nom du poste en grand
    const gr = g.createLinearGradient(0, 0, 0, SHh); gr.addColorStop(0, '#46dcff'); gr.addColorStop(1, '#0058d0');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SHh);
    g.fillStyle = '#fff'; g.font = 'bold 30px "Varela Round", sans-serif'; g.textAlign = 'center';
    g.fillText(s.kind.slice(6), SW / 2, SHh / 2 + 10, SW - 20); g.textAlign = 'left';
  } else {
    // Boule brillante qui rebondit
    const gr = g.createLinearGradient(0, 0, SW, SHh); gr.addColorStop(0, '#19c0ff'); gr.addColorStop(1, '#0a4cc0');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SHh);
    const x = 40 + Math.abs(((t * 60 + k * 30) % (2 * (SW - 80))) - (SW - 80)), y = 40 + Math.abs(((t * 45 + k * 20) % (2 * (SHh - 80))) - (SHh - 80));
    const rg = g.createRadialGradient(x - 9, y - 9, 2, x, y, 26); rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.35, '#9dff5a'); rg.addColorStop(1, '#1a9a3a');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 18px sans-serif'; g.fillText('AÉRO', 12, SHh - 14);
  }
  g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < SHh; y += 3) g.fillRect(0, y, SW, 1);   // lignes de balayage
  s.tex.needsUpdate = true;
}
let lastDraw = -1;
animators.push((t, dt, ctx) => {
  if (ctx.focus.x > -18 || t - lastDraw < 0.1) return;   // seulement quand on est dans le couloir ou le salon
  lastDraw = t; for (const s of screens) drawScreen(s, t);
});

// Télé cathodique (modèle fourni) avec l'écran animé posé sur la dalle ; face avant en +z (local), hauteur H
const scrGeo = new THREE.PlaneGeometry(1, 1);
export function tv(parent, x, y, z, rotY, kind, seed, H) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
  const scr = new THREE.Mesh(scrGeo, screenMat(kind, seed));
  scr.scale.set(TV.screenW * H, TV.screenH * H, 1); scr.position.set(0, TV.screenY * H, TV.front * H + 0.004); g.add(scr);
  const glass = new THREE.Mesh(scrGeo, screenGlass);
  glass.scale.copy(scr.scale); glass.position.copy(scr.position); glass.position.z += 0.003; g.add(glass);
  loadTV().then(tpl => { const m = tpl.clone(true); m.scale.setScalar(H); g.add(m); });
  return g;
}
// Bureau blanc avec une télé par projet (face avant en +z local)
function retroPC(x, z, rotY, k, kind = KINDS[k % 4]) {
  const g = new THREE.Group(); g.position.set(x, FLOOR + 0.1, z); g.rotation.y = rotY; interior.add(g);
  const D = { parent: g };
  box(2.4, 0.08, 0.95, whiteGloss, 0, 0.78, 0, D);
  [-1, 1].forEach(s => box(0.08, 0.76, 0.85, whiteGloss, s * 1.1, 0.38, 0, D));
  box(2.25, 0.03, 0.04, ledBlue, 0, 0.73, 0.46, D);
  tv(g, 0, 0.82, -0.05, 0, kind, k, 0.85);
}

// Tapis à poils longs bleu-vert (instancié)
const shagGeo = new THREE.ConeGeometry(0.04, 0.22, 4); shagGeo.translate(0, 0.11, 0);
const shagCols = [0x18b8c8, 0x2a7bff, 0x3fd96a, 0x1fd6b0].map(c => C(c));
function shag(cx, cz, rx, rz, n) {
  const base = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: C(0x1894b8), roughness: 0.9 }));
  base.rotation.x = -Math.PI / 2; base.scale.set(rx, rz, 1); base.position.set(cx, FLOOR + 0.115, cz); interior.add(base);
  const im = new THREE.InstancedMesh(shagGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    let a, r; do { a = Math.random() * 2 - 1; r = Math.random() * 2 - 1; } while (a * a + r * r > 1);
    o.position.set(cx + a * rx, FLOOR + 0.11, cz + r * rz);
    o.rotation.set((Math.random() - .5) * 0.8, Math.random() * 6, (Math.random() - .5) * 0.8);
    o.scale.set(1, 0.6 + Math.random() * 0.8, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, shagCols[i % 4].clone().multiplyScalar(0.8 + Math.random() * 0.4));
  }
  interior.add(im);
}
// Même tapis, en long : couvre tout le sol d'un couloir (un peu en retrait des murs)
function shagRun(x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, n = Math.round(w * d * 66);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: C(0x1894b8), roughness: 0.9 }));
  base.rotation.x = -Math.PI / 2; base.position.set((x0 + x1) / 2, FLOOR + 0.115, (z0 + z1) / 2); interior.add(base);
  const im = new THREE.InstancedMesh(shagGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(x0 + 0.04 + Math.random() * (w - 0.08), FLOOR + 0.11, z0 + 0.04 + Math.random() * (d - 0.08));
    o.rotation.set((Math.random() - .5) * 0.8, Math.random() * 6, (Math.random() - .5) * 0.8);
    o.scale.set(1, 0.6 + Math.random() * 0.8, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, shagCols[i % 4].clone().multiplyScalar(0.8 + Math.random() * 0.4));
  }
  interior.add(im);
}

// ---------- Couloir ----------
export const cX = (CX0 + CX1) / 2;
const cLen = CX0 - CX1;
box(cLen, 0.1, CZ * 2, floorMat, cX, FLOOR + 0.05, 0, I);
// Murs et plafond arrêtés au ras du mur du salon (sinon faces superposées qui scintillent dans les coins)
box(cLen - 0.3, CH, 0.3, wallWhite, cX + 0.15, FLOOR + CH / 2, CZ + 0.15, I);
box(cLen - 0.3, CH, 0.3, wallMint, cX + 0.15, FLOOR + CH / 2, -CZ - 0.15, I);
box(cLen - 0.3, 0.3, CZ * 2 + 0.6, wallWhite, cX + 0.15, FLOOR + CH + 0.15, 0, I);
[-1, 1].forEach(s => box(cLen, 0.05, 0.08, ledBlue, cX, FLOOR + 0.14, s * (CZ - 0.05), I));
// Un PC par projet hors IQM (le challenge IQM a son trophée), centrés dans le couloir ; DESK_P : indices dans CV.projects
export const DESK_P = [1, 2, 3], DESK_X = DESK_P.map((_, i) => (CX0 + CX1) / 2 - (i - 1) * 5.5), DESK_Z = CZ - 0.5;
const DESK_KINDS = ['circuit', 'ast', 'shell'];
DESK_X.forEach((x, i) => { retroPC(x, DESK_Z, Math.PI, i, DESK_KINDS[i]); addSeg(x - 1.3, CZ - 1.0, x + 1.3, CZ - 1.0, FLOOR + 2); });
shagRun(CX1 + 0.15, CX0 - 0.35, -CZ + 0.1, CZ - 0.1);   // tout le couloir des projets
[-1, 1].forEach(s => box(0.12, CH, 0.12, ledBlue, CX1 + 0.1, FLOOR + CH / 2, s * (CZ - 0.06), I));
box(0.12, 0.12, CZ * 2, ledBlue, CX1 + 0.1, FLOOR + CH - 0.06, 0, I);
addSeg(CX0, CZ, CX1, CZ, FLOOR + CH); addSeg(CX0, -CZ, CX1, -CZ, FLOOR + CH);

// ---------- Salon ----------
const rX = (CX1 + RX1) / 2, rLen = CX1 - RX1;
box(rLen, 0.1, RZ * 2, floorMat, rX, FLOOR + 0.05, 0, I);
// Mur du fond percé d'une porte vers le couloir ouest (salle des expériences)
[-1, 1].forEach(s => box(0.3, RH, RZ + 0.3 - HW, wallWhite, RX1 - 0.15, FLOOR + RH / 2, s * (RZ + 0.3 + HW) / 2, I));
box(0.3, RH - CH, HW * 2, wallWhite, RX1 - 0.15, FLOOR + CH + (RH - CH) / 2, 0, I);
// Murs nord et sud percés d'une porte vers les couloirs
const dA = HX - HW, dB = HX + HW;
[-1, 1].forEach(s => {
  box(dA - RX1, RH, 0.3, wallWhite, (RX1 + dA) / 2, FLOOR + RH / 2, s * (RZ + 0.15), I);
  box(CX1 + 0.3 - dB, RH, 0.3, wallWhite, (dB + CX1 + 0.3) / 2, FLOOR + RH / 2, s * (RZ + 0.15), I);
  box(HW * 2, RH - CH, 0.3, wallWhite, HX, FLOOR + CH + (RH - CH) / 2, s * (RZ + 0.15), I);
});
[-1, 1].forEach(s => box(0.3, RH, RZ - CZ, wallWhite, CX1 + 0.15, FLOOR + RH / 2, s * (CZ + RZ) / 2, I));
box(0.3, RH - CH, CZ * 2, wallWhite, CX1 + 0.15, FLOOR + CH + (RH - CH) / 2, 0, I);
box(rLen + 0.6, 0.3, RZ * 2 + 0.6, wallWhite, rX, FLOOR + RH + 0.15, 0, I);
[-1, 1].forEach(s => box(0.08, 0.05, RZ - HW, ledBlue, RX1 + 0.05, FLOOR + 0.14, s * (RZ + HW) / 2, I));
[-1, 1].forEach(s => {
  box(dA - RX1, 0.05, 0.08, ledBlue, (RX1 + dA) / 2, FLOOR + 0.14, s * (RZ - 0.05), I);
  box(CX1 - dB, 0.05, 0.08, ledBlue, (dB + CX1) / 2, FLOOR + 0.14, s * (RZ - 0.05), I);
  addSeg(RX1, s * RZ, dA, s * RZ); addSeg(dB, s * RZ, CX1, s * RZ);
});
addSeg(RX1, -RZ, RX1, -HW); addSeg(RX1, HW, RX1, RZ);
addSeg(CX1, CZ, CX1, RZ); addSeg(CX1, -CZ, CX1, -RZ);
const ceilRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.07, 8, 64), ledSky); ceilRing.rotation.x = Math.PI / 2; ceilRing.position.set(-59, FLOOR + RH - 0.06, 0); interior.add(ceilRing);
for (let k = 0; k < 8; k++) {
  const a = k / 8 * Math.PI * 2, sp = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), ledSky);
  sp.rotation.x = Math.PI / 2; sp.position.set(-59 + Math.cos(a) * 5.5, FLOOR + RH - 0.02, Math.sin(a) * 5.5); interior.add(sp);
}

shag(-59, 0, 5.2, 4.2, 3800);

// Canapé vert courbé
const sofaMat = new THREE.MeshPhysicalMaterial({ color: C(0x9be83a), roughness: 0.45, clearcoat: 0.3 });
const SC = { x: -58.5, z: 0 };
const annulus = (r0, r1, a0, a1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); return s; };
const seatG = new THREE.ExtrudeGeometry(annulus(3.9, 5.1, -1.05, 1.05), { depth: 0.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 4, curveSegments: 40 });
seatG.rotateX(-Math.PI / 2);
const sofaSeat = new THREE.Mesh(seatG, sofaMat); sofaSeat.position.set(SC.x, FLOOR + 0.2, SC.z); interior.add(sofaSeat);
const backG = new THREE.ExtrudeGeometry(annulus(4.85, 5.45, -1.1, 1.1), { depth: 1.25, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 4, curveSegments: 40 });
backG.rotateX(-Math.PI / 2);
const sofaBack = new THREE.Mesh(backG, sofaMat); sofaBack.position.set(SC.x, FLOOR + 0.2, SC.z); interior.add(sofaBack);
for (let a = -1.05; a <= 1.06; a += 0.35) addCol(SC.x + Math.cos(a) * 4.6, SC.z + Math.sin(a) * 4.6, 0.85, FLOOR + 0.9);
[[-0.6, orange], [0.05, whiteGloss], [0.65, orange]].forEach(([a, m]) => {
  const c = new THREE.Mesh(rbox(0.8, 0.65, 0.25, 0.1), m);
  c.position.set(SC.x + Math.cos(a) * 4.7, FLOOR + 1.05, SC.z + Math.sin(a) * 4.7);
  c.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); c.rotateX(-0.25); interior.add(c);
});

// Table basse haricot en verre et poufs
const kid = [];
for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, r = 1 + 0.22 * Math.cos(2 * a) - 0.18 * Math.cos(a); kid.push(new THREE.Vector2(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.85)); }
const topG = new THREE.ExtrudeGeometry(new THREE.Shape(kid), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 3, curveSegments: 12 }); topG.rotateX(-Math.PI / 2);
const tableTop = new THREE.Mesh(topG, glassBlue); tableTop.position.set(-60, FLOOR + 0.7, 0); interior.add(tableTop);
const baseG = new THREE.ExtrudeGeometry(new THREE.Shape(kid.map(v => v.clone().multiplyScalar(0.7))), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 4, curveSegments: 12 }); baseG.rotateX(-Math.PI / 2);
const tableBase = new THREE.Mesh(baseG, whiteGloss); tableBase.position.set(-60, FLOOR + 0.1, 0); interior.add(tableBase);
const tBowl = new THREE.Mesh(bowlGeo, glassBlue); tBowl.scale.set(0.28, 0.12, 0.28); tBowl.position.set(-60.4, FLOOR + 0.92, 0.1); interior.add(tBowl);
[[-59.6, -0.2], [-59.3, 0.15]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.32, 16), glassMat); b.position.set(x, FLOOR + 0.96, z); interior.add(b); });
addCol(-60, 0, 1.3, FLOOR + 0.8);
[-1.9, 1.9].forEach(z => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 32), whiteGloss); p.position.set(-62.8, FLOOR + 0.35, z); interior.add(p);
  const tr = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 10, 32), whiteGloss); tr.rotation.x = Math.PI / 2; tr.position.set(-62.8, FLOOR + 0.6, z); interior.add(tr);
  addCol(-62.8, z, 0.6, FLOOR + 0.6);
});

// ---------- Couloirs vers le magasin de musique (sud) et la salle des écoles (nord) ----------
HALLS.forEach(({ z0, z1 }, h) => {
  const zc = (z0 + z1) / 2, len = z1 - z0;
  box(HW * 2, 0.1, len, floorMat, HX, FLOOR + 0.05, zc, I);
  // Murs et plafond arrêtés contre les murs des salles aux deux bouts (pas de faces superposées)
  const w0 = z0 + (h ? 0.3 : 0.2), w1 = z1 - 0.3, wc = (w0 + w1) / 2, wl = w1 - w0;
  box(0.3, CH, wl, h ? wallWhite : wallMint, HX - HW - 0.15, FLOOR + CH / 2, wc, I);
  box(0.3, CH, wl, h ? wallMint : wallWhite, HX + HW + 0.15, FLOOR + CH / 2, wc, I);
  box(HW * 2 + 0.6, 0.3, wl, wallWhite, HX, FLOOR + CH + 0.15, wc, I);
  [-1, 1].forEach(s => box(0.08, 0.05, len, ledBlue, HX + s * (HW - 0.05), FLOOR + 0.14, zc, I));
  addSeg(HX - HW, z0, HX - HW, z1, FLOOR + CH); addSeg(HX + HW, z0, HX + HW, z1, FLOOR + CH);
  shagRun(HX - HW + 0.1, HX + HW - 0.1, z0 + 0.15, z1 - 0.15);
});

// Couloir ouest vers la salle des expériences (filmé de profil depuis -z : décor sur le mur +z)
{
  const w0 = WHALL.x0 + 0.3, w1 = WHALL.x1 - 0.3, wc = (w0 + w1) / 2, wl = w1 - w0, len = WHALL.x1 - WHALL.x0;
  box(len, 0.1, HW * 2, floorMat, (WHALL.x0 + WHALL.x1) / 2, FLOOR + 0.05, 0, I);
  box(wl, CH, 0.3, wallMint, wc, FLOOR + CH / 2, -HW - 0.15, I);
  box(wl, CH, 0.3, wallWhite, wc, FLOOR + CH / 2, HW + 0.15, I);
  box(wl, 0.3, HW * 2 + 0.6, wallWhite, wc, FLOOR + CH + 0.15, 0, I);
  [-1, 1].forEach(s => box(len, 0.05, 0.08, ledBlue, (WHALL.x0 + WHALL.x1) / 2, FLOOR + 0.14, s * (HW - 0.05), I));
  addSeg(WHALL.x0, -HW, WHALL.x1, -HW, FLOOR + CH); addSeg(WHALL.x0, HW, WHALL.x1, HW, FLOOR + CH);
  shagRun(WHALL.x0 + 0.15, WHALL.x1 - 0.15, -HW + 0.1, HW - 0.1);
}

// Lustre de bulles
const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), chromeLite); wire.position.set(-59, FLOOR + RH - 0.3, 0); interior.add(wire);
for (let k = 0; k < 18; k++) {
  const b = new THREE.Mesh(sphereGeo, k % 4 ? glassMat : (k % 8 ? ledSky : ledGreen));
  b.scale.setScalar(k % 4 ? 0.12 + Math.random() * 0.18 : 0.07);
  b.position.set(-59 + (Math.random() - .5) * 1.4, FLOOR + RH - 1.0 + (Math.random() - .5) * 0.9, (Math.random() - .5) * 1.4); interior.add(b);
}

mergeStatic(interior);
