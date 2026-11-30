// Bloc fixe. aspect : "herbe" (dessus d'herbe, côtés en terre) ou une couleur CSS (damier).
import { maillageBloc } from "../rendu.js";
import { alea } from "../outils.js";

export function boite(def, ctx, aspect, propre) {
  const inst = { def, x: def.x, y: def.y, z: def.z, w: def.w, h: def.h, d: def.d, solide: true, dx: 0, dy: 0, dz: 0 };
  inst.mesh = maillageBloc(def.w, def.h, def.d, aspect, propre);
  inst.mesh.position.set(def.x + def.w / 2, def.y + def.h / 2, def.z + def.d / 2);
  ctx.groupe.add(inst.mesh);
  ctx.obstacles.push(inst.mesh);
  return inst;
}

export default {
  creer(def, ctx) {
    const aspect = def.aspect || "herbe";
    const inst = boite(def, ctx, aspect);
    if (aspect === "herbe" && def.touffes !== false) {
      const n = Math.round(def.w * def.d * 1.6), t = ctx.touffes;
      for (let i = 0; i < n; i++) {
        const s = t.length * 3;
        t.push([def.x + 0.2 + alea(s + 1) * (def.w - 0.4), def.y + def.h, def.z + 0.2 + alea(s + 2) * (def.d - 0.4)]);
      }
    }
    return inst;
  }
};
