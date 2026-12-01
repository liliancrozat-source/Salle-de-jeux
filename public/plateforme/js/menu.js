// Menu (au lancement, puis touche M) : prénom, choix du niveau, solo ou partie en ligne.
// En ligne, seul l'hôte choisit le niveau ; les autres voient lequel est lancé.
import { NIVEAUX } from "./niveaux/index.js";
import { NET, enLigne, estHote, creerPartie, rejoindrePartie, quitterPartie } from "./reseau.js";
import { texte, lireLocal, ecrireLocal } from "./outils.js";
import { monde } from "./monde.js";
import { ACTIONS, RESERVEES, T, attribuer, retirer, touchesParDefaut, nomTouche, surChangement } from "./touches.js";
import { entrees } from "./entrees.js";
import { volumes, changerVolume } from "./son.js";

const $ = (id) => document.getElementById(id);
let actions = null, choix = lireLocal("pf-niveau", NIVEAUX[0].id), enJeu = false;
if (!NIVEAUX.some((n) => n.id === choix)) choix = NIVEAUX[0].id;

export const menuOuvert = () => !$("menu").hidden;

function erreur(t) { $("m-err").textContent = t || ""; }
function nom() {
  const n = $("m-nom").value.trim().slice(0, 14);
  if (n.length < 2) { erreur("Indique ton prénom."); $("m-nom").focus(); return null; }
  ecrireLocal("pf-nom", n);
  return n;
}

function dessinerNiveaux() {
  const peutChoisir = estHote();
  const actuel = enLigne() ? NET.niveau : choix;
  $("m-niveaux").innerHTML = NIVEAUX.map((n) =>
    '<button type="button" class="niv' + (n.id === actuel ? " on" : "") + '" data-id="' + n.id + '"' + (peutChoisir ? "" : " disabled") + ">" +
    "<b>" + texte(n.nom) + "</b><span>" + texte(n.description || "") + "</span></button>").join("");
  $("m-niveaux").querySelectorAll(".niv").forEach((b) => {
    b.onclick = () => { choix = b.dataset.id; ecrireLocal("pf-niveau", choix); dessinerNiveaux(); majBoutons(); };
  });
  $("m-niv-aide").textContent = enLigne() && !peutChoisir ? "C'est l'hôte de la partie qui choisit le niveau." : "";
}

function majBoutons() {
  const ligne = enLigne();
  $("m-hors-ligne").hidden = ligne;
  $("m-en-ligne").hidden = !ligne;
  $("m-reprendre").hidden = !enJeu;
  if (ligne) {
    $("m-partie").innerHTML = "Partie <b>" + texte(NET.code) + "</b> · " + NET.joueurs.length + " joueur" + (NET.joueurs.length > 1 ? "s" : "") + " sur 4";
    const lancer = $("m-lancer");
    lancer.hidden = !estHote();
    lancer.textContent = choix === NET.niveau ? "Relancer ce niveau pour tout le monde" : "Lancer ce niveau pour tout le monde";
  } else {
    $("m-solo").textContent = enJeu && monde.niveau && choix === monde.niveau.id ? "Recommencer seul" : "Jouer seul";
  }
}

// partieEnCours : faux au tout premier affichage (le niveau tourne derrière mais on n'a pas encore joué)
export function ouvrirMenu(partieEnCours) {
  enJeu = partieEnCours !== false && !!monde.niveau;
  if (enLigne()) choix = NET.niveau;
  onglet("partie");
  dessinerNiveaux(); majBoutons();
  $("menu").hidden = false;
  actions.ouvert(true);
}
export function fermerMenu() { entrees.capture = null; $("menu").hidden = true; actions.ouvert(false); }

// ---------- Onglets ----------
function onglet(nom) {
  if (nom === "reglages") { fermerMenu(); actions.reglages(); return; }
  document.querySelectorAll("#menu .onglets button").forEach((b) => b.classList.toggle("on", b.dataset.onglet === nom));
  $("m-onglet-partie").hidden = nom !== "partie";
  $("m-onglet-touches").hidden = nom !== "touches";
  $("m-onglet-son").hidden = nom !== "son";
  entrees.capture = null; erreur("");
  if (nom === "touches") dessinerTouches();
}

// ---------- Touches ----------
let enAttente = null;
function dessinerTouches() {
  $("m-touches").innerHTML = ACTIONS.map(([a, libelle]) => {
    const attente = enAttente === a;
    const sous = a === "courir" && !T.courir ? "<small>Sans touche : double appui sur avancer</small>" : "";
    return '<div class="touche"><span>' + texte(libelle) + sous + "</span>" +
      '<button type="button" class="k' + (attente ? " attente" : "") + '" data-action="' + a + '">' + (attente ? "Appuie sur une touche…" : texte(nomTouche(T[a]))) + "</button>" +
      (a === "courir" && T.courir ? '<button type="button" class="x" data-retirer="courir" aria-label="Retirer la touche">×</button>' : "") + "</div>";
  }).join("");
  $("m-touches").querySelectorAll("button.k").forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.action;
      enAttente = a; erreur(""); dessinerTouches();
      entrees.capture = (code) => {
        enAttente = null;
        if (code && RESERVEES.has(code)) erreur("« " + nomTouche(code) + " » sert déjà à autre chose (sauter, menu, recommencer, flèches).");
        else if (code) { erreur(""); attribuer(a, code); }
        dessinerTouches();
      };
    };
  });
  $("m-touches").querySelectorAll("button.x").forEach((b) => { b.onclick = () => { retirer(b.dataset.retirer); dessinerTouches(); }; });
}
surChangement(() => { if (menuOuvert() && !$("m-onglet-touches").hidden) dessinerTouches(); });
// Rafraîchit le menu s'il est ouvert (un joueur arrive, l'hôte change...).
export function majMenu() { if (menuOuvert()) { if (enLigne() && !estHote()) choix = NET.niveau; dessinerNiveaux(); majBoutons(); } }

export function initMenu(a) {
  actions = a;
  $("m-nom").value = lireLocal("pf-nom", "");
  $("m-solo").onclick = () => { fermerMenu(); actions.jouer(choix); };
  $("m-creer").onclick = async () => {
    const n = nom(); if (!n) return;
    erreur(""); $("m-creer").disabled = true;
    try { await creerPartie(n, choix); fermerMenu(); actions.jouer(NET.niveau); actions.annonce("Partie " + NET.code); }
    catch (e) { erreur(e.message); }
    $("m-creer").disabled = false;
  };
  $("m-rejoindre").onclick = async () => {
    const n = nom(); if (!n) return;
    const c = $("m-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length !== 4) return erreur("Le code fait 4 caractères.");
    erreur(""); $("m-rejoindre").disabled = true;
    try { await rejoindrePartie(c, n); fermerMenu(); actions.jouer(NET.niveau); actions.annonce("Partie " + NET.code); }
    catch (e) { erreur(e.message); }
    $("m-rejoindre").disabled = false;
  };
  $("m-code").addEventListener("keydown", (e) => { if (e.key === "Enter") $("m-rejoindre").click(); });
  $("m-lancer").onclick = () => { actions.lancerPourTous(choix); fermerMenu(); };
  $("m-quitter").onclick = () => { quitterPartie(); actions.quitte(); dessinerNiveaux(); majBoutons(); };
  $("m-reprendre").onclick = fermerMenu;
  document.querySelectorAll("#menu .onglets button").forEach((b) => { b.onclick = () => onglet(b.dataset.onglet); });
  ["musique", "effets"].forEach((q) => {
    const i = $("m-vol-" + q), o = $("o-vol-" + q);
    const aff = () => { o.textContent = Math.round(volumes[q] * 100) + " %"; };
    i.value = volumes[q]; aff();
    i.addEventListener("input", () => { changerVolume(q, +i.value); aff(); });
  });
  $("m-touches-defaut").onclick = () => { touchesParDefaut(); erreur(""); dessinerTouches(); };
}
