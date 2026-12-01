// Plateforme fragile : elle tremble quand on monte dessus, tombe, puis revient.
// L'effondrement est daté avec l'horloge du serveur et envoyé aux autres joueurs : tout le monde la voit tomber en même temps.
import { boite } from "./bloc.js";

const TREMBLE = 0.55, TOMBE = 2.5;

function declencher(inst, t, ctx) {
  inst.debut = t;
  ctx.signaler("son", { nom: "fragile", x: inst.x + inst.w / 2, y: inst.y + inst.h, z: inst.z + inst.d / 2 });
}

export default {
  creer(def, ctx) {
    const inst = boite(def, ctx, def.aspect || "#f2a35e", true);
    inst.mesh.material.transparent = true;
    inst.debut = null; // instant (ms serveur) où elle a commencé à trembler
    return inst;
  },
  porte(inst, J, ctx) {
    if (inst.debut != null) return;
    declencher(inst, ctx.tempsServeur(), ctx);
    ctx.emettre(inst, { a: "tremble" });
  },
  reseau(inst, msg, ctx) {
    if (msg.a === "tremble" && inst.debut == null) declencher(inst, msg.t, ctx);
  },
  maj(inst, dt, ctx) {
    const m = inst.mesh, cx = inst.x + inst.w / 2, cy = inst.y + inst.h / 2;
    if (inst.debut == null) return;
    const e = (ctx.tempsServeur() - inst.debut) / 1000;
    if (e < TREMBLE) { inst.solide = true; m.position.set(cx + (Math.random() - .5) * 0.12, cy, inst.z + inst.d / 2); return; }
    const s = e - TREMBLE;
    if (s < TOMBE) { inst.solide = false; m.position.set(cx, cy - 4.5 * s * s, inst.z + inst.d / 2); m.material.opacity = 1 - s / TOMBE; return; }
    inst.debut = null; inst.solide = true; m.position.set(cx, cy, inst.z + inst.d / 2); m.material.opacity = 1;
  }
};
