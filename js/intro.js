// Avant chaque jeu : fenêtre « How to play » en 3 étapes, puis compte à rebours 3, 2, 1, GO! (comme au tennis)
import { tone } from './audio.js';

const k = s => s.split(' ').map(x => `<kbd>${x}</kbd>`).join(' ');
const GAMES = {
  guitar: { title: 'Guitar', steps: [
    'Notes slide down four lanes toward the fret buttons at the bottom.',
    `Press ${k('D F J K')} (or the arrow keys, or tap the lane) when a note reaches its button.`,
    'Hit them in time to build your combo and score. <kbd>Esc</kbd> to leave.'] },
  piano: { title: 'Piano', steps: [
    'Notes fall toward the four piano keys at the bottom of the track.',
    `Press ${k('D F J K')} (or the arrow keys, or tap the lane) as each note lands on its key.`,
    'Keep the streak going for a bigger combo. <kbd>Esc</kbd> to leave.'] },
  tennis: { title: 'Tennis', steps: [
    `Move along the baseline with ${k('W A S D')}.`,
    'Aim at the target on the wall with the mouse (or the arrow keys).',
    `Click or press ${k('Space')} as the ball reaches you. Hit the target: it shrinks. Miss the ball 3 times and it's over.`] },
  drone: { title: 'FPV drone', steps: [
    `Fly with ${k('W S')} (up/down), ${k('A D')} (turn) and the arrow keys (move).`,
    'Fly through the glowing rings in order: the arrow points to the next one.',
    `Beat your best time. ${k('M')} switches Easy/Acro, ${k('R')} resets, ${k('F')} lands.`],
    choice: { key: 'droneFx', label: 'Video', options: [['digital', 'Digital', 'drone-digital.jpg'], ['analog', 'Analog', 'drone-analog.jpg']] } },
  plane: { title: 'Plane', steps: [
    `Steer with ${k('A D')}, set your cruise speed with ${k('W S')}, climb or dive with ${k('E Q')}.`,
    `The green arrow points to the next place to visit. Hold ${k('Shift')} for a speed boost.`,
    'Fly over countries to read about them. Drag or use the arrows to look around, scroll to zoom.'],
    choice: { key: 'planeCam', label: 'Camera', options: [['base', 'Default', 'plane-base.jpg'], ['behind', 'Behind', 'plane-behind.jpg'], ['top', 'Top', 'plane-top.jpg']] } },
  parkour: { title: 'Parkour', steps: [
    'The timer starts at GO: jump from platform to platform toward the FINISH ★.',
    `Run with ${k('W A S D')}, sprint with ${k('Shift')}, jump with ${k('Space')}.`,
    'Touch the grass and the run is over. It gets harder and harder: beat your best time!'] },
  board: { title: 'Hoverboard', steps: [
    `Speed up and brake with ${k('W S')}, carve with ${k('A D')}.`,
    `Hold ${k('Shift')} to boost and press ${k('Space')} to jump.`,
    `Surf over the lake and the hills. ${k('F')} to step off.`] }
};

// ---------- Fenêtre « How to play » ----------
const panel = document.createElement('div');
panel.className = 'overlay'; panel.id = 'howto'; panel.hidden = true;
// Même style que les fiches d'info : bandeau bleu brillant, corps blanc, étapes à puces vertes
panel.innerHTML = `<div class="panel glass howto" role="dialog" aria-modal="true" aria-labelledby="htTitle">
  <div class="panel-head"><h2 id="htTitle"></h2><button type="button" class="close" id="htBack" aria-label="Back">×</button></div>
  <div class="panel-body"><ol id="htSteps"></ol><div class="ht-choice" id="htChoice" hidden></div>
    <div class="ht-foot"><button type="button" class="btn" id="htGo">Play ▶</button>
    <label class="wel-lite"><input type="checkbox" id="htSkip"> Don't show this again</label></div></div></div>`;
document.body.append(panel);
const $ = id => panel.querySelector('#' + id);
let pending = null, current = null;
const skipKey = id => 'howto:' + id;
const skipped = id => { try { return localStorage.getItem(skipKey(id)) === '1'; } catch (e) { return false; } };
const seen = new Set();   // pour les fenêtres montrées une seule fois par visite

function close(play) {
  if (panel.hidden) return;
  panel.hidden = true;
  if ($('htSkip').checked) { try { localStorage.setItem(skipKey(current), '1'); } catch (e) { /* stockage indisponible */ } }
  const f = pending; pending = null;
  if (play && f) f();
}
$('htGo').onclick = () => close(true);
$('htBack').onclick = () => close(false);
// Entrée / Espace : jouer ; Échap : retour. On intercepte la touche avant le reste du jeu.
addEventListener('keydown', e => {
  if (panel.hidden) return;
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); close(true); }
  else if (e.code === 'Escape') close(false);
  else if (e.target.closest?.('button, input')) return;
  e.stopImmediatePropagation();
}, true);

export const isHowToOpen = () => !panel.hidden;
// once : une seule fois par visite (planche, arrivée au parcours)
export function howTo(id, play, once = false) {
  if (skipped(id) || (once && seen.has(id))) { play(); return; }
  seen.add(id);
  const g = GAMES[id]; current = id; pending = play;
  $('htTitle').textContent = `How to play · ${g.title}`;
  $('htSteps').innerHTML = g.steps.map((s, i) => `<li><span class="ht-n">${i + 1}</span><span>${s}</span></li>`).join('');
  // Choix proposé avant de jouer (caméra de l'avion), mémorisé dans le navigateur
  const ch = $('htChoice'); ch.hidden = !g.choice;
  if (g.choice) {
    let cur = g.choice.options[0][0];
    try { cur = localStorage.getItem(g.choice.key) || cur; } catch (e) { /* stockage indisponible */ }
    // Une carte par option : capture du jeu au-dessus du nom
    ch.innerHTML = `<span>${g.choice.label}</span><div>` + g.choice.options.map(([k, t, img]) => `<button type="button" data-k="${k}" aria-pressed="${k === cur}"><img src="assets/howto/${img}" alt=""><b>${t}</b></button>`).join('') + '</div>';
    ch.querySelectorAll('button').forEach(b => b.onclick = () => {
      try { localStorage.setItem(g.choice.key, b.dataset.k); } catch (e) { /* stockage indisponible */ }
      ch.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b));
    });
  }
  $('htSkip').checked = false;
  panel.hidden = false; $('htGo').focus();
}

// ---------- Compte à rebours ----------
const big = document.createElement('div'); big.id = 'introBig'; big.hidden = true; document.body.append(big);
const shout = (text, col) => { big.textContent = text; big.style.color = col; big.hidden = false; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); };
const cd = { on: false, t: 0, shown: 0, ready: null, live: null, go: null, hideT: 0 };
// ready : le décompte attend que le jeu soit prêt (Terre chargée) ; live : annulé si l'on quitte le jeu ; go : au « GO! »
export function countdown({ ready = () => true, live = () => true, go = () => {} } = {}) {
  Object.assign(cd, { on: true, t: 3, shown: 0, ready, live, go });
}
export const isCounting = () => cd.on;
export function tickIntro(dt) {
  if (cd.hideT > 0 && (cd.hideT -= dt) <= 0) big.hidden = true;
  if (!cd.on) return;
  if (!cd.live()) { cd.on = false; big.hidden = true; return; }
  if (!cd.ready()) return;
  const n = Math.ceil(cd.t);
  if (n !== cd.shown) { cd.shown = n; shout(String(n), '#ffffff'); tone([523], 'sine', 0.05, 0.15, 0.08); }
  cd.t -= dt;
  if (cd.t <= 0) {
    cd.on = false; shout('GO!', '#b6ff7a'); cd.hideT = 0.8;
    tone([784, 1047], 'triangle', 0.05, 0.25, 0.1); cd.go();
  }
}
