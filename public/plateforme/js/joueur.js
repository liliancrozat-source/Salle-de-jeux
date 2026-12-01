// Physique du joueur local : déplacement, saut, double saut, sprint, collisions.
// Les formules sont celles validées en test ; seules les collisions entre joueurs changent (voir separer).
import { R, LARG, HAUT } from "./config.js";
import { monde, candidats, appeler, zonesMonde } from "./monde.js";

const EPS = 1e-5;
const CONTACT = 0.62; // distance mini entre deux joueurs côte à côte

// La boîte du joueur en p chevauche-t-elle la boîte b ?
function chevauche(p, b) {
  return p.x + LARG > b.x && p.x - LARG < b.x + b.w && p.z + LARG > b.z && p.z - LARG < b.z + b.d &&
    p.y + HAUT > b.y + EPS && p.y < b.y + b.h - EPS;
}

export class Joueur {
  constructor() {
    this.p = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.angle = Math.PI;
    this.sol = true; this.support = null;
    this.coyote = 0; this.tampon = 0;
    this.doubleDispo = true; this.propulse = false;
    this.sprint = false; this.dernierAvance = -10; this.sprintVerrou = false; this.verrouABouge = false;
    this.mur = { nx: 0, nz: 0, t: 0, contact: false }; // dernier mur touché en l'air (normale, délai de grâce)
    this.glisse = false;   // en train de glisser le long d'un mur
    this.blocage = 0;      // temps restant sans contrôle après un saut contre un mur
    this.accroche = null;  // suspendu à un rebord : { b, nx, nz, haut }
    this.grimpe = null;    // en train de se hisser : { t, de, vers, b }
    this.dansEau = false; this.courantX = 0; this.courantZ = 0; // courant d'eau qui nous entraîne
    this.relache = 0;      // court délai après avoir lâché un rebord, pour ne pas s'y raccrocher aussitôt
    this.ecrase = 0;       // écrasement visuel à l'atterrissage (négatif = étiré au saut)
    this.surDoubleSaut = null;
    this.surChute = null;
    this.surSon = null;    // (nom, force) : bruitages
  }

  placer(x, y, z, angle) {
    this.p.set(x, y, z); this.v.set(0, 0, 0);
    this.sol = true; this.support = null; this.doubleDispo = true; this.sprint = false; this.sprintVerrou = false; this.propulse = false;
    this.mur.t = 0; this.mur.contact = false; this.glisse = false; this.blocage = 0;
    this.accroche = null; this.grimpe = null; this.relache = 0;
    if (angle != null) this.angle = angle;
  }

  // ---------- Actions déclenchées par le clavier ----------
  appuiSaut() {
    if (this.accroche) { this.seHisser(); return; }
    if (this.grimpe) return;
    if (!this.sol && this.coyote <= 0 && this.mur.t > 0 && R.murSaut > 0) this.sautMural();
    else if (!this.sol && this.coyote <= 0 && this.doubleDispo && R.doubleSaut > 0) this.doubleSaut();
    else this.tampon = R.tampon || 0.001;
  }
  appuiAvancer() {
    const t = performance.now() / 1000;
    if (t - this.dernierAvance < R.doubleAppui) this.sprint = true;
    this.dernierAvance = t;
  }
  lacherAvancer() { if (!this.sprintVerrou) this.sprint = false; }
  // Touche « courir » : un appui et on court tant qu'on bouge ; un second appui arrête.
  appuiCourir() {
    if (this.sprintVerrou) { this.sprintVerrou = false; this.sprint = false; return; }
    this.sprintVerrou = true; this.verrouABouge = false;
  }

  son(nom, force) { if (this.surSon) this.surSon(nom, force); }

  sauter() { this.son("saut"); this.v.y = Math.sqrt(2 * R.gravite * R.saut); this.sol = false; this.coyote = 0; this.tampon = 0; this.ecrase = -0.6; }
  doubleSaut() {
    this.son("double");
    this.v.y = Math.sqrt(2 * R.gravite * R.doubleSaut); this.doubleDispo = false; this.tampon = 0; this.ecrase = -0.7;
    if (this.surDoubleSaut) this.surDoubleSaut(this);
  }
  // Rebond contre un mur : on part vers le haut en s'éloignant du mur, et on récupère le double saut.
  sautMural() {
    this.son("mur");
    const m = this.mur;
    this.v.y = Math.sqrt(2 * R.gravite * R.murSaut);
    this.v.x = m.nx * R.murPousse; this.v.z = m.nz * R.murPousse;
    this.angle = Math.atan2(m.nx, m.nz);
    this.doubleDispo = true; this.tampon = 0; this.propulse = false; this.sprint = false;
    this.blocage = R.murBlocage; m.t = 0; m.contact = false; this.glisse = false; this.ecrase = -0.6;
    if (this.surSautMural) this.surSautMural(this);
  }
  // ---------- Accroche au rebord ----------
  // Appelée après les collisions horizontales : on vient de pousser contre un mur en l'air.
  essayerAccroche(solides) {
    const p = this.p, m = this.mur, b = m.b;
    if (!R.accroche || !b || this.v.y > 2 || this.relache > 0) return;
    const haut = b.y + b.h, ecart = haut - p.y;
    if (ecart < 1.15 || ecart > HAUT + 0.5) return;          // le bord doit être à portée de mains (bras levés)
    const dest = Joueur._dest;
    dest.x = p.x - m.nx * (LARG + 0.5); dest.y = haut; dest.z = p.z - m.nz * (LARG + 0.5);
    if (dest.x < b.x || dest.x > b.x + b.w || dest.z < b.z || dest.z > b.z + b.d) return; // on ne monterait pas sur ce bloc
    for (let i = 0; i < solides.length; i++) if (solides[i].solide && chevauche(dest, solides[i])) return; // pas de place au-dessus
    this.accroche = { b, nx: m.nx, nz: m.nz, haut };
    p.y = haut - 1.58; this.v.set(0, 0, 0); // mains posées sur le rebord
    this.doubleDispo = true; this.glisse = false; this.sprint = false; this.propulse = false;
    this.angle = Math.atan2(-m.nx, -m.nz);
    this.son("accroche");
  }
  lacherRebord() { this.accroche = null; this.relache = 0.35; }
  seHisser() {
    const a = this.accroche, p = this.p;
    this.grimpe = { t: 0, b: a.b, de: p.clone(), vers: new THREE.Vector3(p.x - a.nx * (LARG + 0.5), a.haut, p.z - a.nz * (LARG + 0.5)) };
    this.accroche = null;
    this.son("grimpe");
  }
  // Suspendu : on suit le bloc s'il bouge, on lâche si on part à l'opposé du mur. Renvoie vrai si on reste accroché.
  majAccroche(dirs, yaw) {
    const a = this.accroche, b = a.b, p = this.p;
    if (!b.solide) { this.lacherRebord(); return false; }
    p.x += b.dx; p.y += b.dy; p.z += b.dz;
    const mx = -Math.sin(yaw) * dirs.f + Math.cos(yaw) * dirs.l, mz = -Math.cos(yaw) * dirs.f - Math.sin(yaw) * dirs.l;
    const lm = Math.hypot(mx, mz);
    if (lm > 0 && (mx * a.nx + mz * a.nz) / lm > 0.5) { this.lacherRebord(); return false; }
    this.v.set(0, 0, 0); this.sol = false; this.glisse = false; this.coyote = 0;
    return true;
  }
  // Se hisser : d'abord monter jusqu'au rebord, puis avancer dessus.
  majGrimpe(dt) {
    const g = this.grimpe, p = this.p, b = g.b;
    g.de.x += b.dx; g.de.y += b.dy; g.de.z += b.dz; g.vers.x += b.dx; g.vers.y += b.dy; g.vers.z += b.dz;
    g.t += dt / Math.max(0.05, R.grimpe);
    const lisse = (k) => k * k * (3 - 2 * k);
    const k1 = lisse(Math.min(1, g.t / 0.55)), k2 = lisse(Math.max(0, Math.min(1, (g.t - 0.5) / 0.5)));
    p.y = g.de.y + (g.vers.y - g.de.y) * k1;
    p.x = g.de.x + (g.vers.x - g.de.x) * k2;
    p.z = g.de.z + (g.vers.z - g.de.z) * k2;
    if (g.t >= 1) {
      p.copy(g.vers); this.v.set(0, 0, 0);
      this.sol = true; this.support = b; this.grimpe = null; this.doubleDispo = true; this.coyote = R.coyote;
    }
  }

  // Envoie le joueur en l'air jusqu'à la hauteur « force » (trampoline, ressort...).
  propulser(force) { this.son("trampo"); this.v.y = Math.sqrt(2 * R.gravite * force); this.propulse = true; this.doubleDispo = true; this.ecrase = 0.9; this.sol = false; }
  atterrir() { this.son("atterrir", Math.abs(this.v.y)); this.doubleDispo = true; this.ecrase = Math.min(1, Math.abs(this.v.y) / 22 + 0.25); }

  // ---------- Un pas de physique ----------
  // dirs : directions demandées (entrees.js), tient : touche de saut enfoncée, yaw : angle de la caméra,
  // autres : boîtes des autres joueurs (autres.js)
  etape(dt, dirs, tient, yaw, autres) {
    const p = this.p, v = this.v;
    this.relache = Math.max(0, this.relache - dt);
    this.pousse = Math.max(0, (this.pousse || 0) - dt);

    // 0. suspendu à un rebord ou en train de se hisser : pas de physique normale
    if (this.grimpe) { this.majGrimpe(dt); zonesMonde(this); return; }
    if (this.accroche && this.majAccroche(dirs, yaw)) { zonesMonde(this); return; }

    // 1. on suit ce qui nous porte (plateforme mobile, tête d'un autre joueur)
    if (this.sol && this.support && this.support.porteur) { p.x += this.support.dx; p.y += this.support.dy; p.z += this.support.dz; }
    if (this.sol && this.support) appeler(this.support, "porte", this);

    // 2. ce qui monte sous nos pieds nous soulève (au lieu de nous pousser sur le côté)
    this.soulever(monde.porteurs);
    this.soulever(autres);

    // 3. déplacement voulu, relatif à la caméra
    const f = dirs.f, l = dirs.l;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let mx = fx * f + rx * l, mz = fz * f + rz * l;
    this.blocage = Math.max(0, this.blocage - dt);
    const ctrl = this.sol ? 1 : this.blocage > 0 ? 0 : R.airControle;
    let hx = v.x, hz = v.z;
    const lm = Math.hypot(mx, mz);
    // sprint bloqué par la touche « courir » : dans toutes les directions, jusqu'à ce qu'on s'arrête
    if (this.sprintVerrou) {
      if (lm > 0) { this.sprint = true; this.verrouABouge = true; }
      else if (this.verrouABouge) { this.sprint = false; this.sprintVerrou = false; }
    }
    if (lm > 0) {
      const amp = Math.min(1, lm); mx /= lm; mz /= lm;
      if ((!f || f < 0) && !this.sprintVerrou) this.sprint = false; // double appui : seulement en avançant
      const vmax = R.vitesse * (this.sprint ? R.sprint : 1) * (this.pousse > 0 ? 0.5 : 1) * (this.dansEau ? 0.6 : 1); // plus lent en poussant une caisse ou dans l'eau
      let ex = mx * vmax * amp - hx, ez = mz * vmax * amp - hz;
      const le = Math.hypot(ex, ez), pas = R.accel * ctrl * dt;
      if (le > pas) { ex *= pas / le; ez *= pas / le; }
      hx += ex; hz += ez;
      const vise = this.blocage > 0 ? this.angle : Math.atan2(mx, mz), da = ((vise - this.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.angle += da * Math.min(1, R.rotation * dt);
    } else {
      const fr = R.frein * ctrl * dt, lo = Math.hypot(hx, hz);
      if (lo <= fr) { hx = 0; hz = 0; } else { hx *= (lo - fr) / lo; hz *= (lo - fr) / lo; }
    }
    v.x = hx; v.z = hz;

    // 4. saut : tolérance au bord (coyote) et saut anticipé (tampon)
    if (this.sol) this.coyote = R.coyote; else this.coyote = Math.max(0, this.coyote - dt);
    this.tampon = Math.max(0, this.tampon - dt);
    if (this.tampon > 0 && (this.sol || this.coyote > 0)) this.sauter();

    // 5. gravité : chute plus rapide que la montée, saut court si on lâche la touche
    if (v.y <= 0) this.propulse = false;
    let g = R.gravite;
    if (v.y < 0) g *= R.chute; else if (v.y > 0 && !tient && !this.propulse) g *= 2.2;
    v.y -= g * dt; if (v.y < -R.chuteMax) v.y = -R.chuteMax;
    // collé à un mur en tombant : on glisse doucement, tourné vers le mur
    this.glisse = !this.sol && this.mur.contact && v.y < 0 && R.murSaut > 0;
    if (this.glisse) {
      if (v.y < -R.murGlisse) v.y = -R.murGlisse;
      this.angle = Math.atan2(-this.mur.nx, -this.mur.nz);
      this.sprint = false;
    }

    // 6. les autres joueurs : on ne leur rentre pas dedans, on s'écarte en douceur
    const pousse = this.separer(autres, dt);

    // 7. déplacement axe par axe avec collisions
    const solides = candidats(p.x - LARG - 1, p.x + LARG + 1, p.z - LARG - 1, p.z + LARG + 1);
    this.mur.t = Math.max(0, this.mur.t - dt); this.mur.contact = false;
    let dep = (v.x + this.courantX) * dt + pousse.x; p.x += dep; this.resoudreX(solides, dep);
    dep = (v.z + this.courantZ) * dt + pousse.z; p.z += dep; this.resoudreZ(solides, dep);
    if (this.mur.contact) this.essayerAccroche(solides);
    const yAvant = p.y;
    this.etaitAuSol = this.sol; // pour ne compter qu'un vrai atterrissage (pas chaque pas passé au sol)
    this.sol = false; this.support = null;
    p.y += v.y * dt;
    this.resoudreY(solides, autres, yAvant);

    // 8. zones (checkpoints, arrivée, eau...) et chute dans le vide
    const etaitDansEau = this.dansEau;
    this.dansEau = false; this.courantX = 0; this.courantZ = 0;
    zonesMonde(this);
    if (this.dansEau && !etaitDansEau && v.y < -2) this.son("plouf");
    if (p.y < monde.vide && this.surChute) this.surChute(this);
    this.ecrase *= Math.pow(0.0005, dt);
  }

  soulever(boites) {
    const p = this.p;
    for (let i = 0; i < boites.length; i++) {
      const b = boites[i];
      if (!b.solide || !chevauche(p, b) || p.y < b.y + b.h - 0.7) continue;
      p.y = b.y + b.h; if (this.v.y < 0) this.v.y = 0;
      if (!this.sol) this.atterrir();
      this.sol = true; this.support = b;
    }
  }

  // Séparation douce : la vitesse qui nous rapproche d'un autre joueur est annulée (on glisse le long de lui)
  // et si on se chevauche quand même (décalage réseau), on s'écarte petit à petit au lieu d'être téléporté.
  separer(autres, dt) {
    const p = this.p, v = this.v, out = Joueur._pousse;
    out.x = 0; out.z = 0;
    const k = 1 - Math.pow(0.0005, dt);
    for (let i = 0; i < autres.length; i++) {
      const o = autres[i];
      if (!(p.y < o.y + HAUT - 0.3 && p.y + HAUT > o.y + 0.3)) continue; // l'un est sur la tête de l'autre
      let dx = p.x - o.cx, dz = p.z - o.cz, d = Math.hypot(dx, dz);
      if (d >= CONTACT) continue;
      if (d < 1e-3) { dx = o.ordre; dz = 0; d = 1; }
      const nx = dx / d, nz = dz / d;
      const vn = v.x * nx + v.z * nz;
      if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
      const pen = (CONTACT - Math.min(d, CONTACT)) * k;
      out.x += nx * pen; out.z += nz * pen;
    }
    return out;
  }

  // On retient un mur touché en l'air s'il est assez haut (il couvre la poitrine) : on peut alors
  // glisser dessus et rebondir. Un petit délai de grâce permet d'appuyer sur Espace juste après l'avoir quitté.
  toucherMur(b, nx, nz) {
    if (this.sol || b.pente) return; // le flanc d'une pente n'est pas un mur où glisser ou s'accrocher
    const milieu = this.p.y + HAUT * 0.5;
    if (b.y > milieu || b.y + b.h < milieu + 0.2) return;
    this.mur.nx = nx; this.mur.nz = nz; this.mur.t = 0.15; this.mur.contact = true; this.mur.b = b;
  }

  // On marche contre un objet poussable : il essaie d'avancer d'autant (renvoie vrai s'il a bougé).
  pousser(b, axe, q) {
    if (!this.sol) return false; // on ne pousse que les pieds au sol
    const fait = appeler(b, "pousser", this, axe, q + (q > 0 ? 2e-4 : -2e-4)) || 0; // petite marge : sinon l'arrondi nous laisse « collés »
    if (fait) this.pousse = 0.12;
    return fait !== 0;
  }

  resoudreX(solides, dep) {
    const p = this.p;
    for (let i = 0; i < solides.length; i++) {
      const b = solides[i];
      if (!b.solide || !chevauche(p, b)) continue;
      if (b.pente && p.y >= b.hauteur(p.x, p.z) - 0.55) continue; // on monte sur la pente au lieu de s'y cogner
      if (b.poussable && dep !== 0 && this.pousser(b, "x", dep > 0 ? p.x + LARG - b.x : -(b.x + b.w - (p.x - LARG))) && !chevauche(p, b)) continue;
      const droite = dep > 0 || (dep === 0 && p.x < b.x + b.w / 2);
      p.x = droite ? b.x - LARG - 1e-4 : b.x + b.w + LARG + 1e-4;
      this.v.x = 0;
      this.toucherMur(b, droite ? -1 : 1, 0);
    }
  }
  resoudreZ(solides, dep) {
    const p = this.p;
    for (let i = 0; i < solides.length; i++) {
      const b = solides[i];
      if (!b.solide || !chevauche(p, b)) continue;
      if (b.pente && p.y >= b.hauteur(p.x, p.z) - 0.55) continue;
      if (b.poussable && dep !== 0 && this.pousser(b, "z", dep > 0 ? p.z + LARG - b.z : -(b.z + b.d - (p.z - LARG))) && !chevauche(p, b)) continue;
      const avant = dep > 0 || (dep === 0 && p.z < b.z + b.d / 2);
      p.z = avant ? b.z - LARG - 1e-4 : b.z + b.d + LARG + 1e-4;
      this.v.z = 0;
      this.toucherMur(b, 0, avant ? -1 : 1);
    }
  }
  // Pente : le sol est à la hauteur de la surface sous nos pieds. En descendant, on reste collé à la pente
  // (sinon on décollerait à chaque pas et on « sautillerait »).
  poserSurPente(b) {
    const p = this.p, v = this.v;
    if (v.y > 0 || p.x < b.x || p.x > b.x + b.w || p.z < b.z || p.z > b.z + b.d) return;
    const h = b.hauteur(p.x, p.z);
    if (p.y > h + (this.etaitAuSol ? 0.3 : 0) || p.y < h - 0.6) return;
    p.y = h; v.y = 0;
    if (!this.sol && !this.etaitAuSol) this.atterrir();
    this.sol = true; this.support = b;
  }

  resoudreY(solides, autres, yAvant) {
    const p = this.p, v = this.v;
    for (let i = 0; i < solides.length; i++) {
      const b = solides[i];
      if (b.pente) { this.poserSurPente(b); continue; }
      if (!b.solide || !chevauche(p, b)) continue;
      if (v.y <= 0) {
        p.y = b.y + b.h;
        if (appeler(b, "pose", this)) continue; // l'élément a pris la main (trampoline...)
        if (!this.sol && !this.etaitAuSol) this.atterrir();
        this.sol = true; this.support = b;
      } else p.y = b.y - HAUT - 1e-4;
      v.y = 0;
    }
    // Les autres joueurs ne sont solides que par le dessus : on peut se poser sur leur tête,
    // mais on ne se cogne jamais à eux par le côté ou par en dessous.
    if (v.y > 0) return;
    for (let i = 0; i < autres.length; i++) {
      const b = autres[i], haut = b.y + b.h;
      if (yAvant < haut - 0.05 || p.y >= haut) continue;
      if (!(p.x + LARG > b.x && p.x - LARG < b.x + b.w && p.z + LARG > b.z && p.z - LARG < b.z + b.d)) continue;
      p.y = haut; v.y = 0;
      if (!this.sol && !this.etaitAuSol) this.atterrir();
      this.sol = true; this.support = b;
    }
  }
}
Joueur._pousse = { x: 0, z: 0 };
Joueur._dest = { x: 0, y: 0, z: 0 };
