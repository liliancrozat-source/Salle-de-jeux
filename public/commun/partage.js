// Remplace la base de données des pages Claude par le serveur du site.
// Le jeu appelle window.claude.use("db") et window.claude.use("user") comme avant.
(function () {
  var ESPACE = document.currentScript && document.currentScript.getAttribute("data-espace");
  var socket = window.io({ transports: ["websocket", "polling"] });
  var seq = 0, abos = {};
  var TOKEN = null;
  try { TOKEN = localStorage.getItem("jeux-token"); } catch (e) {}
  if (!TOKEN) {
    TOKEN = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
    try { localStorage.setItem("jeux-token", TOKEN); } catch (e) {}
  }
  function appel(op, args) {
    return new Promise(function (ok, ko) {
      socket.timeout(15000).emit("partage:op", { espace: ESPACE, op: op, args: args }, function (x, r) {
        if (x) return ko({ code: "unavailable", message: "Le serveur ne répond pas." });
        if (!r) return ko({ code: "internal" });
        if (r.err) return ko(r.err);
        ok(r.val);
      });
    });
  }
  function copie(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function docSnap(o) {
    return { id: o.id, exists: !!o.exists, data: function () { return o.exists ? copie(o.data) : undefined; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function qSnap(docs) {
    var ds = (docs || []).map(docSnap);
    return { docs: ds, size: ds.length, empty: !ds.length, docChanges: function () { return []; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function abonner(kind, path, filters, suivant) {
    var sid = TOKEN.slice(0, 8) + "-" + (++seq) + "-" + Math.random().toString(36).slice(2, 6);
    abos[sid] = { kind: kind, path: path, filters: filters, fn: suivant };
    socket.emit("partage:sub", { espace: ESPACE, sid: sid, kind: kind, path: path, filters: filters });
    return function () { delete abos[sid]; socket.emit("partage:unsub", { sid: sid }); };
  }
  socket.on("partage:snap", function (m) {
    var a = abos[m.sid];
    if (!a) return;
    try { a.fn(a.kind === "col" ? qSnap(m.docs) : docSnap(m.doc)); } catch (e) { console.error(e); }
  });
  // après une coupure, le serveur a oublié nos abonnements : on les refait
  socket.on("connect", function () {
    for (var sid in abos) { var a = abos[sid]; socket.emit("partage:sub", { espace: ESPACE, sid: sid, kind: a.kind, path: a.path, filters: a.filters }); }
    var b = document.getElementById("hors-ligne"); if (b) b.hidden = true;
  });
  socket.on("disconnect", function () { var b = document.getElementById("hors-ligne"); if (b) b.hidden = false; });

  function docRef(path) {
    return {
      id: path.split("/").pop(), path: path,
      get: function () { return appel("get", { path: path }).then(docSnap); },
      set: function (d) { return appel("set", { path: path, data: copie(d) }); },
      update: function (d) { return appel("update", { path: path, data: copie(d) }); },
      delete: function () { return appel("delete", { path: path }); },
      acquire: function (o) { return appel("acquire", { path: path, holder: o && o.holder, ttlMs: o && o.ttlMs }); },
      onSnapshot: function (suivant) { return abonner("doc", path, [], suivant); },
      collection: function (p) { return colRef(path + "/" + p); }
    };
  }
  function colRef(path, filters) {
    filters = filters || [];
    var q = {
      path: path,
      where: function (f, op, v) { return colRef(path, filters.concat([[f, op, v]])); },
      orderBy: function () { return q; },
      limit: function () { return q; },
      get: function () { return appel("query", { path: path, filters: filters }).then(qSnap); },
      onSnapshot: function (suivant) { return abonner("col", path, filters, suivant); },
      doc: function (id) { return docRef(path + "/" + (id || Math.random().toString(36).slice(2))); }
    };
    return q;
  }
  var db = Object.freeze({ doc: docRef, collection: function (p) { return colRef(p); } });
  var user = Object.freeze({
    id: async function () { return TOKEN; },
    can: async function () { return true; },
    isOwner: async function () { return false; },
    canEdit: async function () { return true; }
  });
  window.claude = { use: async function (n) { return n === "db" ? db : n === "user" ? user : null; } };
})();
