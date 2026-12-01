// Son du jeu, entièrement fabriqué en code avec le synthétiseur du navigateur : aucun fichier à charger.
// Le navigateur n'autorise le son qu'après un clic ou une touche : on démarre au premier geste.
//
// jouer("saut")                    bruitage
// jouer("saut", { x, y, z })       bruitage situé dans le niveau (plus faible quand c'est loin)
// glissade(true/false)             souffle continu pendant la glissade contre un mur
// Pour ajouter un bruitage : écrire une fonction dans SONS ci-dessous.
import { lireLocal, ecrireLocal } from "./outils.js";

export const volumes = { musique: 0.5, effets: 0.8 };
try { Object.assign(volumes, JSON.parse(lireLocal("pf-son", "{}"))); } catch (e) {}

let analyseur = null;
// Niveau sonore actuel (0 à 1), pour les tests.
export function niveau() { if (!analyseur) return 0; const d = new Float32Array(analyseur.fftSize); analyseur.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return m; }
let ac = null, busEffets = null, busMusique = null, bruitBuf = null, glisseGain = null;
let ecoute = null; // position de l'oreille (le joueur local)

export function positionEcoute(p) { ecoute = p; }

function demarrer() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    const compresseur = ac.createDynamicsCompressor(); // évite la saturation quand tout sonne en même temps
    compresseur.connect(ac.destination);
    analyseur = ac.createAnalyser(); analyseur.fftSize = 2048; compresseur.connect(analyseur);
    busEffets = ac.createGain(); busEffets.connect(compresseur);
    busMusique = ac.createGain(); busMusique.connect(compresseur);
    appliquerVolumes();
    // une seconde de bruit blanc, réutilisée par tous les bruitages « souffle »
    bruitBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = bruitBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === "suspended") ac.resume();
  lancerMusique();
}
["keydown", "mousedown", "touchstart"].forEach((t) => addEventListener(t, demarrer, true));

function appliquerVolumes() {
  if (!ac) return;
  busEffets.gain.setTargetAtTime(volumes.effets * 0.9, ac.currentTime, 0.05);
  busMusique.gain.setTargetAtTime(volumes.musique * 0.35, ac.currentTime, 0.05);
}
export function changerVolume(quoi, v) { volumes[quoi] = v; ecrireLocal("pf-son", JSON.stringify(volumes)); appliquerVolumes(); }

// ---------- Briques de base ----------
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Note dont la hauteur glisse de f1 à f2. sortie : bus (effets par défaut)
function bip(f1, f2, duree, type, vol, t, sortie) {
  t = t || ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || "square";
  o.frequency.setValueAtTime(f1, t);
  if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g); g.connect(sortie || busEffets);
  o.start(t); o.stop(t + duree + 0.02);
}
// Souffle filtré (atterrissage, pas, craquement, percussions)
function souffle(duree, filtre, freq, vol, t, sortie, q) {
  t = t || ac.currentTime;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = bruitBuf;
  f.type = filtre; f.frequency.value = freq; if (q) f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(f); f.connect(g); g.connect(sortie || busEffets);
  s.start(t, Math.random() * 0.5); s.stop(t + duree + 0.02);
}

// ---------- Bruitages ----------
// Chaque fonction reçoit v (volume 0 à 1, déjà réduit avec la distance) et a (une valeur facultative).
const SONS = {
  saut: (v) => bip(280, 620, 0.13, "square", 0.12 * v),
  double: (v) => { bip(480, 980, 0.14, "triangle", 0.22 * v); bip(720, 1450, 0.14, "triangle", 0.1 * v, ac.currentTime + 0.04); },
  mur: (v) => { souffle(0.06, "highpass", 2500, 0.25 * v); bip(240, 760, 0.16, "square", 0.11 * v); },
  atterrir: (v, force) => souffle(0.09, "lowpass", 300 + force * 25, Math.min(0.5, 0.08 + force * 0.02) * v),
  pas: (v) => souffle(0.035, "lowpass", 900, 0.05 * v),
  trampo: (v) => { bip(140, 820, 0.32, "triangle", 0.3 * v); bip(150, 900, 0.32, "sine", 0.15 * v); },
  fragile: (v) => { const t = ac.currentTime; for (let i = 0; i < 4; i++) souffle(0.04, "bandpass", 1200 + Math.random() * 1600, 0.3 * v, t + i * 0.05 + Math.random() * 0.02, null, 3); },
  checkpoint: (v) => { const t = ac.currentTime; [72, 76, 79, 84].forEach((m, i) => bip(hz(m), 0, 0.14, "square", 0.09 * v, t + i * 0.07)); },
  arrivee: (v) => {
    const t = ac.currentTime;
    [[67, 0], [72, .12], [76, .24], [79, .36], [76, .52], [79, .64], [84, .8]].forEach(([m, d], i) => bip(hz(m), 0, i === 6 ? 0.7 : 0.16, "square", 0.1 * v, t + d));
    [[48, 0], [55, .36], [60, .8]].forEach(([m, d]) => bip(hz(m), 0, 0.4, "triangle", 0.25 * v, t + d));
  },
  accroche: (v) => { souffle(0.07, "lowpass", 600, 0.3 * v); bip(180, 120, 0.08, "triangle", 0.2 * v); },
  grimpe: (v) => bip(220, 520, 0.2, "triangle", 0.18 * v),
  clic: (v) => { bip(900, 600, 0.05, "square", 0.08 * v); souffle(0.04, "lowpass", 900, 0.15 * v); },
  declic: (v) => bip(500, 350, 0.05, "square", 0.06 * v),
  porte: (v) => { souffle(0.45, "lowpass", 260, 0.35 * v); bip(90, 70, 0.45, "sawtooth", 0.05 * v); },
  frotte: (v) => souffle(0.18, "bandpass", 420, 0.25 * v, null, null, 1.5),
  plouf: (v) => { souffle(0.35, "lowpass", 900, 0.4 * v); bip(400, 150, 0.2, "sine", 0.15 * v); },
  chute: (v) => bip(700, 70, 0.7, "sine", 0.25 * v)
};

export function jouer(nom, opts) {
  if (!ac || ac.state !== "running" || !SONS[nom] || volumes.effets <= 0) return;
  let v = 1;
  if (opts && opts.x != null && ecoute) {
    const d = Math.hypot(opts.x - ecoute.x, opts.y - ecoute.y, opts.z - ecoute.z);
    v = Math.max(0, 1 - d / 35);
    if (v < 0.03) return;
  }
  SONS[nom](v, opts && opts.force || 0);
}

// Le souffle n'existe que pendant la glissade : rien ne tourne en fond le reste du temps.
let glisseSource = null;
export function glissade(oui) {
  if (!ac || ac.state !== "running") return;
  if (oui && !glisseSource && volumes.effets > 0) {
    glisseSource = ac.createBufferSource(); glisseSource.buffer = bruitBuf; glisseSource.loop = true;
    const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.8;
    glisseGain = ac.createGain(); glisseGain.gain.setValueAtTime(0.0001, ac.currentTime);
    glisseGain.gain.exponentialRampToValueAtTime(0.07, ac.currentTime + 0.05);
    glisseSource.connect(f); f.connect(glisseGain); glisseGain.connect(busEffets); glisseSource.start();
  } else if (!oui && glisseSource) {
    const t = ac.currentTime;
    glisseGain.gain.setValueAtTime(glisseGain.gain.value, t);
    glisseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    glisseSource.stop(t + 0.1); glisseSource = null;
  }
}

// ---------- Musique : petite boucle façon console rétro ----------
// 8 mesures de 16 doubles-croches. Accords Do, La mineur, Fa, Sol, deux fois : mélodie puis arpèges.
const TEMPO = 112, PAS_T = 60 / TEMPO / 4;
const ACCORDS = [[48, 64, 67, 72], [45, 60, 64, 69], [41, 57, 60, 65], [43, 59, 62, 67]];
const _ = null;
const MELODIE = [
  [72, _, 76, _, 79, _, 76, _, 72, _, 74, 76, _, _, _, _],
  [69, _, 72, _, 76, _, 72, _, 69, _, 71, 72, _, _, _, _],
  [69, _, 72, _, 77, _, 76, _, 74, _, 72, _, 69, _, 72, _],
  [71, _, 74, _, 79, _, 77, _, 76, _, 74, _, 71, _, _, _]
];
let musiqueLancee = false, prochain = 0, etape = 0;

function jouerEtape(n, t) {
  const mesure = Math.floor(n / 16) % 8, pas = n % 16, acc = ACCORDS[mesure % 4];
  // basse : fondamentale et octave en alternance
  if (pas % 2 === 0) bip(hz(acc[0] + (pas % 4 === 2 ? 12 : 0)), 0, PAS_T * 1.8, "triangle", 0.5, t, busMusique);
  // batterie
  if (pas === 0 || pas === 8 || (mesure % 4 === 3 && pas === 14)) bip(130, 40, 0.18, "sine", 0.9, t, busMusique);
  if (pas === 4 || pas === 12) { souffle(0.06, "lowpass", 2200, 0.12, t, busMusique); bip(220, 160, 0.06, "triangle", 0.25, t, busMusique); }
  // mélodie (mesures 1 à 4) puis arpèges plus discrets (5 à 8)
  if (mesure < 4) {
    const m = MELODIE[mesure][pas];
    if (m != null) bip(hz(m), 0, PAS_T * 2.6, "square", 0.13, t, busMusique);
  } else if (pas % 2 === 0) {
    bip(hz(acc[1 + (pas / 2) % 3] + 12), 0, PAS_T * 1.5, "square", 0.07, t, busMusique);
  }
}
function planifier() {
  if (ac.state !== "running") return;
  if (volumes.musique <= 0) { prochain = 0; return; }
  if (prochain < ac.currentTime) prochain = ac.currentTime + 0.05;
  while (prochain < ac.currentTime + 0.15) { jouerEtape(etape, prochain); prochain += PAS_T; etape = (etape + 1) % 128; }
}
function lancerMusique() {
  if (musiqueLancee) return;
  musiqueLancee = true;
  setInterval(planifier, 30);
}
