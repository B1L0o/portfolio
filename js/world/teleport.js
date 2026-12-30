// Téléportation : une cabine dans le pavillon et la porte de l'Aloha Tower à Hawaï, chacune fermée par un voile
// bleu magique ; on entre dans l'une et on ressort devant l'autre.
import { THREE, C, H, addSeg, animators } from '../core.js';
import { scene, camera } from '../scene.js';
import { whiteGloss, rbox, canvasTex } from '../materials.js';
import { P } from '../player.js';
import { rig, snapCamera } from '../camera.js';
import { isRiding } from '../board.js';
import { bubbleBurst } from '../bubbles.js';
import { tone } from '../audio.js';
import { TOWER } from './aloha.js';
import { makeLabel, faceCamera } from '../interact.js';

// ---------- Voile magique : tourbillon bleu, ondes, étincelles, liseré lumineux ----------
const veilVert = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const veilFrag = /* glsl */`
  uniform float t, fade, aspect, arch;   // arch = 1 : voile découpé en arche (rectangle surmonté d'un demi-cercle)
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    if (arch > 0.5) { vec2 q = vec2((vUv.x - 0.5) * aspect, vUv.y - (1.0 - aspect * 0.5)); if (q.y > 0.0 && length(q) > aspect * 0.5) discard; }
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float r = length(p), a = atan(p.y, p.x);
    float swirl = 0.5 + 0.5 * sin(a * 4.0 + r * 14.0 - t * 2.2 + sin(r * 6.0 - t) * 1.5);
    float rings = 0.5 + 0.5 * sin(r * 26.0 - t * 3.5);
    vec3 col = mix(vec3(0.02, 0.22, 0.75), vec3(0.15, 0.62, 1.0), swirl * 0.7 + rings * 0.3);
    col = mix(col, vec3(0.55, 0.95, 1.0), smoothstep(0.35, 0.0, r) * (0.35 + 0.25 * sin(t * 2.0)));
    vec2 g = vUv * vec2(aspect, 1.0) * 10.0; float h = hash(floor(g));
    float spark = step(0.9, h) * smoothstep(0.6, 1.0, sin(t * 3.0 + h * 50.0)) * (1.0 - smoothstep(0.05, 0.2, length(fract(g) - 0.5)));
    col += spark * vec3(0.8, 1.0, 1.0);
    float e = min(min(vUv.x, 1.0 - vUv.x) * aspect, min(vUv.y, 1.0 - vUv.y));
    float rim = 1.0 - smoothstep(0.0, 0.07, e);
    col = mix(col, vec3(0.75, 1.0, 1.0), rim);
    gl_FragColor = vec4(col, min(1.0, 0.8 + rim * 0.2 + spark * 0.2) * fade);
  }`;

// ---------- Cabine : coque blanche arrondie, liserés cyan, enseigne ; ouverture vers +z local ----------
const W = 2.0, D = 1.8, HT = 3.0;
const trim = new THREE.MeshBasicMaterial({ color: C(0x5cf0ff) });
// Enseigne : « TELEPORT » et la destination
const signTex = dest => canvasTex(512, 160, g => {
  const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#46dcff'); gr.addColorStop(1, '#0058d0');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 160); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 512, 66);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '60px "Varela Round", "Segoe UI", sans-serif'; g.fillText('✦ TELEPORT ✦', 256, 58);
  g.fillStyle = '#c8ffd0'; g.font = '38px "Varela Round", "Segoe UI", sans-serif'; g.fillText(`→ ${dest}`, 256, 124);
});
const booths = [];
function booth(x, z, face, label) {
  const y = Math.max(H(x, z), 0);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = face; scene.add(g);
  const add = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.2, 40), whiteGloss), 0, 0.1, 0);
  add(new THREE.Mesh(rbox(W, HT, 0.16, 0.08), whiteGloss), 0, 0.2 + HT / 2, -D / 2);
  [-1, 1].forEach(s => { const w = add(new THREE.Mesh(rbox(D, HT, 0.16, 0.08), whiteGloss), s * W / 2, 0.2 + HT / 2, 0); w.rotation.y = Math.PI / 2; });
  const roof = add(new THREE.Mesh(rbox(W + 0.5, D + 0.5, 0.3, 0.2), whiteGloss), 0, 0.2 + HT + 0.15, 0); roof.rotation.x = -Math.PI / 2;
  [[0, 0.24, D / 2 + 0.02, W, 0.06, 0.06], [0, 0.2 + HT - 0.05, D / 2 + 0.02, W, 0.08, 0.08]].forEach(([px, py, pz, w, h, d]) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trim), px, py, pz));
  [-1, 1].forEach(s => add(new THREE.Mesh(new THREE.BoxGeometry(0.08, HT, 0.08), trim), s * (W / 2 - 0.02), 0.2 + HT / 2, D / 2 + 0.02));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshBasicMaterial({ map: signTex(label) })); sign.position.set(0, 0.2 + HT + 0.6, D / 2 + 0.1); g.add(sign);
  // Voile bleu dans l'ouverture, et un second au fond pour cacher l'intérieur
  const uniforms = { t: { value: 0 }, fade: { value: 1 }, aspect: { value: (W - 0.2) / (HT - 0.2) }, arch: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: veilVert, fragmentShader: veilFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, HT - 0.2), mat); veil.position.set(0, 0.3 + (HT - 0.2) / 2, D / 2 - 0.05); veil.renderOrder = 4; g.add(veil);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, HT - 0.2), mat); back.position.set(0, 0.3 + (HT - 0.2) / 2, -D / 2 + 0.1); back.renderOrder = 3; g.add(back);
  // Murs : on n'entre que par le voile
  const wpt = (lx, lz) => [x + Math.cos(face) * lx + Math.sin(face) * lz, z - Math.sin(face) * lx + Math.cos(face) * lz];
  const top = y + HT + 0.5;
  addSeg(...wpt(-W / 2, -D / 2), ...wpt(W / 2, -D / 2), top);
  addSeg(...wpt(-W / 2, -D / 2), ...wpt(-W / 2, D / 2), top);
  addSeg(...wpt(W / 2, -D / 2), ...wpt(W / 2, D / 2), top);
  // Étiquette flottante au-dessus de la cabine (comme les autres), visible en s'approchant ; on entre simplement dedans
  const tag = makeLabel(`Teleport → ${label}`), [tx, tz] = wpt(0, D / 2 + 0.3);
  tag.position.set(tx, y + HT + 1.7, tz);
  const b = { x, y, z, face, uniforms, veil, label, out: wpt(0, D / 2 + 2.2), tag, ty: y + HT + 1.7, s: 0, v: 0 };
  booths.push(b);
  return b;
}

// Pavillon : côté est, ouverture tournée vers le centre ; Hawaï : à côté du point d'arrivée, face à la plage
const lobby = booth(17, -3, Math.atan2(-17, 3), 'Hawaii');
// Hawaï : la porte de l'Aloha Tower est le portail (arche de 3,6 m sur 5 m, voile découpé en arche)
const hawaii = (() => {
  const f = TOWER.face, ox = TOWER.x, oy = TOWER.y - 0.1, oz = TOWER.z;
  const wpt = (lx, lz) => [ox + Math.cos(f) * lx + Math.sin(f) * lz, oz - Math.sin(f) * lx + Math.cos(f) * lz];
  const AW = 3.6, AH = 5.0;
  const uniforms = { t: { value: 0 }, fade: { value: 1 }, aspect: { value: AW / AH }, arch: { value: 1 } };
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(AW, AH), new THREE.ShaderMaterial({ uniforms, vertexShader: veilVert, fragmentShader: veilFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const [vx, vz] = wpt(0, 5.53); veil.position.set(vx, oy + 0.2 + AH / 2, vz); veil.rotation.y = f; veil.renderOrder = 4; scene.add(veil);
  const tag = makeLabel('Teleport → Lobby'), [tx, tz] = wpt(0, 6.2); tag.position.set(tx, oy + 9.2, tz);
  const [cx, cz] = wpt(0, 0);
  return { x: cx, y: H(...wpt(0, 9)), z: cz, face: f, uniforms, veil, label: 'Lobby', out: wpt(0, 9.2), tag, ty: oy + 9.2, s: 0, v: 0,
    // On passe la porte en s'en approchant (la tour est un cylindre de collision de 6,6 m de rayon)
    inside: (lx, lz) => Math.abs(lx) < 1.5 && lz > 5 && lz < 7.4 };
})();
booths.push(hawaii);
lobby.to = hawaii; hawaii.to = lobby;

// ---------- Téléportation : éclair bleu, bulles, et on ressort devant l'autre cabine ----------
const flash = document.createElement('div'); flash.id = 'tpFlash'; document.body.append(flash);
let cool = 0;
function go(from) {
  if (cool > 0 || isRiding()) return;
  const to = from.to;
  cool = 1.2;
  bubbleBurst(P.pos.x, P.pos.y + 1, P.pos.z, 24, 3, 2, 0.16, 1);
  P.pos.set(to.out[0], to.y, to.out[1]); P.vx = P.vz = P.vy = 0; P.face = to.face;
  rig.yaw = to.face + Math.PI; rig.pitch = 0.2; rig.idle = 0; snapCamera(P.pos);
  bubbleBurst(P.pos.x, P.pos.y + 1, P.pos.z, 30, 3.5, 2.5, 0.18, 1.2);
  tone([523, 784, 1047, 1568], 'sine', 0.05, 0.5, 0.08);
  flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
}

const tmp = new THREE.Vector3();
animators.push((t, dt) => {
  cool -= dt;
  for (const b of booths) {
    b.uniforms.t.value = t;
    const near = Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < 11 ? 1 : 0;
    b.v += (near - b.s) * 160 * dt - b.v * 13 * dt; b.s = Math.max(0, b.s + b.v * dt);   // petit rebond à l'apparition
    b.tag.visible = b.s > 0.02; b.tag.scale.setScalar(2.2 * b.s);
    b.tag.position.y = b.ty + Math.sin(t * 1.6 + b.x) * 0.12; faceCamera(b.tag, dt, t);
    b.uniforms.fade.value = THREE.MathUtils.smoothstep(camera.position.distanceTo(b.veil.getWorldPosition(tmp)), 0.8, 2.5);
    // Entrer dans la cabine déclenche le voyage
    const dx = P.pos.x - b.x, dz = P.pos.z - b.z, lx = Math.cos(b.face) * dx - Math.sin(b.face) * dz, lz = Math.sin(b.face) * dx + Math.cos(b.face) * dz;
    const inside = b.inside ? b.inside(lx, lz) : Math.abs(lx) < W / 2 - 0.2 && lz > -D / 2 && lz < D / 2 - 0.1;
    if (inside && Math.abs(P.pos.y - b.y) < 2.5) go(b);
  }
});
