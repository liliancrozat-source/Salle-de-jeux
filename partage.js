// Stockage partagé en mémoire pour les jeux qui gardent leur logique dans le navigateur
// (Monte ta boîte). Il reproduit l'API de base de données des pages Claude :
// documents, collections, abonnements en direct et verrous courts (leases).
// Chaque jeu a son propre espace, et rien n'est conservé quand le serveur redémarre.
"use strict";

const ESPACES = new Set(["monte-ta-boite"]);
const TAILLE_MAX = 1024 * 1024; // 1 Mo par document
const DOCS_MAX = 20000;
const INACTIVITE_MAX = 8 * 3600 * 1000;

const store = new Map(); // "espace|chemin" -> {data, maj}
const verrous = new Map(); // "espace|chemin" -> {holder, sid, exp}
const abos = new Map(); // sid -> {socket, espace, kind, path, filters}

const parent = (p) => p.split("/").slice(0, -1).join("/");
const cle = (e, p) => e + "|" + p;
const cheminOk = (p) => typeof p === "string" && p.length < 300 && /^[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*$/.test(p);

function correspond(data, filters) {
  return (filters || []).every((f) => !Array.isArray(f) || f[1] !== "==" || data[f[0]] === f[2]);
}
function docO(e, p) {
  const d = store.get(cle(e, p));
  return { id: p.split("/").pop(), exists: !!d, data: d ? d.data : undefined };
}
function colDocs(e, p, filters) {
  const out = [];
  const pre = e + "|" + p + "/";
  for (const [k, v] of store) {
    if (!k.startsWith(pre)) continue;
    const rest = k.slice(pre.length);
    if (rest.includes("/")) continue;
    if (correspond(v.data, filters)) out.push({ id: rest, exists: true, data: v.data });
  }
  out.sort((a, b) => (a.id < b.id ? -1 : 1));
  return out;
}
function notifier(e, p) {
  const par = parent(p);
  for (const [sid, s] of abos) {
    if (s.espace !== e) continue;
    if (s.kind === "doc" && s.path === p) s.socket.emit("partage:snap", { sid, doc: docO(e, p) });
    else if (s.kind === "col" && s.path === par) s.socket.emit("partage:snap", { sid, docs: colDocs(e, s.path, s.filters) });
  }
}

function brancher(socket) {
  socket.on("partage:op", (m, cb) => {
    const rep = (x) => typeof cb === "function" && cb(x);
    try {
      const e = m && m.espace, a = (m && m.args) || {};
      if (!ESPACES.has(e)) return rep({ err: { code: "not_granted" } });
      if (!cheminOk(a.path)) return rep({ err: { code: "invalid_argument" } });
      const k = cle(e, a.path);
      switch (m.op) {
        case "get":
          return rep({ val: docO(e, a.path) });
        case "set": {
          const s = JSON.stringify(a.data == null ? null : a.data);
          if (s.length > TAILLE_MAX) return rep({ err: { code: "quota_exceeded" } });
          if (!store.has(k) && store.size >= DOCS_MAX) return rep({ err: { code: "quota_exceeded" } });
          store.set(k, { data: JSON.parse(s), maj: Date.now() });
          // une écriture par celui qui tient le verrou le libère tout de suite
          const v = verrous.get(k);
          if (v && v.sid === socket.id) verrous.delete(k);
          notifier(e, a.path);
          return rep({ val: null });
        }
        case "update": {
          const d = store.get(k);
          if (!d) return rep({ err: { code: "not_found" } });
          Object.assign(d.data, a.data || {});
          d.maj = Date.now();
          notifier(e, a.path);
          return rep({ val: null });
        }
        case "delete":
          store.delete(k);
          notifier(e, a.path);
          return rep({ val: null });
        case "query":
          return rep({ val: colDocs(e, a.path, a.filters) });
        case "acquire": {
          const now = Date.now(), v = verrous.get(k), ttl = Math.min(30000, Math.max(500, +a.ttlMs || 5000));
          if (!v || v.exp < now || v.holder === a.holder) {
            verrous.set(k, { holder: String(a.holder || ""), sid: socket.id, exp: now + ttl });
            return rep({ val: { acquired: true } });
          }
          return rep({ val: { acquired: false } });
        }
        default:
          return rep({ err: { code: "invalid_argument" } });
      }
    } catch (x) {
      rep({ err: { code: "internal" } });
    }
  });
  socket.on("partage:sub", (m) => {
    if (!m || !ESPACES.has(m.espace) || !cheminOk(m.path) || typeof m.sid !== "string") return;
    abos.set(m.sid, { socket, espace: m.espace, kind: m.kind === "col" ? "col" : "doc", path: m.path, filters: m.filters || [] });
    if (m.kind === "col") socket.emit("partage:snap", { sid: m.sid, docs: colDocs(m.espace, m.path, m.filters) });
    else socket.emit("partage:snap", { sid: m.sid, doc: docO(m.espace, m.path) });
  });
  socket.on("partage:unsub", (m) => {
    const s = m && abos.get(m.sid);
    if (s && s.socket === socket) abos.delete(m.sid);
  });
  socket.on("disconnect", () => {
    for (const [sid, s] of abos) if (s.socket === socket) abos.delete(sid);
  });
}

// Ménage : on supprime les parties qui n'ont pas bougé depuis longtemps
setInterval(() => {
  const limite = Date.now() - INACTIVITE_MAX;
  const derniere = new Map(); // racine "espace|parties/CODE" -> dernière écriture
  for (const [k, v] of store) {
    const racine = k.split("/").slice(0, 2).join("/");
    derniere.set(racine, Math.max(derniere.get(racine) || 0, v.maj));
  }
  for (const [k] of store) {
    const racine = k.split("/").slice(0, 2).join("/");
    if ((derniere.get(racine) || 0) < limite) store.delete(k);
  }
  const now = Date.now();
  for (const [k, v] of verrous) if (v.exp < now) verrous.delete(k);
}, 15 * 60 * 1000);

module.exports = { brancher };
