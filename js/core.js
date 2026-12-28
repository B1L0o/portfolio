// Constantes du monde, terrain, collisions partagées
export const THREE = window.THREE;
export const C = hex => new THREE.Color(hex).convertSRGBToLinear();
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
export const clamp = THREE.MathUtils.clamp;
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = s => { seed = s; };

// Monde
export const FLOOR = 2.4, LIMIT = 165;
export const LAKE = { x: 95, z: -60, r: 42 };
export const G = { x: 0, z: 62 };     // jardin
export const PC = { x: -64, z: 46 };  // ancien emplacement des plateformes (repère du parcours du drone)
export const FOUNTAIN = { x: 34, z: -34 };   // grande fontaine, au sud-est du pavillon
// Lobby : le pavillon de verre au centre, une entrée par direction
export const R = 28, ROOF = FLOOR + 9, DOOR = 0.22, SIDE = 0.11;
export const OPEN = [{ a: 0, h: DOOR }, { a: -Math.PI / 2, h: SIDE }, { a: Math.PI / 2, h: SIDE }, { a: Math.PI, h: SIDE }];
// Village : un bâtiment par salle, reliés au lobby par des chemins
// Projets (ancien salon) à l'ouest, porte à l'est face au lobby ; CZ = demi-largeur de cette porte
export const CZ = 3, CX1 = -48, CH = 4.2, RX1 = -68, RZ = 10, RH = 5.5;
export const PROJ = { x0: RX1, x1: CX1, z0: -RZ, z1: RZ, h: RH };
export const HW = 2.9;   // demi-largeur des portes de la Formation et de l'Expérience
// Magasin de musique au sud du lobby (porte au nord) ; salle de tennis au sud-est (porte au nord)
export const SHOP = { x0: -10, x1: 10, z0: -72, z1: -54, h: 6, door: [-3, 3], doorH: CH };
export const TENNIS = { x0: 18, x1: 38, z0: -104, z1: -72, h: 6, door: [19.2, 22.4] };
// Formation au nord-est (porte au sud), Expérience (station spatiale) loin à l'ouest (porte à l'est)
export const EDU = { x0: 36, x1: 55, z0: 14, z1: 28, h: 5.5 };
export const EX = (EDU.x0 + EDU.x1) / 2;
export const EXP = { x0: RX1 - 30, x1: RX1 - 12, z0: -10, z1: 10, h: 6 };
export const ROOMS = [PROJ, SHOP, EDU, EXP, TENNIS];
// Murs pleins au-dessus des portes (pour le drone)
export const LINTELS = [
  { z: SHOP.z1, x0: SHOP.door[0], x1: SHOP.door[1], y0: FLOOR + SHOP.doorH, y1: FLOOR + SHOP.h },
  { z: EDU.z0, x0: EX - HW, x1: EX + HW, y0: FLOOR + CH, y1: FLOOR + EDU.h },
  { x: CX1, z0: -CZ, z1: CZ, y0: FLOOR + CH, y1: FLOOR + RH },
  { x: EXP.x1, z0: -HW, z1: HW, y0: FLOOR + CH, y1: FLOOR + EXP.h },
  { z: TENNIS.z1, x0: TENNIS.door[0], x1: TENNIS.door[1], y0: FLOOR + CH, y1: FLOOR + TENNIS.h }
];
// Portes des bâtiments (point juste devant, côté extérieur) : départ des chemins
export const DOORS = {
  projects: [CX1 + 1, 0], shop: [0, SHOP.z1 + 1], edu: [EX, EDU.z0 - 1], exp: [EXP.x1 + 1, 0], tennis: [(TENNIS.door[0] + TENNIS.door[1]) / 2, TENNIS.z1 + 1]
};

const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
export function H(x, z) {
  let y = 2.2 + 2.6 * Math.sin(x * 0.045) * Math.cos(z * 0.05) + 1.1 * Math.sin((x + z) * 0.11) + 0.5 * Math.sin(x * 0.23 - z * 0.17);
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < LAKE.r + 16) { const tb = ss(ld, LAKE.r + 2, LAKE.r + 16); y = (1 + Math.max(ld - LAKE.r, 0) * 0.06) * (1 - tb) + y * tb; }
  if (ld < LAKE.r) { const t = 1 - ld / LAKE.r; y -= 10 * t * t * (3 - 2 * t); }
  const d = Math.hypot(x, z);
  if (d > 140) y += (d - 140) * 0.45 + Math.sin(x * 0.08) * Math.cos(z * 0.07) * (d - 140) * 0.15;
  const bd = Math.hypot(Math.max(RX1 - 6 - x, 0, x + 22), Math.max(Math.abs(z) - RZ - 4, 0));   // esplanade entre le lobby et les Projets
  let w = Math.max(1 - ss(d, 40, 54), 1 - ss(Math.hypot(x - G.x, z - G.z), 20, 32), 1 - ss(bd, 0, 12));
  w = Math.max(w, 1 - ss(Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z), 12, 22));   // terrain plat autour de la fontaine
  for (const q of ROOMS) w = Math.max(w, 1 - ss(Math.hypot(Math.max(q.x0 - 4 - x, 0, x - q.x1 - 4), Math.max(q.z0 - 4 - z, 0, z - q.z1 - 4)), 0, 12));
  return y * (1 - w) + FLOOR * w;
}

// Registres remplis par les modules du monde
export const colliders = [], segs = [], rects = [], platforms = [], animators = [];
export const addCol = (x, z, r, top = FLOOR + 1.8) => colliders.push({ x, z, r, top });
// Masquage progressif (voir perf.js) :
//  - box : salle dessinée quand on est dehors (on voit sa coque) ou à moins de box.m mètres de sa boîte ;
//  - area { x, z, r } : décor extérieur dessiné seulement dehors, et à portée (r + distance d'affichage).
export const cullList = [];
export const regCull = (obj, opt = {}) => cullList.push({ obj, ...opt });
export const addSeg = (ax, az, bx, bz, top = FLOOR + 6) => segs.push({ ax, az, bx, bz, top });

// side : couloir filmé de profil (caméra fixe, quasi 2D) ; v = direction de visée, half = demi-largeur
export const ZONES = [
  { ...PROJ, ceil: FLOOR + RH, cam: [RX1 + 0.6, CX1 + 10, -RZ + 0.5, RZ - 0.5], d: 7 },
  { ...SHOP, ceil: FLOOR + SHOP.h, cam: [SHOP.x0 + 0.6, SHOP.x1 - 0.6, SHOP.z0 + 0.6, SHOP.z1 + 10], d: 6.5 },
  { ...EDU, ceil: FLOOR + EDU.h, cam: [EDU.x0 + 0.6, EDU.x1 - 0.6, EDU.z0 - 10, EDU.z1 - 0.6], d: 6.5 },
  { ...EXP, ceil: FLOOR + EXP.h, cam: [EXP.x0 + 0.6, EXP.x1 + 10, EXP.z0 + 0.6, EXP.z1 - 0.6], d: 6.5 },
  { ...TENNIS, ceil: FLOOR + TENNIS.h, cam: [TENNIS.x0 + 0.6, TENNIS.x1 - 0.6, TENNIS.z0 + 0.6, TENNIS.z1 - 0.6], d: 7 }
];
export const zoneAt = (x, z) => ZONES.find(o => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1);

export function floorAt(x, z, y) {
  let f = H(x, z), swim = false;
  if (f < -0.9) { f = -0.9; swim = true; }
  for (const p of platforms) if (Math.hypot(x - p.x, z - p.z) < p.r && y >= p.top - 0.4) f = Math.max(f, p.top);
  for (const q of rects) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y >= q.top - 0.4) f = Math.max(f, q.top);
  return { f, swim };
}

// Murs du pavillon : on ne traverse que par les ouvertures
function blockedByWall(ox, oz, nx, nz, y, rad) {
  if (y > ROOF) return false;
  const r0 = Math.hypot(ox, oz), r1 = Math.hypot(nx, nz);
  const inner = R - rad, outer = R + rad;
  const crossing = (r0 < inner && r1 >= inner) || (r0 > outer && r1 <= outer) || (r1 > inner && r1 < outer && Math.abs(r1 - R) < Math.abs(r0 - R))
    || (r0 >= inner && r0 <= outer && Math.sign(r1 - R) !== Math.sign(r0 - R));   // déjà dans l'épaisseur du verre : on ne le traverse pas
  const ang = Math.atan2(nx, nz);
  return crossing && !OPEN.some(o => Math.abs(wrap(ang - o.a)) < o.h - rad / R);
}

// Déplace (ox,oz) vers (nx,nz) en tenant compte des obstacles ; renvoie null si bloqué
export function resolve(ox, oz, nx, nz, y, rad, foot) {
  for (const c of colliders) {
    if (y > c.top) continue;
    const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = c.r + rad;
    if (d < m && d > 0.0001) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; }
  }
  for (const s of segs) {
    if (y > s.top) continue;
    const ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez;
    const u = clamp(((nx - s.ax) * ex + (nz - s.az) * ez) / L2, 0, 1);
    const so = ex * (oz - s.az) - ez * (ox - s.ax), sn = ex * (nz - s.az) - ez * (nx - s.ax);
    if (so * sn < 0 && u > 0 && u < 1) return null;
    const px = s.ax + ex * u, pz = s.az + ez * u, dx = nx - px, dz = nz - pz, d = Math.hypot(dx, dz), m = rad + 0.15;
    if (d < m && d > 1e-4) { nx = px + dx / d * m; nz = pz + dz / d * m; }
  }
  nx = clamp(nx, -LIMIT, LIMIT); nz = clamp(nz, -LIMIT, LIMIT);
  // Les poussées hors d'un mur peuvent faire passer de l'autre côté du mur voisin (dans les angles) : on revérifie le trajet final
  for (const s of segs) {
    if (y > s.top) continue;
    const c1 = (nx - ox) * (s.az - oz) - (nz - oz) * (s.ax - ox), c2 = (nx - ox) * (s.bz - oz) - (nz - oz) * (s.bx - ox);
    const c3 = (s.bx - s.ax) * (oz - s.az) - (s.bz - s.az) * (ox - s.ax), c4 = (s.bx - s.ax) * (nz - s.az) - (s.bz - s.az) * (nx - s.ax);
    if (c1 * c2 <= 0 && c3 * c4 < 0) return null;
  }
  if (blockedByWall(ox, oz, nx, nz, y, rad)) return null;
  if (foot && H(nx, nz) - y > 1.2) return null;
  return [nx, nz];
}
