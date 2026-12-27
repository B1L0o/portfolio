// Un bâtiment par pays sur la Terre du jeu de l'avion : monuments stylisés pour les pays les plus connus,
// petite maison, tour ou dôme pour les autres. Tout est fusionné par matériau (une poignée d'appels de dessin).
import { THREE, C } from './core.js';
import { COUNTRIES } from './data/countries.js';
import { US_STATES } from './data/states.js';

const mat = (hex, o = {}) => new THREE.MeshPhysicalMaterial({ color: C(hex), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, ...o });
const M = {
  white: mat(0xf6fbff, { emissive: C(0xe8f6ff), emissiveIntensity: 0.15 }), sand: mat(0xf0d39a), stone: mat(0xd8c7a8),
  bronze: mat(0x9a6a3a, { metalness: 0.3 }), chrome: mat(0xdfe9f2, { metalness: 0.8, roughness: 0.12 }), gold: mat(0xffc21a, { metalness: 0.4 }),
  red: mat(0xe8323c), green: mat(0x2fc94a), blue: mat(0x1e8cff), glass: mat(0x7fd6ff, { metalness: 0.3, roughness: 0.05 }),
  orange: mat(0xff8a1a), pink: mat(0xff5fa8), teal: mat(0x1fd6c0), grey: mat(0x8a9bb0), rock: mat(0x7c8a6a)
};
const ROOFS = ['red', 'blue', 'green', 'orange', 'pink', 'teal'];

// Géométries de base (réutilisées, clonées au moment de la fusion)
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: n => new THREE.CylinderGeometry(1, 1, 1, n), cone: n => new THREE.CylinderGeometry(0, 1, 1, n),
  frust: (t, n) => new THREE.CylinderGeometry(t, 1, 1, n), sph: new THREE.SphereGeometry(1, 16, 12), dome: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
};
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
// Une pièce : géométrie unitaire, matériau, position, échelle, rotation (local au bâtiment, base à y = 0, hauteur ~1)
const pc = (geo, m, [x, y, z], [sx, sy, sz], [rx, ry, rz] = [0, 0, 0]) =>
  ({ geo, m, mat4: new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)) });
const col = (m, x, z, r, h, y = 0, n = 8) => pc(G.cyl(n), m, [x, y + h / 2, z], [r, h, r]);

const LM = {
  FRA: () => [   // tour Eiffel
    pc(G.frust(0.08, 4), M.bronze, [0, 0.22, 0], [0.3, 0.44, 0.3], [0, Math.PI / 4, 0]),
    pc(G.box, M.bronze, [0, 0.45, 0], [0.22, 0.03, 0.22]),
    pc(G.frust(0.17, 4), M.bronze, [0, 0.66, 0], [0.09, 0.42, 0.09], [0, Math.PI / 4, 0]),
    pc(G.box, M.bronze, [0, 0.86, 0], [0.08, 0.02, 0.08]),
    pc(G.cone(4), M.bronze, [0, 1.02, 0], [0.025, 0.32, 0.025], [0, Math.PI / 4, 0])
  ],
  BEL: () => {   // Atomium : un cube posé sur sa pointe, une sphère à chaque coin
    const out = [], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0)), c = new THREE.Vector3(0, 0.55, 0);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const p = new THREE.Vector3(sx, sy, sz).multiplyScalar(0.2).applyQuaternion(q).add(c);
      out.push(pc(G.sph, M.chrome, p.toArray(), [0.075, 0.075, 0.075]));
      const mid = p.clone().add(c).multiplyScalar(0.5), d = p.clone().sub(c), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      out.push(pc(G.cyl(6), M.chrome, mid.toArray(), [0.015, d.length(), 0.015], [e.x, e.y, e.z]));
    }
    out.push(pc(G.sph, M.chrome, c.toArray(), [0.08, 0.08, 0.08]), col(M.chrome, 0, 0, 0.03, 0.25));
    return out;
  },
  GBR: () => [   // Big Ben
    pc(G.box, M.sand, [0, 0.36, 0], [0.16, 0.72, 0.16]), pc(G.box, M.gold, [0, 0.8, 0], [0.19, 0.16, 0.19]),
    pc(G.box, M.white, [0, 0.8, 0], [0.2, 0.1, 0.12]), pc(G.box, M.white, [0, 0.8, 0], [0.12, 0.1, 0.2]),
    pc(G.cone(4), M.grey, [0, 1.0, 0], [0.13, 0.24, 0.13], [0, Math.PI / 4, 0])
  ],
  USA: () => [   // Capitole
    pc(G.box, M.white, [0, 0.09, 0], [0.9, 0.18, 0.32]), col(M.white, 0, 0, 0.14, 0.16, 0.18, 16),
    pc(G.dome, M.white, [0, 0.34, 0], [0.15, 0.2, 0.15]), col(M.gold, 0, 0, 0.025, 0.1, 0.52)
  ],
  ITA: () => {   // Colisée : anneau ouvert
    const g = new THREE.LatheGeometry([[0.24, 0], [0.33, 0], [0.33, 0.24], [0.25, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    return [pc(g, M.stone, [0, 0, 0], [1, 1, 1])];
  },
  DEU: () => [   // porte de Brandebourg
    ...[-0.25, -0.15, -0.05, 0.05, 0.15, 0.25].map(x => col(M.sand, x, 0, 0.022, 0.32)),
    pc(G.box, M.sand, [0, 0.37, 0], [0.62, 0.1, 0.14]), pc(G.box, M.bronze, [0, 0.46, 0], [0.12, 0.08, 0.06])
  ],
  ESP: () => [   // Sagrada Família
    ...[[-0.2, 0.7], [-0.07, 0.95], [0.07, 0.95], [0.2, 0.7]].flatMap(([x, h]) => [pc(G.cone(8), M.stone, [x, h / 2, 0], [0.07, h, 0.07]), pc(G.sph, M.gold, [x, h - 0.02, 0], [0.025, 0.025, 0.025])]),
    pc(G.box, M.stone, [0, 0.15, 0.08], [0.55, 0.3, 0.16])
  ],
  EGY: () => [   // pyramides de Gizeh
    pc(G.cone(4), M.sand, [0, 0.24, 0], [0.36, 0.48, 0.36], [0, Math.PI / 4, 0]),
    pc(G.cone(4), M.sand, [0.36, 0.18, 0.25], [0.27, 0.36, 0.27], [0, Math.PI / 4, 0]),
    pc(G.cone(4), M.sand, [0.55, 0.1, -0.1], [0.15, 0.2, 0.15], [0, Math.PI / 4, 0])
  ],
  IND: () => [   // Taj Mahal
    pc(G.box, M.white, [0, 0.04, 0], [0.62, 0.08, 0.62]), pc(G.box, M.white, [0, 0.2, 0], [0.36, 0.24, 0.36]),
    pc(G.sph, M.white, [0, 0.44, 0], [0.15, 0.19, 0.15]), pc(G.cone(8), M.gold, [0, 0.66, 0], [0.02, 0.1, 0.02]),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => col(M.white, a * 0.27, b * 0.27, 0.025, 0.45, 0.08))
  ],
  CHN: () => [0.36, 0.3, 0.24, 0.18].flatMap((w, i) => [   // pagode
    pc(G.box, M.red, [0, 0.06 + i * 0.17, 0], [w * 0.7, 0.12, w * 0.7]),
    pc(G.cone(4), M.gold, [0, 0.16 + i * 0.17, 0], [w * 0.75, 0.08, w * 0.75], [0, Math.PI / 4, 0])
  ]),
  JPN: () => [   // torii et mont Fuji
    col(M.red, -0.14, 0, 0.025, 0.42), col(M.red, 0.14, 0, 0.025, 0.42),
    pc(G.box, M.red, [0, 0.43, 0], [0.44, 0.04, 0.05]), pc(G.box, M.red, [0, 0.35, 0], [0.34, 0.03, 0.04]),
    pc(G.frust(0.12, 20), M.rock, [0.15, 0.14, -0.4], [0.36, 0.28, 0.36]), pc(G.frust(0.3, 20), M.white, [0.15, 0.25, -0.4], [0.14, 0.06, 0.14])
  ],
  RUS: () => [[0, 0, 0.5, 'red'], [-0.16, 0, 0.3, 'green'], [0.16, 0, 0.3, 'blue'], [0, -0.16, 0.3, 'orange'], [0, 0.16, 0.32, 'gold']].flatMap(([x, z, h, c]) => [   // cathédrale Basile-le-Bienheureux
    col(M.white, x, z, 0.06, h), pc(G.sph, M[c], [x, h + 0.05, z], [0.075, 0.08, 0.075]), pc(G.cone(8), M[c], [x, h + 0.15, z], [0.04, 0.1, 0.04])
  ]),
  BRA: () => [   // Christ rédempteur sur le Corcovado
    pc(G.frust(0.08, 8), M.rock, [0, 0.17, 0], [0.3, 0.34, 0.3]), pc(G.box, M.white, [0, 0.44, 0], [0.045, 0.2, 0.045]),
    pc(G.box, M.white, [0, 0.5, 0], [0.24, 0.03, 0.035]), pc(G.sph, M.white, [0, 0.57, 0], [0.025, 0.03, 0.025])
  ],
  AUS: () => [   // opéra de Sydney
    pc(G.box, M.stone, [0, 0.03, 0], [0.6, 0.06, 0.3]),
    ...[[-0.18, 0.2], [0, 0.26], [0.17, 0.2]].map(([x, h]) => pc(G.dome, M.white, [x, 0.06, 0], [0.1, h, 0.13], [0, 0, -0.45]))
  ],
  CAN: () => [col(M.grey, 0, 0, 0.04, 0.85, 0, 12), pc(G.sph, M.glass, [0, 0.62, 0], [0.08, 0.05, 0.08]), col(M.red, 0, 0, 0.008, 0.3, 0.85)],   // tour CN
  MEX: () => [...[0.5, 0.4, 0.3, 0.2].map((w, i) => pc(G.box, M.stone, [0, 0.05 + i * 0.1, 0], [w, 0.1, w])), pc(G.box, M.red, [0, 0.45, 0], [0.12, 0.1, 0.12])],   // pyramide aztèque
  NLD: () => [   // moulin
    pc(G.frust(0.65, 8), M.red, [0, 0.18, 0], [0.12, 0.36, 0.12]), pc(G.cone(8), M.grey, [0, 0.42, 0], [0.09, 0.12, 0.09]),
    pc(G.box, M.white, [0, 0.38, 0.1], [0.5, 0.05, 0.01], [0, 0, 0.6]), pc(G.box, M.white, [0, 0.38, 0.1], [0.5, 0.05, 0.01], [0, 0, -0.97])
  ],
  GRC: () => [   // Parthénon
    pc(G.box, M.white, [0, 0.02, 0], [0.52, 0.04, 0.3]),
    ...[-0.22, -0.13, -0.04, 0.04, 0.13, 0.22].flatMap(x => [col(M.white, x, 0.11, 0.018, 0.18, 0.04), col(M.white, x, -0.11, 0.018, 0.18, 0.04)]),
    pc(G.box, M.white, [0, 0.24, 0], [0.52, 0.04, 0.3]), pc(G.cyl(3), M.white, [0, 0.29, 0], [0.16, 0.52, 0.06], [0, 0, Math.PI / 2])
  ],
  ARE: () => [[0.09, 0.4], [0.065, 0.32], [0.045, 0.3], [0.025, 0.25]].reduce((a, [r, h]) => { const y = a.y; a.p.push(col(M.glass, 0, 0, r, h, y, 12)); a.y += h; return a; }, { p: [], y: 0 }).p   // Burj Khalifa
    .concat([col(M.chrome, 0, 0, 0.008, 0.25, 1.27)]),
  TUR: () => [pc(G.box, M.white, [0, 0.08, 0], [0.4, 0.16, 0.4]), pc(G.dome, M.grey, [0, 0.16, 0], [0.18, 0.16, 0.18]),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].flatMap(([a, b]) => [col(M.white, a * 0.24, b * 0.24, 0.02, 0.45), pc(G.cone(8), M.grey, [a * 0.24, 0.5, b * 0.24], [0.025, 0.1, 0.025])])],
  ARG: () => [pc(G.box, M.white, [0, 0.3, 0], [0.06, 0.6, 0.06]), pc(G.cone(4), M.white, [0, 0.64, 0], [0.045, 0.08, 0.045], [0, Math.PI / 4, 0])],   // obélisque
  PER: () => [...[0.5, 0.38, 0.26].map((w, i) => pc(G.box, M.rock, [0, 0.04 + i * 0.08, 0], [w, 0.08, w * 0.6])), pc(G.frust(0.2, 8), M.green, [0.3, 0.25, -0.25], [0.14, 0.5, 0.14])],   // terrasses incas et pic
  KOR: () => [pc(G.box, M.stone, [0, 0.08, 0], [0.4, 0.16, 0.2]), pc(G.cone(4), M.teal, [0, 0.22, 0], [0.32, 0.14, 0.2], [0, Math.PI / 4, 0])],   // porte du palais
  ATA: () => [pc(G.dome, M.white, [0, 0, 0], [0.22, 0.18, 0.22]), pc(G.box, M.white, [0, 0.05, 0.2], [0.1, 0.1, 0.12])],   // igloo
  GRL: () => [pc(G.dome, M.white, [0, 0, 0], [0.2, 0.16, 0.2]), pc(G.box, M.white, [0, 0.045, 0.18], [0.09, 0.09, 0.1])],
  CHE: () => [pc(G.frust(0.05, 4), M.rock, [0, 0.3, 0], [0.25, 0.6, 0.2], [0, 0.3, 0]), pc(G.frust(0.3, 4), M.white, [0, 0.52, 0], [0.08, 0.15, 0.065], [0, 0.3, 0])],   // Cervin
  KEN: () => [col(M.sand, 0, 0, 0.12, 0.12, 0, 12), pc(G.cone(12), M.bronze, [0, 0.18, 0], [0.16, 0.12, 0.16]), col(M.sand, 0.25, 0.05, 0.08, 0.1, 0, 12), pc(G.cone(12), M.bronze, [0.25, 0.14, 0.05], [0.11, 0.08, 0.11])]
};

// États-Unis : un bâtiment par État, monuments pour les plus connus (le Capitole va à Washington)
const LM_US = {
  DC: LM.USA,
  NY: () => [   // statue de la Liberté
    pc(G.box, M.stone, [0, 0.12, 0], [0.18, 0.24, 0.18]), pc(G.frust(0.55, 10), M.teal, [0, 0.38, 0], [0.07, 0.28, 0.07]),
    pc(G.sph, M.teal, [0, 0.56, 0], [0.04, 0.045, 0.04]), pc(G.box, M.teal, [0.05, 0.62, 0], [0.025, 0.16, 0.025], [0, 0, -0.25]),
    pc(G.cone(8), M.gold, [0.075, 0.72, 0], [0.03, 0.06, 0.03], [Math.PI, 0, 0])
  ],
  CA: () => [   // Golden Gate
    pc(G.box, M.red, [-0.28, 0.25, 0], [0.04, 0.5, 0.06]), pc(G.box, M.red, [0.28, 0.25, 0], [0.04, 0.5, 0.06]),
    pc(G.box, M.red, [0, 0.14, 0], [0.9, 0.03, 0.08]),
    pc(G.box, M.red, [-0.14, 0.33, 0], [0.32, 0.012, 0.012], [0, 0, -0.95]), pc(G.box, M.red, [0.14, 0.33, 0], [0.32, 0.012, 0.012], [0, 0, 0.95]),
    pc(G.box, M.red, [-0.38, 0.28, 0], [0.24, 0.012, 0.012], [0, 0, 1.0]), pc(G.box, M.red, [0.38, 0.28, 0], [0.24, 0.012, 0.012], [0, 0, -1.0])
  ],
  WA: () => [   // Space Needle
    pc(G.frust(0.4, 6), M.white, [0, 0.3, 0], [0.06, 0.6, 0.06]), pc(G.cyl(20), M.white, [0, 0.64, 0], [0.13, 0.04, 0.13]),
    pc(G.cone(20), M.orange, [0, 0.69, 0], [0.11, 0.06, 0.11]), col(M.white, 0, 0, 0.006, 0.12, 0.72)
  ],
  MO: () => [pc(new THREE.TorusGeometry(0.28, 0.025, 8, 24, Math.PI), M.chrome, [0, 0, 0], [1, 1.6, 1])],   // Gateway Arch
  IL: () => [[0.12, 0.6, -0.04, -0.04], [0.12, 0.75, 0.04, -0.04], [0.12, 0.5, -0.04, 0.04], [0.12, 0.9, 0.04, 0.04]].map(([w, h, x, z]) => pc(G.box, M.glass, [x, h / 2, z], [w * 0.66, h, w * 0.66])),   // Willis Tower
  TX: () => [pc(G.box, M.sand, [0, 0.1, 0], [0.4, 0.2, 0.2]), pc(G.dome, M.sand, [0, 0.2, 0], [0.1, 0.14, 0.1]), pc(G.sph, M.gold, [0, 0.36, 0], [0.025, 0.025, 0.025])],   // Capitole du Texas
  FL: () => [col(M.white, 0, 0, 0.05, 0.55, 0, 12), pc(G.box, M.white, [0, 0.03, 0], [0.3, 0.06, 0.3]), pc(G.cone(12), M.red, [0, 0.62, 0], [0.05, 0.14, 0.05])],   // fusée de Cap Canaveral
  NV: () => [pc(G.box, M.pink, [0, 0.22, 0], [0.12, 0.44, 0.12]), pc(G.box, M.gold, [0.12, 0.15, 0], [0.1, 0.3, 0.1]), pc(G.sph, M.gold, [0, 0.48, 0], [0.05, 0.05, 0.05])],   // Las Vegas
  AZ: () => [pc(G.frust(0.8, 6), M.orange, [0, 0.12, 0], [0.35, 0.24, 0.25]), pc(G.frust(0.8, 6), M.orange, [0.32, 0.08, 0.12], [0.2, 0.16, 0.15])],   // mesas
  SD: () => [pc(G.frust(0.6, 6), M.rock, [0, 0.16, 0], [0.32, 0.32, 0.2])],   // mont Rushmore
  AK: () => [pc(G.frust(0.1, 10), M.rock, [0, 0.22, 0], [0.32, 0.44, 0.32]), pc(G.frust(0.3, 10), M.white, [0, 0.4, 0], [0.12, 0.09, 0.12])]   // Denali
};
const NUDGE_US = { HI: [-155.5, 19.6], MA: [-72.3, 42.3], DC: [-77.04, 38.9] };   // loin des phares de Honolulu et Boston

// Bâtiments génériques : maison, tour ou case ronde, toit de couleur
function generic(i) {
  const roof = M[ROOFS[i % ROOFS.length]], v = i % 3;
  if (v === 0) return [pc(G.box, M.white, [0, 0.08, 0], [0.22, 0.16, 0.2]), pc(G.cone(4), roof, [0, 0.22, 0], [0.19, 0.12, 0.19], [0, Math.PI / 4, 0]), pc(G.box, roof, [0, 0.05, 0.101], [0.05, 0.09, 0.01])];
  if (v === 1) return [col(M.white, 0, 0, 0.07, 0.3, 0, 12), pc(G.cone(12), roof, [0, 0.36, 0], [0.09, 0.12, 0.09]), pc(G.box, M.white, [0.13, 0.06, 0], [0.16, 0.12, 0.14])];
  return [col(M.white, 0, 0, 0.12, 0.12, 0, 14), pc(G.dome, roof, [0, 0.12, 0], [0.13, 0.1, 0.13])];
}

// Pays → position (point d'étiquette Natural Earth), un peu décalé pour ne pas cacher les phares du parcours
const NUDGE = { BEL: [0.9, -0.4], FRA: [0, -1.5] };
export function buildLandmarks(scene, R, heightAt, latlon) {
  const groups = new Map(), m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), yaw = new THREE.Quaternion();
  const sites = [
    ...COUNTRIES.filter(c => c.a !== 'USA').map(c => { const [dl, dt] = NUDGE[c.a] || [0, 0]; return { lon: c.x + dl, lat: c.y + dt, build: LM[c.a] }; }),
    ...US_STATES.map(c => { const [lo, la] = NUDGE_US[c.a] || [c.x, c.y]; return { lon: lo, lat: la, build: LM_US[c.a], small: true }; })
  ];
  sites.forEach(({ lon, lat, build, small }, i) => {
    const n = latlon(lat, lon), s = (build ? 0.24 : 0.17) * (small ? 0.75 : 1);
    q.setFromUnitVectors(up, n).multiply(yaw.setFromAxisAngle(up, (i * 2.399) % (Math.PI * 2)));
    m4.compose(n.clone().multiplyScalar(R + heightAt(lat, lon) - 0.01), q, S.set(s, s, s));
    for (const p of (build || (() => generic(i)))()) {
      let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m4, p.mat4));
      if (!groups.has(p.m)) groups.set(p.m, []);
      groups.get(p.m).push(g);
    }
  });
  const root = new THREE.Group();
  for (const [m, list] of groups) root.add(new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(list), m));
  scene.add(root);
  return root;
}
