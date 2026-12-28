// Mer façon anime / Aero : dégradé turquoise → bleu profond selon la profondeur, réseau de lumière qui ondule,
// bandes d'écume qui avancent vers les rivages et reflets qui scintillent. Le lagon de Hawaï a sa palette, plus claire et plus scintillante.
import { THREE, H, LAKE, animators } from '../core.js';
import { scene, sky } from '../scene.js';

// Profondeur sous le niveau de la mer (y = 0), précalculée sur la carte : 0 = rivage, 1 = 4 m et plus
const SIZE = 600, N = 256, depth = new Uint8Array(N * N * 4);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = -SIZE / 2 + (i + 0.5) / N * SIZE, z = -SIZE / 2 + (j + 0.5) / N * SIZE;
  depth[(j * N + i) * 4] = Math.round(THREE.MathUtils.clamp(-H(x, z) / 4, 0, 1) * 255);
}
const depthTex = new THREE.DataTexture(depth, N, N, THREE.RGBAFormat);
depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;

const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
  t: { value: 0 }, night: { value: 0 }, depthTex: { value: null }, lake: { value: new THREE.Vector3(LAKE.x, LAKE.z, LAKE.r + 3) }
}]);
uniforms.depthTex.value = depthTex;

const mat = new THREE.ShaderMaterial({
  uniforms, transparent: true, fog: true,
  vertexShader: /* glsl */`
    uniform float t;
    varying vec2 wp; varying vec3 vView; varying float vFogDepth;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      w.y += 0.06 * sin(w.x * 0.21 + t * 1.3) + 0.05 * cos(w.z * 0.17 - t * 1.1);   // houle douce
      wp = w.xz; vView = w.xyz - cameraPosition;
      vec4 mv = viewMatrix * w; vFogDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float t, night; uniform sampler2D depthTex; uniform vec3 lake;
    uniform vec3 fogColor; uniform float fogNear, fogFar;
    varying vec2 wp; varying vec3 vView; varying float vFogDepth;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
    // Distance au bord de cellule (F2 - F1) : donne le réseau de lignes lumineuses des dessins animés
    float cells(vec2 p) {
      vec2 n = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j)), o = 0.5 + 0.45 * sin(t * 0.7 + 6.2831 * hash2(n + g));
        float d = length(g + o - f);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      return f2 - f1;
    }
    void main() {
      float lagoon = 1.0 - smoothstep(lake.z - 6.0, lake.z, distance(wp, lake.xy));   // 1 dans le lagon de Hawaï
      float d = texture2D(depthTex, (wp + 300.0) / 600.0).r;
      // Couleur en aplats (comme une cel), du lagon clair au grand bleu
      float b = floor(d * 4.0 + 0.5) / 4.0; d = mix(d, b, 0.35);
      vec3 col = mix(vec3(0.42, 0.97, 0.90), vec3(0.08, 0.74, 0.98), smoothstep(0.0, 0.45, d));
      col = mix(col, vec3(0.02, 0.38, 0.86), smoothstep(0.45, 1.0, d));
      // Lagon : turquoise lumineux, plus clair au bord, avec des ondes concentriques qui s'élargissent
      vec3 lag = mix(vec3(0.45, 1.0, 0.92), vec3(0.0, 0.78, 0.95), smoothstep(0.0, 0.8, d));
      float ripple = smoothstep(0.82, 1.0, sin(distance(wp, lake.xy) * 0.9 - t * 1.6)) * 0.18;
      col = mix(col, lag + ripple, lagoon);
      // Réseau de lumière qui ondule
      vec2 q = wp * 0.2;
      q += 0.45 * vec2(sin(q.y * 1.7 + t * 0.9), cos(q.x * 1.5 - t * 0.8));   // bords courbes, qui ondulent
      q += 0.25 * vec2(sin(q.y * 3.1 - t * 1.3), cos(q.x * 2.9 + t * 1.1));
      float web = 1.0 - smoothstep(0.02, 0.07, cells(q));
      web = max(web, 0.6 * (1.0 - smoothstep(0.02, 0.06, cells(q * 1.9 + 7.3))));   // second réseau plus fin
      col = mix(col, vec3(0.9, 1.0, 1.0), web * (0.34 - d * 0.18));
      // Écume : liseré blanc au rivage et bandes qui avancent vers la côte
      float edge = 1.0 - smoothstep(0.025, 0.06, d);
      float bands = smoothstep(0.55, 0.8, sin(d * 75.0 + t * 2.4 + sin(wp.x * 0.08 + wp.y * 0.06) * 2.5)) * (1.0 - smoothstep(0.06, 0.2, d)) * step(0.03, d);
      col = mix(col, vec3(1.0), max(edge, bands * 0.85));
      // Reflets qui scintillent
      vec2 c = floor(wp * 0.6); float h = hash(c);
      float deep = smoothstep(0.4, 1.0, d) * (1.0 - lagoon);   // le grand bleu scintille aussi
      float star = step(mix(mix(0.975, 0.94, deep), 0.9, lagoon), h) * smoothstep(0.55, 1.0, sin(t * mix(2.6, 4.0, lagoon) + h * 60.0)) * (1.0 - smoothstep(0.05, 0.16, length(fract(wp * 0.6) - 0.5)));
      // Éclats en croix dans le lagon et au large, qui s'allument et s'éteignent
      vec2 f = fract(wp * 0.35) - 0.5; float h2 = hash(floor(wp * 0.35) + 3.1);
      float cross = max(lagoon, deep * 0.8) * step(mix(0.86, 0.9, deep), h2) * smoothstep(0.7, 1.0, sin(t * 3.3 + h2 * 40.0)) * max(1.0 - smoothstep(0.0, 0.03, abs(f.x)) , 1.0 - smoothstep(0.0, 0.03, abs(f.y))) * (1.0 - smoothstep(0.08, 0.35, length(f)));
      col += star * 0.9 + cross;
      // Vers l'horizon, l'eau prend la couleur du ciel
      float fr = pow(1.0 - abs(normalize(vView).y), 4.0);
      col = mix(col, vec3(0.78, 0.94, 1.0), fr * 0.55);
      // Nuit : eau sombre, reflets bleutés
      col = mix(col, col * vec3(0.22, 0.3, 0.5) + vec3(0.0, 0.03, 0.09), night);
      float a = mix(0.72, 0.95, smoothstep(0.0, 0.35, d));
      col = mix(col, pow(fogColor, vec3(1.0 / 2.2)), smoothstep(fogNear, fogFar, vFogDepth));
      gl_FragColor = vec4(col, a);
    }`
});

const geo = new THREE.PlaneGeometry(SIZE, SIZE, 200, 200); geo.rotateX(-Math.PI / 2);
const sea = new THREE.Mesh(geo, mat); sea.position.y = -0.02; sea.renderOrder = -1;
scene.add(sea);
animators.push(t => { uniforms.t.value = t; uniforms.night.value = sky.material.uniforms.night.value; });
