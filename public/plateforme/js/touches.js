// Touches configurables par le joueur, gardées sur cet ordinateur.
// On enregistre la position physique de la touche (e.code) et on affiche la lettre de SON clavier
// (sur un AZERTY, KeyW s'affiche « Z »). Les flèches marchent toujours en plus pour se déplacer.
import { lireLocal, ecrireLocal } from "./outils.js";

// [action, libellé, touche par défaut (null = aucune)]
export const ACTIONS = [
  ["avancer", "Avancer", "KeyW"],
  ["reculer", "Reculer", "KeyS"],
  ["gauche", "Aller à gauche", "KeyA"],
  ["droite", "Aller à droite", "KeyD"],
  ["courir", "Courir (un appui, reste actif tant qu'on bouge)", null]
];
// Touches qu'on ne peut pas prendre : elles ont déjà un rôle.
export const RESERVEES = new Set(["Escape", "Tab", "KeyM", "KeyR", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const CLE = "pf-touches";
export const T = {};
function parDefaut() { ACTIONS.forEach(([a, , d]) => (T[a] = d)); }
parDefaut();
try {
  const s = JSON.parse(lireLocal(CLE, "null"));
  if (s) ACTIONS.forEach(([a]) => { if (s[a] === null || typeof s[a] === "string") T[a] = s[a]; });
} catch (e) {}

const ecouteurs = [];
export function surChangement(fn) { ecouteurs.push(fn); }
function sauver() { ecrireLocal(CLE, JSON.stringify(T)); ecouteurs.forEach((f) => f()); }

// Attribue une touche ; si une autre action l'avait, elle prend l'ancienne touche (échange).
export function attribuer(action, code) {
  const avant = T[action];
  for (const [a] of ACTIONS) if (a !== action && T[a] === code) T[a] = avant;
  T[action] = code;
  sauver();
}
export function retirer(action) { T[action] = null; sauver(); }
export function touchesParDefaut() { parDefaut(); sauver(); }

// Nom lisible d'une touche, selon la disposition du clavier quand le navigateur la donne.
let carte = null;
if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { carte = m; ecouteurs.forEach((f) => f()); }).catch(() => {});
const NOMS = {
  ShiftLeft: "Maj gauche", ShiftRight: "Maj droite", ControlLeft: "Ctrl gauche", ControlRight: "Ctrl droite",
  AltLeft: "Alt", AltRight: "Alt Gr", CapsLock: "Verr. maj", Enter: "Entrée", Backspace: "Retour arrière",
  MetaLeft: "Cmd / Windows", MetaRight: "Cmd / Windows", Space: "Espace"
};
// Repli si le navigateur ne donne pas la disposition : AZERTY, le plus probable ici
const AZERTY = { KeyQ: "A", KeyA: "Q", KeyW: "Z", KeyZ: "W", Semicolon: "M" };
export function nomTouche(code) {
  if (!code) return "Aucune";
  if (NOMS[code]) return NOMS[code];
  const l = carte && carte.get(code);
  if (l) return l.toUpperCase();
  if (AZERTY[code]) return AZERTY[code];
  return code.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "Pavé ");
}
