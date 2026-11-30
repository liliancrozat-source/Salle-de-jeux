// Relais en direct pour le jeu de plateforme. Le serveur ne calcule rien :
// - chaque joueur envoie sa position 20 fois par seconde, le serveur la renvoie aux autres ;
// - les événements d'éléments (plateforme fragile...) sont datés par le serveur et renvoyés aux autres ;
// - l'hôte (le premier arrivé) choisit le niveau pour tout le monde.
"use strict";
const crypto = require("crypto");
const MAX = 4;
const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const salles = new Map(); // code -> { joueurs: Map(socketId -> {id, nom, slot}), hote, niveau }

function code() {
  for (let i = 0; i < 200; i++) {
    let c = "";
    for (let k = 0; k < 4; k++) c += LETTRES[crypto.randomInt(LETTRES.length)];
    if (!salles.has(c)) return c;
  }
  return null;
}
const nettoyer = (n) => String(n || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
const idNiveau = (n) => (typeof n === "string" && /^[a-z0-9-]{1,40}$/.test(n) ? n : null);
const nettoyerCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
function resume(s) {
  return { joueurs: [...s.joueurs.values()].map((j) => ({ id: j.id, nom: j.nom, slot: j.slot })), hote: s.hote, niveau: s.niveau };
}

function brancher(io, socket) {
  const diffuser = (c, s) => io.to("pf:" + c).emit("pf:joueurs", resume(s));

  function quitter() {
    const c = socket.data.pf;
    if (!c) return;
    const s = salles.get(c);
    socket.leave("pf:" + c);
    socket.data.pf = null;
    if (!s) return;
    s.joueurs.delete(socket.id);
    if (!s.joueurs.size) return salles.delete(c);
    if (s.hote === socket.id) s.hote = s.joueurs.keys().next().value; // l'hôte part : le suivant prend la main
    diffuser(c, s);
  }
  function entrer(c, nom, cb) {
    const s = salles.get(c);
    if (!s) return cb({ err: "Aucune partie avec le code " + c + "." });
    if (s.joueurs.size >= MAX && !s.joueurs.has(socket.id)) return cb({ err: "La partie est complète (4 joueurs)." });
    quitter();
    const pris = new Set([...s.joueurs.values()].map((j) => j.slot));
    let slot = 0;
    while (pris.has(slot)) slot++;
    s.joueurs.set(socket.id, { id: socket.id, nom, slot });
    if (!s.hote || !s.joueurs.has(s.hote)) s.hote = socket.id;
    socket.data.pf = c;
    socket.join("pf:" + c);
    cb(Object.assign({ ok: true, code: c, id: socket.id }, resume(s)));
    diffuser(c, s);
  }

  socket.on("pf:creer", (m, cb) => {
    if (typeof cb !== "function") return;
    const nom = nettoyer(m && m.nom);
    if (nom.length < 2) return cb({ err: "Indique ton prénom." });
    const c = code();
    if (!c) return cb({ err: "Réessaie dans un instant." });
    salles.set(c, { joueurs: new Map(), hote: null, niveau: idNiveau(m && m.niveau) || "essai" });
    entrer(c, nom, cb);
  });
  socket.on("pf:rejoindre", (m, cb) => {
    if (typeof cb !== "function") return;
    const nom = nettoyer(m && m.nom);
    if (nom.length < 2) return cb({ err: "Indique ton prénom." });
    const c = nettoyerCode(m && m.code);
    // après une coupure réseau, la partie a pu se vider entre-temps : on la recrée avec le même code
    if (m && m.reprise && c.length === 4 && !salles.has(c)) salles.set(c, { joueurs: new Map(), hote: null, niveau: idNiveau(m.niveau) || "essai" });
    entrer(c, nom, cb);
  });
  socket.on("pf:etat", (e) => {
    const c = socket.data.pf;
    if (!c || !Array.isArray(e) || e.length !== 8 || !e.every((x) => typeof x === "number" && isFinite(x))) return;
    socket.to("pf:" + c).volatile.emit("pf:etat", { id: socket.id, e, t: Date.now() });
  });
  socket.on("pf:evt", (m) => {
    const c = socket.data.pf;
    if (!c || !m || typeof m !== "object" || !Number.isInteger(m.id) || m.id < 0 || m.id > 100000) return;
    if (JSON.stringify(m).length > 300) return;
    socket.to("pf:" + c).emit("pf:evt", { id: socket.id, m, t: Date.now() });
  });
  socket.on("pf:niveau", (m) => {
    const c = socket.data.pf, s = c && salles.get(c), n = idNiveau(m && m.niveau);
    if (!s || s.hote !== socket.id || !n) return;
    s.niveau = n;
    io.to("pf:" + c).emit("pf:niveau", { niveau: n });
  });
  socket.on("pf:ping", (cb) => typeof cb === "function" && cb(Date.now()));
  socket.on("pf:quitter", quitter);
  socket.on("disconnect", quitter);
}
module.exports = { brancher };
