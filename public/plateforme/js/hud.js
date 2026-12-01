// Affichage par-dessus le jeu : chrono, annonces, écran d'arrivée, panneau des réglages, liste des joueurs.
import { R, CURSEURS, sauverReglages, reglagesParDefaut, COULEURS } from "./config.js";
import { chrono, texte } from "./outils.js";
import { partie, nbCheckpoints, aUneArrivee } from "./partie.js";
import { NET, enLigne } from "./reseau.js";
import { monde } from "./monde.js";

const $ = (id) => document.getElementById(id);

// ---------- Bandeau en haut à gauche ----------
let dernier = "";
export function majHud(J) {
  const avecChrono = aUneArrivee();
  const s = [avecChrono ? chrono(partie.temps) : "", J.sprint ? "sprint" : "", partie.chutes, partie.cp, nbCheckpoints(), partie.record, avecChrono].join("|");
  if (s === dernier) return; // on ne touche au texte que s'il a changé
  dernier = s;
  $("h-chrono").hidden = !avecChrono;
  $("h-r-l").hidden = !avecChrono;
  $("h-t").textContent = chrono(partie.temps);
  $("h-v").textContent = J.sprint ? "sprint" : "";
  $("h-c").textContent = partie.chutes;
  $("h-cp-l").hidden = !nbCheckpoints();
  $("h-cp").textContent = partie.cp + " / " + nbCheckpoints();
  $("h-r").textContent = partie.record ? chrono(partie.record) : "–";
}

// ---------- Annonce au centre ----------
let annT = null;
export function annonce(t) {
  const a = $("annonce"); a.textContent = t; a.hidden = false;
  clearTimeout(annT); annT = setTimeout(() => { a.hidden = true; }, 1600);
}

// ---------- Arrivée ----------
export function afficherFin(t) {
  $("f-t").textContent = chrono(t);
  $("f-c").textContent = partie.chutes;
  $("f-r").textContent = partie.nouveauRecord ? "Nouveau record !" : "Record : " + chrono(partie.record);
  $("fin").hidden = false;
}
export function cacherFin() { $("fin").hidden = true; }

// ---------- Nom du niveau ----------
export function afficherNiveau() { $("h-niveau").textContent = monde.niveau.nom; }

// ---------- Message d'accueil « clique pour jouer » ----------
export function majClic(visible) { $("clic").hidden = !visible; }

// ---------- Panneau des réglages (Tab) ----------
const zone = $("curseurs");
function fmt(v, pas) { return pas < 0.1 ? v.toFixed(2) : pas < 1 ? v.toFixed(1) : String(Math.round(v)); }
function exporter() {
  $("export").value = "Réglages bac à sable 3D :\n" + CURSEURS.map((c) => c[1] + " : " + fmt(R[c[0]], c[5]) + (c[2] ? " " + c[2] : "")).join("\n");
  sauverReglages();
}
function construireCurseurs() {
  zone.innerHTML = CURSEURS.map((c) =>
    '<div class="r"><label for="c-' + c[0] + '">' + c[1] + '<output id="o-' + c[0] + '">' + fmt(R[c[0]], c[5]) + (c[2] ? " " + c[2] : "") + '</output></label>' +
    '<input type="range" id="c-' + c[0] + '" min="' + c[3] + '" max="' + c[4] + '" step="' + c[5] + '" value="' + R[c[0]] + '">' + (c[6] ? "<small>" + c[6] + "</small>" : "") + "</div>").join("");
  CURSEURS.forEach((c) => {
    const i = $("c-" + c[0]);
    i.addEventListener("input", () => { R[c[0]] = +i.value; $("o-" + c[0]).textContent = fmt(R[c[0]], c[5]) + (c[2] ? " " + c[2] : ""); exporter(); });
    i.addEventListener("change", () => i.blur());
  });
  exporter();
}
construireCurseurs();
$("b-defaut").onclick = function () { reglagesParDefaut(); construireCurseurs(); this.blur(); };
$("b-copier").onclick = function () {
  const t = $("export"), b = this;
  const fini = () => { b.textContent = "Copié !"; setTimeout(() => { b.textContent = "Copier mes réglages"; }, 1500); };
  const repli = () => { t.select(); document.execCommand("copy"); fini(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(fini, repli); else repli();
  b.blur();
};
export function basculerReglages() { const p = $("panneau"); p.hidden = !p.hidden; return !p.hidden; }
export const reglagesOuverts = () => !$("panneau").hidden;

// ---------- Joueurs en ligne (en bas à droite) ----------
export function majJoueurs() {
  const el = $("joueurs");
  if (!enLigne()) { el.innerHTML = ""; return; }
  el.innerHTML = '<div class="code">Partie <b>' + texte(NET.code) + "</b>" + (NET.ping != null ? " · ping " + NET.ping + " ms" : "") + "</div>" +
    NET.joueurs.map((j) => '<div><i style="background:#' + new THREE.Color(COULEURS[j.slot % 4]).getHexString() + '"></i>' + texte(j.nom) +
      (j.id === NET.moi ? " (toi)" : "") + (j.id === NET.hote ? ' <span class="hote">hôte</span>' : "") + "</div>").join("");
}

// ---------- Rappel des touches (suit les touches choisies dans le menu) ----------
import { T, nomTouche, surChangement } from "./touches.js";
function majAide() {
  $("h-bouger").textContent = [T.avancer, T.gauche, T.reculer, T.droite].map(nomTouche).join("");
  const av = nomTouche(T.avancer);
  $("h-sprint").textContent = T.courir ? nomTouche(T.courir) + " ou " + av + " " + av + " : courir" : av + " " + av + " : courir";
}
surChangement(majAide);
majAide();
