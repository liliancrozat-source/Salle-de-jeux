// Porte : elle monte (s'ouvre) quand les plaques du même « lien » sont enfoncées, et redescend sinon.
// toutes: true = il faut que toutes les plaques du lien soient enfoncées (sinon une seule suffit).
import { boite } from "./bloc.js";

const DUREE = 0.45; // secondes pour s'ouvrir

export default {
  creer(def, ctx) {
    const inst = boite(def, ctx, def.aspect || "#5b6ee1");
    inst.ouverture = 0; inst.plaques = null; inst.ouverte = false;
    return inst;
  },
  maj(inst, dt, ctx) {
    if (!inst.plaques) inst.plaques = ctx.elements.filter((e) => e.type === "plaque" && e.lien === inst.def.lien);
    const ps = inst.plaques;
    const ouvrir = ps.length > 0 && (inst.def.toutes ? ps.every((p) => p.appuye) : ps.some((p) => p.appuye));
    if (ouvrir !== inst.ouverte) {
      inst.ouverte = ouvrir;
      ctx.signaler("son", { nom: "porte", x: inst.x + inst.w / 2, y: inst.y, z: inst.z + inst.d / 2 });
    }
    inst.ouverture = Math.max(0, Math.min(1, inst.ouverture + (ouvrir ? dt : -dt) / DUREE));
    inst.solide = inst.ouverture < 0.8;
    inst.mesh.position.y = inst.y + inst.h / 2 + inst.ouverture * (inst.h - 0.15);
  }
};
