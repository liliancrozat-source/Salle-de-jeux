// Plateforme qui fait l'aller-retour. mouv : {x, y, z} = déplacement total, periode : durée d'un aller-retour (s),
// decalage : 0 à 1 pour la démarrer plus loin dans son cycle. Elle se cale sur le temps partagé :
// tous les joueurs la voient au même endroit au même moment.
import { boite } from "./bloc.js";

export default {
  creer(def, ctx) {
    const inst = boite(def, ctx, def.aspect || "#7cc4ff");
    inst.mobile = true; inst.porteur = true;
    inst.x0 = def.x; inst.y0 = def.y; inst.z0 = def.z;
    return inst;
  },
  maj(inst, dt, ctx) {
    const m = inst.def.mouv || {}, k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (ctx.tempsPartage() / inst.def.periode + (inst.def.decalage || 0)));
    const nx = inst.x0 + (m.x || 0) * k, ny = inst.y0 + (m.y || 0) * k, nz = inst.z0 + (m.z || 0) * k;
    inst.dx = nx - inst.x; inst.dy = ny - inst.y; inst.dz = nz - inst.z;
    inst.x = nx; inst.y = ny; inst.z = nz;
    inst.mesh.position.set(nx + inst.w / 2, ny + inst.h / 2, nz + inst.d / 2);
  }
};
