// Trampoline : propulse le joueur qui atterrit dessus. force = hauteur atteinte (en blocs).
import { boite } from "./bloc.js";

export default {
  creer(def, ctx) { return boite(def, ctx, def.aspect || "#ff6fae"); },
  pose(inst, J) { J.propulser(inst.def.force || 8); return true; }
};
