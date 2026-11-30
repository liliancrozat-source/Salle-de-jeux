// Serveur des jeux : sert les pages et fait tourner les parties en direct (Socket.io).
// Chaque jeu est un module dans ./jeux qui contient toute sa logique ; le serveur
// ne gère que les salles (code, joueurs, reconnexion) et l'envoi des états.
const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");
const partage = require("./partage");
const plateforme = require("./plateforme-reseau");

const JEUX = {
  "qui-de-nous": require("./jeux/qui-de-nous"),
  "loup-garou": require("./jeux/loup-garou"),
};

const app = express();
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/sante", (req, res) => res.send("ok"));
const serveur = http.createServer(app);
const io = new Server(serveur, { pingInterval: 10000, pingTimeout: 20000 });

// ---------- Salles ----------
const salles = new Map(); // code -> salle
const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const INACTIVITE_MAX = 6 * 3600 * 1000;

function nouveauCode() {
  for (let i = 0; i < 200; i++) {
    let c = "";
    for (let k = 0; k < 4; k++) c += LETTRES[crypto.randomInt(LETTRES.length)];
    if (!salles.has(c)) return c;
  }
  throw new Error("plus de code libre");
}
function nettoyerNom(n) {
  return String(n || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
}
function nettoyerToken(t) {
  return String(t || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64);
}
function joueurDe(salle, token) {
  return salle.joueurs.find((j) => j.token === token);
}
function infoSalle(salle) {
  return {
    code: salle.code,
    jeu: salle.jeu,
    etat: salle.etat,
    createur: salle.createur,
    reglages: salle.reglages,
    joueurs: salle.joueurs.map((j) => ({ pid: j.pid, nom: j.nom, connecte: j.sockets.size > 0 })),
  };
}
function diffuser(salle) {
  salle.maj = Date.now();
  const mod = JEUX[salle.jeu];
  const base = infoSalle(salle);
  for (const j of salle.joueurs) {
    const vue = salle.etat === "jeu" && salle.S ? mod.vue(salle.S, j.pid) : null;
    for (const sid of j.sockets) io.to(sid).emit("etat", { ...base, moi: j.pid, vue, now: Date.now() });
  }
  programmerReveil(salle);
}
// Certains jeux ont des chronos gérés par le serveur (ex. petit bac)
function programmerReveil(salle) {
  clearTimeout(salle.reveil);
  const mod = JEUX[salle.jeu];
  if (salle.etat !== "jeu" || !salle.S || !mod.prochainReveil) return;
  const t = mod.prochainReveil(salle.S);
  if (!t) return;
  salle.reveil = setTimeout(() => {
    if (!salles.has(salle.code) || !salle.S) return;
    if (mod.tic(salle.S, Date.now())) diffuser(salle);
    else programmerReveil(salle);
  }, Math.max(50, t - Date.now()));
}
function attacher(socket, salle, joueur) {
  if (socket.data.salle && socket.data.salle !== salle.code) detacher(socket);
  socket.data.salle = salle.code;
  socket.data.token = joueur.token;
  joueur.sockets.add(socket.id);
  socket.join(salle.code);
}
function detacher(socket) {
  const salle = salles.get(socket.data.salle);
  if (salle) {
    const j = joueurDe(salle, socket.data.token);
    if (j) j.sockets.delete(socket.id);
    socket.leave(salle.code);
    diffuser(salle);
  }
  socket.data.salle = null;
}

io.on("connection", (socket) => {
  partage.brancher(socket);
  plateforme.brancher(io, socket);
  const rep = (cb, x) => typeof cb === "function" && cb(x);
  const maSalle = () => salles.get(socket.data.salle);
  const moi = () => {
    const s = maSalle();
    return s && joueurDe(s, socket.data.token);
  };

  socket.on("creer", (m, cb) => {
    const mod = JEUX[m && m.jeu];
    const nom = nettoyerNom(m && m.nom), token = nettoyerToken(m && m.token);
    if (!mod) return rep(cb, { err: "Jeu inconnu." });
    if (nom.length < 2) return rep(cb, { err: "Indique ton prénom." });
    if (token.length < 8) return rep(cb, { err: "Recharge la page." });
    const code = nouveauCode();
    const salle = {
      code, jeu: m.jeu, etat: "lobby", createur: "j1", reglages: mod.reglages(m.reglages || {}),
      joueurs: [{ pid: "j1", token, nom, sockets: new Set() }], S: null, maj: Date.now(),
    };
    salles.set(code, salle);
    attacher(socket, salle, salle.joueurs[0]);
    rep(cb, { ok: true, code });
    diffuser(salle);
  });

  socket.on("rejoindre", (m, cb) => {
    const code = String((m && m.code) || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const salle = salles.get(code);
    const token = nettoyerToken(m && m.token), nom = nettoyerNom(m && m.nom);
    if (!salle || salle.jeu !== (m && m.jeu)) return rep(cb, { err: "Aucune partie avec le code " + code + "." });
    let j = joueurDe(salle, token);
    if (!j) {
      // simple reprise (rechargement de page) : on ne crée pas de joueur sans prénom
      if (m.reprise) return rep(cb, { err: "Tu ne fais plus partie de cette partie." });
      if (salle.etat !== "lobby") return rep(cb, { err: "Cette partie a déjà commencé." });
      const mod = JEUX[salle.jeu];
      const max = salle.reglages.joueurs || mod.MAX;
      if (salle.joueurs.length >= max) return rep(cb, { err: "La partie est complète (" + max + " joueurs)." });
      if (nom.length < 2) return rep(cb, { err: "Indique ton prénom." });
      if (salle.joueurs.some((x) => x.nom.toLowerCase() === nom.toLowerCase()))
        return rep(cb, { err: "Quelqu'un s'appelle déjà « " + nom + " ». Ajoute une initiale." });
      const pris = new Set(salle.joueurs.map((x) => x.pid));
      let k = 1;
      while (pris.has("j" + k)) k++;
      j = { pid: "j" + k, token, nom, sockets: new Set() };
      salle.joueurs.push(j);
    }
    attacher(socket, salle, j);
    rep(cb, { ok: true, code });
    diffuser(salle);
  });

  socket.on("quitter", (m, cb) => {
    const salle = maSalle(), j = moi();
    if (salle && j && salle.etat === "lobby") {
      salle.joueurs = salle.joueurs.filter((x) => x !== j);
      if (salle.createur === j.pid && salle.joueurs.length) salle.createur = salle.joueurs[0].pid;
      socket.leave(salle.code);
      socket.data.salle = null;
      if (!salle.joueurs.length) salles.delete(salle.code);
      else diffuser(salle);
    } else detacher(socket);
    rep(cb, { ok: true });
  });

  socket.on("regler", (m) => {
    const salle = maSalle(), j = moi();
    if (!salle || !j || salle.etat !== "lobby" || j.pid !== salle.createur) return;
    salle.reglages = JEUX[salle.jeu].reglages({ ...salle.reglages, ...(m || {}) });
    diffuser(salle);
  });

  socket.on("lancer", (m, cb) => {
    const salle = maSalle(), j = moi();
    if (!salle || !j || salle.etat !== "lobby" || j.pid !== salle.createur) return rep(cb, { err: "Seul l'hôte peut lancer." });
    const mod = JEUX[salle.jeu];
    if (salle.joueurs.length < mod.MIN) return rep(cb, { err: "Il faut au moins " + mod.MIN + " joueurs." });
    salle.S = mod.nouveau(salle.joueurs.map((x) => ({ pid: x.pid, nom: x.nom })), salle.reglages);
    salle.etat = "jeu";
    rep(cb, { ok: true });
    diffuser(salle);
  });

  socket.on("action", (m) => {
    const salle = maSalle(), j = moi();
    if (!salle || !j || salle.etat !== "jeu" || !salle.S) return;
    if (JEUX[salle.jeu].agir(salle.S, j.pid, m || {})) diffuser(salle);
  });

  socket.on("forcer", (m) => {
    const salle = maSalle(), j = moi();
    if (!salle || !j || salle.etat !== "jeu" || !salle.S) return;
    if (JEUX[salle.jeu].forcer(salle.S, j.pid, m && m.cle)) diffuser(salle);
  });

  socket.on("rejouer", () => {
    const salle = maSalle(), j = moi();
    if (!salle || !j || salle.etat !== "jeu" || !salle.S || !JEUX[salle.jeu].fini(salle.S)) return;
    salle.S = JEUX[salle.jeu].nouveau(salle.joueurs.map((x) => ({ pid: x.pid, nom: x.nom })), salle.reglages);
    diffuser(salle);
  });

  socket.on("disconnect", () => detacher(socket));
});

// Ménage : on supprime les salles abandonnées
setInterval(() => {
  const t = Date.now();
  for (const [code, s] of salles) {
    const vide = s.joueurs.every((j) => j.sockets.size === 0);
    if (t - s.maj > INACTIVITE_MAX || (vide && t - s.maj > 3600 * 1000)) {
      clearTimeout(s.reveil);
      salles.delete(code);
    }
  }
}, 10 * 60 * 1000);

const PORT = process.env.PORT || 3000;
serveur.listen(PORT, () => console.log("Serveur de jeux sur le port " + PORT));
