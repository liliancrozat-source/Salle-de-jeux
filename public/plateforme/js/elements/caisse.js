// Caisse : on la pousse en marchant contre elle, on peut monter dessus, elle tombe des bords.
// En coop, le joueur qui la pousse en devient le « propriétaire » : c'est lui qui calcule son mouvement
// (aucun décalage pour lui) et qui envoie sa position aux autres, qui la suivent en douceur.
// Si deux joueurs la poussent en même temps, le plus petit identifiant garde la main.
import { boite } from "./bloc.js";

const GRAVITE = 38, PERIODE_ENVOI = 50, LIBRE_APRES = 400; // ms

function bloquants(inst, ctx) {
  return ctx.candidats(inst.x - 1, inst.x + inst.w + 1, inst.z - 1, inst.z + inst.d + 1);
}
function chevauche(a, b) {
  return a.x < b.x + b.w - 1e-5 && a.x + a.w > b.x + 1e-5 && a.y < b.y + b.h - 1e-5 && a.y + a.h > b.y + 1e-5 && a.z < b.z + b.d - 1e-5 && a.z + a.d > b.z + 1e-5;
}
// Déplace la caisse sur un axe en s'arrêtant contre ce qui bloque. Renvoie le déplacement effectué.
function deplacer(inst, axe, q, ctx) {
  const taille = axe === "x" ? "w" : axe === "y" ? "h" : "d";
  const avant = inst[axe];
  inst[axe] += q;
  for (const b of bloquants(inst, ctx)) {
    if (b === inst || !b.solide || !chevauche(inst, b)) continue;
    inst[axe] = q > 0 ? b[axe] - inst[taille] : b[axe] + b[taille];
  }
  // pas à travers les autres joueurs
  for (const c of ctx.corps()) {
    if (c.local || c.caisse || axe === "y") continue; // seulement les autres joueurs (les caisses sont déjà des solides)
    if (c.x + 0.3 > inst.x && c.x - 0.3 < inst.x + inst.w && c.z + 0.3 > inst.z && c.z - 0.3 < inst.z + inst.d && c.y < inst.y + inst.h && c.y + 1.6 > inst.y) { inst[axe] = avant; break; }
  }
  return inst[axe] - avant;
}

export default {
  creer(def, ctx) {
    const inst = boite(def, ctx, def.aspect || "#c08a4a");
    Object.assign(inst, { mobile: true, porteur: true, poussable: true, x0: def.x, y0: def.y, z0: def.z, vy: 0, px: def.x, py: def.y, pz: def.z,
      proprio: null, dernierMsg: 0, dernierEnvoi: 0, change: false, cible: null, frotte: 0 });
    return inst;
  },
  pousser(inst, J, ctx, axe, q) {
    const moi = ctx.moi(), t = ctx.tempsServeur();
    if (inst.proprio && inst.proprio !== moi && t - inst.dernierMsg < LIBRE_APRES) return 0; // quelqu'un d'autre la tient
    inst.proprio = moi;
    const fait = deplacer(inst, axe, q, ctx);
    if (fait) {
      inst.change = true;
      inst.frotte -= Math.abs(fait);
      if (inst.frotte < 0) { inst.frotte = 0.6; ctx.signaler("son", { nom: "frotte", x: inst.x, y: inst.y, z: inst.z }); }
    }
    return fait;
  },
  maj(inst, dt, ctx) {
    const moi = ctx.moi();
    if (!inst.proprio || inst.proprio === moi) {
      // c'est nous qui la gérons : gravité et chute dans le vide
      inst.vy -= GRAVITE * dt;
      const fait = deplacer(inst, "y", inst.vy * dt, ctx);
      if (Math.abs(fait - inst.vy * dt) > 1e-6) inst.vy = 0; // posée
      if (fait) inst.change = true;
      if (inst.y < -25) { inst.x = inst.x0; inst.y = inst.y0; inst.z = inst.z0; inst.vy = 0; inst.change = true; }
      const t = ctx.tempsServeur();
      if (inst.change && inst.proprio === moi && t - inst.dernierEnvoi > PERIODE_ENVOI) {
        ctx.emettre(inst, { a: "pos", x: +inst.x.toFixed(3), y: +inst.y.toFixed(3), z: +inst.z.toFixed(3) });
        inst.dernierEnvoi = t; inst.change = false;
      }
    } else if (inst.cible) {
      // un autre joueur la gère : on la fait glisser vers la dernière position reçue
      const k = 1 - Math.pow(0.0005, dt);
      inst.x += (inst.cible.x - inst.x) * k; inst.y += (inst.cible.y - inst.y) * k; inst.z += (inst.cible.z - inst.z) * k;
    }
    inst.dx = inst.x - inst.px; inst.dy = inst.y - inst.py; inst.dz = inst.z - inst.pz;
    inst.px = inst.x; inst.py = inst.y; inst.pz = inst.z;
    inst.mesh.position.set(inst.x + inst.w / 2, inst.y + inst.h / 2, inst.z + inst.d / 2);
  },
  // Recommencer (R) : seulement en solo, pour ne pas déplacer la caisse sous les pieds des autres
  reinit(inst, ctx) {
    if (ctx.moi() !== "solo") return;
    inst.x = inst.x0; inst.y = inst.y0; inst.z = inst.z0; inst.vy = 0; inst.proprio = null;
  },
  reseau(inst, msg, ctx) {
    if (msg.a !== "pos") return;
    const moi = ctx.moi();
    // conflit : on la poussait aussi, le plus petit identifiant garde la main
    if (inst.proprio === moi && ctx.tempsServeur() - inst.dernierEnvoi < LIBRE_APRES && moi < msg.de) return;
    inst.proprio = msg.de; inst.dernierMsg = ctx.tempsServeur(); inst.vy = 0;
    inst.cible = { x: msg.x, y: msg.y, z: msg.z };
  }
};
