// État de la partie du joueur local : chrono, checkpoints, chutes, arrivée, record.
import { monde, surMonde, reinitMonde } from "./monde.js";
import { lireLocal, ecrireLocal } from "./outils.js";

export const partie = { cp: 0, debut: null, fin: null, temps: 0, t: 0, chutes: 0, record: null, nouveauRecord: false };
const ecouteurs = {};
export function surPartie(nom, fn) { (ecouteurs[nom] || (ecouteurs[nom] = [])).push(fn); }
function emettre(nom, a) { (ecouteurs[nom] || []).forEach((f) => f(a)); }

const cleRecord = () => "niveau-" + monde.niveau.id + "-record";
export const aUneArrivee = () => monde.elements.some((e) => e.type === "arrivee");
export const nbCheckpoints = () => Math.max(0, monde.checkpoints.length - 1);

export function nouvellePartie() {
  Object.assign(partie, { cp: 0, debut: null, fin: null, temps: 0, chutes: 0, nouveauRecord: false });
  partie.record = +lireLocal(cleRecord(), 0) || null;
}

// À chaque pas de physique
export function avancerTemps(dt) {
  partie.t += dt;
  if (partie.debut != null && partie.fin == null) partie.temps = partie.t - partie.debut;
}
// Le chrono part au premier mouvement
export function demarrerChrono() { if (partie.debut == null && partie.fin == null) partie.debut = partie.t; }

export function pointDeReapparition() { return monde.checkpoints[partie.cp] || monde.checkpoints[0]; }

export function recommencer() {
  reinitMonde();
  nouvellePartie();
  emettre("recommencer");
}

surMonde("checkpoint", (inst) => {
  if (inst.index <= partie.cp) return;
  for (let i = partie.cp + 1; i <= inst.index; i++) { const c = monde.checkpoints[i]; if (c) c.T.allumer(c, true); }
  partie.cp = inst.index;
  emettre("checkpoint", inst.index);
});

surMonde("arrivee", () => {
  if (partie.fin != null || partie.debut == null) return;
  partie.fin = partie.t;
  const t = partie.temps;
  partie.nouveauRecord = !partie.record || t < partie.record;
  if (partie.nouveauRecord) { partie.record = t; ecrireLocal(cleRecord(), t); }
  emettre("arrivee", t);
});
