// Portails magiques dans l'encadrement des portes : voile bleu tourbillonnant qui cache la salle d'à côté
// tant qu'elle n'est pas dessinée. On le traverse librement ; il s'efface quand la caméra passe au travers.
import { THREE, FLOOR, CH, CX0, CZ, HX, HW, SHOP, TENNIS, EDU, EXP, animators } from '../core.js';
import { scene, camera } from '../scene.js';

const vertexShader = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fragmentShader = /* glsl */`
  uniform float t, fade, aspect;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float r = length(p), a = atan(p.y, p.x);
    // Tourbillon et ondes qui partent du centre
    float swirl = 0.5 + 0.5 * sin(a * 4.0 + r * 14.0 - t * 2.2 + sin(r * 6.0 - t) * 1.5);
    float rings = 0.5 + 0.5 * sin(r * 26.0 - t * 3.5);
    vec3 col = mix(vec3(0.02, 0.22, 0.75), vec3(0.15, 0.62, 1.0), swirl * 0.7 + rings * 0.3);
    col = mix(col, vec3(0.55, 0.95, 1.0), smoothstep(0.35, 0.0, r) * (0.35 + 0.25 * sin(t * 2.0)));   // cœur lumineux qui pulse
    // Étincelles qui clignotent
    vec2 c = floor(vUv * vec2(aspect, 1.0) * 14.0); float h = hash(c);
    float spark = step(0.9, h) * smoothstep(0.6, 1.0, sin(t * 3.0 + h * 50.0)) * (1.0 - smoothstep(0.05, 0.2, length(fract(vUv * vec2(aspect, 1.0) * 14.0) - 0.5)));
    col += spark * vec3(0.8, 1.0, 1.0);
    // Liseré brillant sur le pourtour
    float e = min(min(vUv.x, 1.0 - vUv.x) * aspect, min(vUv.y, 1.0 - vUv.y));
    float rim = 1.0 - smoothstep(0.0, 0.07, e);
    col = mix(col, vec3(0.75, 1.0, 1.0), rim);
    gl_FragColor = vec4(col, min(1.0, 0.8 + rim * 0.2 + spark * 0.2) * fade);
  }`;

const portals = [];
// Portail centré en (x, z), largeur w, hauteur h, tourné de ry (0 = plan perpendiculaire à z)
function portal(x, z, w, h, ry) {
  const uniforms = { t: { value: 0 }, fade: { value: 1 }, aspect: { value: w / h } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, FLOOR + h / 2, z); m.rotation.y = ry; m.renderOrder = 4; scene.add(m);
  portals.push({ m, uniforms });
}
portal(CX0, 0, CZ * 2, CH, Math.PI / 2);                                                  // pavillon → couloir des projets
portal(HX, SHOP.z1, SHOP.door[1] - SHOP.door[0], SHOP.doorH, 0);                          // magasin de musique
portal((TENNIS.door[0] + TENNIS.door[1]) / 2, TENNIS.z1, TENNIS.door[1] - TENNIS.door[0], CH, 0);   // salle de tennis
portal(HX, EDU.z0, HW * 2, CH, 0);                                                          // salle des écoles
portal(EXP.x1, 0, HW * 2, CH, Math.PI / 2);                                                 // salle des expériences

const tmp = new THREE.Vector3();
animators.push(t => {
  for (const p of portals) {
    p.uniforms.t.value = t;
    // S'efface quand la caméra est presque dedans (pas de grand aplat bleu en passant)
    p.uniforms.fade.value = THREE.MathUtils.smoothstep(camera.position.distanceTo(p.m.getWorldPosition(tmp)), 1.2, 3.5);
  }
});
