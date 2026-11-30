// Relais en direct pour le jeu de plateforme : chaque joueur envoie sa position
// 20 fois par seconde, le serveur la renvoie aux autres membres de la salle.
"use strict";
const crypto = require("crypto");
const MAX = 4;
const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const salles = new Map(); // code -> Map(socketId -> {id, nom, slot})

function code() {
  for (let i = 0; i < 200; i++) {
    let c = "";
    for (let k = 0; k < 4; k++) c += LETTRES[crypto.randomInt(LETTRES.length)];
    if (!salles.has(c)) return c;
  }
  return null;
}
const nettoyer = (n) => String(n || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
function liste(s) { return [...s.values()].map((j) => ({ id: j.id, nom: j.nom, slot: j.slot })); }

function brancher(io, socket) {
  function quitter() {
    const c = socket.data.pf;
    if (!c) return;
    const s = salles.get(c);
    socket.leave("pf:" + c);
    socket.data.pf = null;
    if (!s) return;
    s.delete(socket.id);
    if (!s.size) salles.delete(c);
    else io.to("pf:" + c).emit("pf:joueurs", liste(s));
  }
  function entrer(c, nom, cb) {
    const s = salles.get(c);
    if (!s) return cb({ err: "Aucune partie avec le code " + c + "." });
    if (s.size >= MAX) return cb({ err: "La partie est complète (4 joueurs)." });
    quitter();
    const pris = new Set([...s.values()].map((j) => j.slot));
    let slot = 0;
    while (pris.has(slot)) slot++;
    s.set(socket.id, { id: socket.id, nom, slot });
    socket.data.pf = c;
    socket.join("pf:" + c);
    cb({ ok: true, code: c, id: socket.id });
    io.to("pf:" + c).emit("pf:joueurs", liste(s));
  }
  socket.on("pf:creer", (m, cb) => {
    if (typeof cb !== "function") return;
    const nom = nettoyer(m && m.nom);
    if (nom.length < 2) return cb({ err: "Indique ton prénom." });
    const c = code();
    if (!c) return cb({ err: "Réessaie dans un instant." });
    salles.set(c, new Map());
    entrer(c, nom, cb);
  });
  socket.on("pf:rejoindre", (m, cb) => {
    if (typeof cb !== "function") return;
    const nom = nettoyer(m && m.nom);
    if (nom.length < 2) return cb({ err: "Indique ton prénom." });
    entrer(String((m && m.code) || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), nom, cb);
  });
  socket.on("pf:etat", (e) => {
    const c = socket.data.pf;
    if (!c || !Array.isArray(e) || e.length !== 8 || !e.every((x) => typeof x === "number" && isFinite(x))) return;
    socket.to("pf:" + c).volatile.emit("pf:etat", { id: socket.id, e, t: Date.now() });
  });
  socket.on("pf:ping", (cb) => typeof cb === "function" && cb(Date.now()));
  socket.on("pf:quitter", quitter);
  socket.on("disconnect", quitter);
}
module.exports = { brancher };
