// Clavier et souris. Les touches sont lues par leur position physique (e.code) :
// ZQSD sur un clavier AZERTY = WASD sur un QWERTY, sans rien configurer.
import { canvas } from "./rendu.js";

const AVANT = ["KeyW", "KeyZ", "ArrowUp"], ARRIERE = ["KeyS", "ArrowDown"];
const GAUCHE = ["KeyA", "KeyQ", "ArrowLeft"], DROITE = ["KeyD", "ArrowRight"];
const SAUT = ["Space"];
const JEU = new Set([...AVANT, ...ARRIERE, ...GAUCHE, ...DROITE, ...SAUT]);

const touches = {};
const ecouteurs = {};
export const entrees = {
  actif: true,        // faux quand un menu est ouvert : le perso ne bouge plus
  verrou: false,      // souris capturée
  derniereSouris: -10 // instant (s) du dernier mouvement de caméra à la souris
};

export function sur(nom, fn) { (ecouteurs[nom] || (ecouteurs[nom] = [])).push(fn); }
function emettre(nom, a, b) { (ecouteurs[nom] || []).forEach((f) => f(a, b)); }

const une = (liste) => liste.some((k) => touches[k]);
// Directions demandées : f = avant (1) / arrière (-1), l = droite (1) / gauche (-1)
export function directions() {
  if (!entrees.actif) return { av: false, re: false, ga: false, dr: false, f: 0, l: 0 };
  const av = une(AVANT), re = une(ARRIERE), ga = une(GAUCHE), dr = une(DROITE);
  return { av, re, ga, dr, f: (av ? 1 : 0) - (re ? 1 : 0), l: (dr ? 1 : 0) - (ga ? 1 : 0) };
}
export function tientSaut() { return entrees.actif && une(SAUT); }
export function relacher() { for (const k in touches) touches[k] = false; }

function dansChamp(e) { const t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT"); }

addEventListener("keydown", (e) => {
  if (dansChamp(e)) return; // on tape son prénom ou un code
  if (JEU.has(e.code)) {
    e.preventDefault();
    if (!entrees.actif) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const deja = touches[e.code];
    touches[e.code] = true;
    if (!deja) {
      if (SAUT.includes(e.code)) emettre("saut");
      if (AVANT.includes(e.code)) emettre("avancer");
      emettre("jeu");
    }
    return;
  }
  if (e.code === "Tab") e.preventDefault();
  if (!e.repeat) emettre("touche", e.code);
}, true);

addEventListener("keyup", (e) => {
  const avant = une(AVANT);
  touches[e.code] = false;
  if (avant && !une(AVANT)) emettre("avancerLache");
}, true);
addEventListener("blur", () => { relacher(); emettre("avancerLache"); });

// ---------- Souris : caméra ----------
// Souris capturée (clic sur le jeu) ou, si le navigateur refuse, rotation en gardant le bouton appuyé.
let glisse = false;
canvas.addEventListener("mousedown", () => {
  glisse = true;
  emettre("clicJeu");
  if (!entrees.actif || entrees.verrou || !canvas.requestPointerLock) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (x) {}
});
addEventListener("mouseup", () => { glisse = false; });
document.addEventListener("pointerlockchange", () => {
  entrees.verrou = document.pointerLockElement === canvas;
  emettre("verrou", entrees.verrou);
});
document.addEventListener("mousemove", (e) => {
  if (!entrees.actif || (!entrees.verrou && !glisse)) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  if (!dx && !dy) return;
  entrees.derniereSouris = performance.now() / 1000;
  emettre("souris", dx, dy);
});

export function libererSouris() { if (document.exitPointerLock && entrees.verrou) document.exitPointerLock(); }
