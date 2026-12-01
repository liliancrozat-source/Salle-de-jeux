// Clavier et souris. Les touches sont lues par leur position physique (e.code) :
// ZQSD sur un clavier AZERTY = WASD sur un QWERTY, sans rien configurer.
import { canvas } from "./rendu.js";

import { T } from "./touches.js";

// Chaque action : la touche choisie par le joueur (touches.js) + la flèche, toujours valable.
const AVANT = () => [T.avancer, "ArrowUp"], ARRIERE = () => [T.reculer, "ArrowDown"];
const GAUCHE = () => [T.gauche, "ArrowLeft"], DROITE = () => [T.droite, "ArrowRight"];
const SAUT = ["Space"];
function estJeu(code) {
  return SAUT.includes(code) || code.startsWith("Arrow") || ["avancer", "reculer", "gauche", "droite", "courir"].some((a) => T[a] === code);
}

const touches = {};
const ecouteurs = {};
export const entrees = {
  actif: true,        // faux quand un menu est ouvert : le perso ne bouge plus
  verrou: false,      // souris capturée
  derniereSouris: -10, // instant (s) du dernier mouvement de caméra à la souris
  capture: null        // fonction qui reçoit la prochaine touche (choix d'une touche dans le menu)
};

export function sur(nom, fn) { (ecouteurs[nom] || (ecouteurs[nom] = [])).push(fn); }
function emettre(nom, a, b) { (ecouteurs[nom] || []).forEach((f) => f(a, b)); }

const une = (liste) => liste.some((k) => k && touches[k]);
// Directions demandées : f = avant (1) / arrière (-1), l = droite (1) / gauche (-1)
export function directions() {
  if (!entrees.actif) return { av: false, re: false, ga: false, dr: false, f: 0, l: 0, courir: false };
  const av = une(AVANT()), re = une(ARRIERE()), ga = une(GAUCHE()), dr = une(DROITE());
  return { av, re, ga, dr, f: (av ? 1 : 0) - (re ? 1 : 0), l: (dr ? 1 : 0) - (ga ? 1 : 0), courir: !!(T.courir && touches[T.courir]) };
}
export function tientSaut() { return entrees.actif && une(SAUT); }
export function relacher() { for (const k in touches) touches[k] = false; }

function dansChamp(e) { const t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT"); }

addEventListener("keydown", (e) => {
  if (entrees.capture) { // on attend la nouvelle touche d'une action
    e.preventDefault(); e.stopPropagation();
    const f = entrees.capture; entrees.capture = null;
    f(e.code === "Escape" ? null : e.code);
    return;
  }
  if (dansChamp(e)) return; // on tape son prénom ou un code
  if (estJeu(e.code)) {
    e.preventDefault();
    if (!entrees.actif) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const deja = touches[e.code];
    touches[e.code] = true;
    if (!deja) {
      if (SAUT.includes(e.code)) emettre("saut");
      if (AVANT().includes(e.code)) emettre("avancer");
      emettre("jeu");
    }
    return;
  }
  if (e.code === "Tab") e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape") emettre("echap"); else emettre("touche", e.code);
}, true);

addEventListener("keyup", (e) => {
  const avant = une(AVANT());
  touches[e.code] = false;
  if (avant && !une(AVANT())) emettre("avancerLache");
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
// Quand la souris est capturée, Échap la libère sans que la page reçoive la touche :
// une libération qu'on n'a pas demandée est donc traitée comme un Échap (ouverture du menu).
let liberationVoulue = false;
document.addEventListener("pointerlockchange", () => {
  const avant = entrees.verrou;
  entrees.verrou = document.pointerLockElement === canvas;
  emettre("verrou", entrees.verrou);
  if (avant && !entrees.verrou && !liberationVoulue) emettre("echap");
  liberationVoulue = false;
});
document.addEventListener("mousemove", (e) => {
  if (!entrees.actif || (!entrees.verrou && !glisse)) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  if (!dx && !dy) return;
  entrees.derniereSouris = performance.now() / 1000;
  emettre("souris", dx, dy);
});

export function libererSouris() { if (document.exitPointerLock && entrees.verrou) { liberationVoulue = true; document.exitPointerLock(); } }
