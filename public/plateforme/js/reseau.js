// Coop en ligne. Le serveur ne fait que relayer : chaque joueur calcule sa propre physique et envoie
// sa position 20 fois par seconde. Les événements d'éléments (plateforme fragile qui tombe...) sont datés
// par le serveur pour que tout le monde les joue au même instant. L'hôte (créateur) choisit le niveau.
import { horloge } from "./horloge.js";

export const NET = { socket: null, code: null, moi: null, hote: null, niveau: null, nom: null, ping: null, joueurs: [], dernierEnvoi: 0 };
const ecouteurs = {};
export function surReseau(nom, fn) { (ecouteurs[nom] || (ecouteurs[nom] = [])).push(fn); }
function emettre(nom, a, b) { (ecouteurs[nom] || []).forEach((f) => f(a, b)); }

export const enLigne = () => !!(NET.socket && NET.code);
export const estHote = () => !NET.code || NET.hote === NET.moi;
export const disponible = () => typeof io === "function";

function majSalle(s) {
  NET.joueurs = s.joueurs || NET.joueurs;
  NET.hote = s.hote;
  if (s.niveau && s.niveau !== NET.niveau) { NET.niveau = s.niveau; emettre("niveau", s.niveau); }
  emettre("joueurs", NET.joueurs);
}

function connecter() {
  if (NET.socket) return NET.socket;
  if (!disponible()) return null;
  const so = io({ transports: ["websocket"] });
  NET.socket = so;
  so.on("pf:joueurs", majSalle);
  so.on("pf:niveau", (m) => { NET.niveau = m.niveau; emettre("niveau", m.niveau); }); // l'hôte lance (ou relance) un niveau
  so.on("pf:etat", (m) => emettre("etat", m.id, m));
  so.on("pf:evt", (m) => emettre("evt", Object.assign({}, m.m, { t: m.t, de: m.id })));
  so.on("connect", () => {
    if (!NET.code) return;
    // après une coupure : on revient dans la même partie (recréée si elle s'était vidée)
    so.emit("pf:rejoindre", { code: NET.code, nom: NET.nom, reprise: true, niveau: NET.niveau }, (r) => {
      if (!r || r.err) { NET.code = null; emettre("perdu", (r && r.err) || "Partie perdue"); return; }
      NET.moi = r.id; majSalle(r);
    });
  });
  so.on("disconnect", () => emettre("coupure"));
  // ping et écart d'horloge avec le serveur
  const mesurer = () => {
    if (!so.connected) return;
    const t0 = Date.now();
    so.emit("pf:ping", (ts) => { const t1 = Date.now(), rtt = t1 - t0; NET.ping = rtt; horloge.decalage = ts + rtt / 2 - t1; emettre("ping", rtt); });
  };
  so.on("connect", mesurer);
  setInterval(mesurer, 2000);
  return so;
}

function entrer(msg, donnees) {
  return new Promise((ok, ko) => {
    const so = connecter();
    if (!so) return ko(new Error("Le mode en ligne ne marche que sur le site."));
    so.timeout(8000).emit(msg, donnees, (x, r) => {
      if (x || !r) return ko(new Error("Le serveur ne répond pas. Réessaie dans un instant."));
      if (r.err) return ko(new Error(r.err));
      NET.code = r.code; NET.moi = r.id; NET.nom = donnees.nom; NET.niveau = r.niveau;
      majSalle(r);
      ok(r);
    });
  });
}
export const creerPartie = (nom, niveau) => entrer("pf:creer", { nom, niveau });
export const rejoindrePartie = (code, nom) => entrer("pf:rejoindre", { code, nom });

export function quitterPartie() {
  if (NET.socket && NET.code) NET.socket.emit("pf:quitter");
  NET.code = null; NET.hote = null; NET.joueurs = [];
  emettre("joueurs", []);
}

// Position du joueur local, 20 fois par seconde au maximum.
export function envoyerEtat(J) {
  if (!enLigne()) return;
  const t = performance.now(); if (t - NET.dernierEnvoi < 50) return; NET.dernierEnvoi = t;
  NET.socket.volatile.emit("pf:etat", [+J.p.x.toFixed(3), +J.p.y.toFixed(3), +J.p.z.toFixed(3), +J.angle.toFixed(3),
    +Math.hypot(J.v.x, J.v.z).toFixed(2), +J.v.y.toFixed(2), J.sol ? 1 : J.accroche || J.grimpe ? 3 : J.glisse ? 2 : 0, J.sprint ? 1 : 0]);
}
// Événement d'un élément du niveau ({ id, ... }), relayé aux autres avec l'heure du serveur.
export function envoyerEvt(m) { if (enLigne()) NET.socket.emit("pf:evt", m); }
// L'hôte change de niveau pour tout le monde.
export function choisirNiveau(id) { if (enLigne() && estHote()) NET.socket.emit("pf:niveau", { niveau: id }); }
