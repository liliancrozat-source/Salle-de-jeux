// Moteur d'affichage : scène, lumière, ciel, textures et matières partagées.
// Les matières sont partagées entre tous les blocs du même aspect : un niveau de 500 blocs reste léger.
import { alea } from "./outils.js";

export const canvas = document.getElementById("jeu");
export const moteur = new THREE.WebGLRenderer({ canvas, antialias: true });
moteur.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
moteur.outputEncoding = THREE.sRGBEncoding;
moteur.shadowMap.enabled = true;
moteur.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x5a6b4a, 0.9));
export const soleil = new THREE.DirectionalLight(0xffffff, 0.9);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 120 });
scene.add(soleil, soleil.target);

const mer = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ color: 0x4f86c6 }));
mer.rotation.x = -Math.PI / 2;
scene.add(mer);

// Ambiance propre à chaque niveau : couleur du ciel, brouillard, mer (ou pas) tout en bas.
export function appliquerAmbiance(a) {
  a = a || {};
  const ciel = a.ciel != null ? a.ciel : 0x9fc7ff;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, a.brouillard ? a.brouillard[0] : 45, a.brouillard ? a.brouillard[1] : 140);
  mer.visible = a.mer !== null && a.mer !== false;
  mer.position.y = typeof a.mer === "number" ? a.mer : -40;
  if (a.couleurMer != null) mer.material.color.set(a.couleurMer);
}

export function ajusterTaille() {
  const w = innerWidth, h = innerHeight;
  moteur.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
addEventListener("resize", ajusterTaille);
ajusterTaille();

// L'ombre portée suit le joueur, sinon elle ne couvre qu'une zone fixe.
export function suivreSoleil(p) { soleil.position.set(p.x + 20, p.y + 40, p.z + 15); soleil.target.position.copy(p); }

// ---------- Textures dessinées en code ----------
function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.userData.partage = true;
  return t;
}
const TEX_HERBE = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256; const k = c.getContext("2d");
  k.fillStyle = "#6cbf4a"; k.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const r = alea(i + 5000);
    k.fillStyle = r < .45 ? "#5aad3c" : r < .8 ? "#7fcf58" : "#8fdb63";
    k.fillRect(alea(i) * 256, alea(i + 9000) * 256, 2 + alea(i + 77) * 3, 2 + alea(i + 33) * 3);
  }
  k.strokeStyle = "rgba(40,110,30,.55)"; k.lineWidth = 1.5;
  for (let j = 0; j < 420; j++) {
    const bx = alea(j + 300) * 256, by = alea(j + 700) * 256;
    k.beginPath(); k.moveTo(bx, by); k.lineTo(bx + (alea(j + 11) - .5) * 6, by - 5 - alea(j + 13) * 6); k.stroke();
  }
  return texture(c);
})();
const TEX_COTE = (() => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const k = c.getContext("2d");
  k.fillStyle = "#8a5a3b"; k.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 700; i++) {
    const r = alea(i + 40);
    k.fillStyle = r < .5 ? "#7a4e33" : r < .85 ? "#9a6845" : "#6b432c";
    k.fillRect(alea(i + 1) * 256, 30 + alea(i + 2) * 98, 2 + alea(i + 3) * 4, 2 + alea(i + 4) * 3);
  }
  // rebord d'herbe qui « coule » un peu sur la terre
  k.fillStyle = "#6cbf4a"; k.fillRect(0, 0, 256, 22);
  for (let x = 0; x < 256; x += 6) k.fillRect(x, 0, 6, 22 + alea(x + 900) * 14);
  k.fillStyle = "#5aad3c"; for (let y = 0; y < 12; y++) k.fillRect(alea(y + 60) * 256, 4 + alea(y + 70) * 12, 14, 3);
  const t = texture(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
})();
const texDamiers = {};
function texDamier(coul) {
  if (texDamiers[coul]) return texDamiers[coul];
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  x.fillStyle = coul; x.fillRect(0, 0, 128, 128);
  x.fillStyle = new THREE.Color(coul).multiplyScalar(0.9).getStyle(); x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
  x.strokeStyle = "rgba(0,0,0,.12)"; x.lineWidth = 2; x.strokeRect(0, 0, 128, 128);
  const t = texture(c); t.magFilter = THREE.NearestFilter;
  return (texDamiers[coul] = t);
}

// ---------- Matières partagées ----------
const cache = {};
function partage(m) { m.userData.partage = true; return m; }
function matHerbe() {
  if (!cache.herbe) {
    const cote = partage(new THREE.MeshLambertMaterial({ map: TEX_COTE }));
    cache.herbe = [cote, cote, partage(new THREE.MeshLambertMaterial({ map: TEX_HERBE })), partage(new THREE.MeshLambertMaterial({ color: 0x6b432c })), cote, cote];
  }
  return cache.herbe;
}
function matDamier(coul) {
  const k = "d" + coul;
  return cache[k] || (cache[k] = partage(new THREE.MeshLambertMaterial({ map: texDamier(coul) })));
}

// Boîte dont les coordonnées de texture suivent la taille : le motif garde la même échelle sur tous les blocs,
// sans avoir besoin d'une texture par bloc. Faces dans l'ordre +x, -x, +y, -y, +z, -z.
function geoBoite(w, h, d, aspect) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const herbe = aspect === "herbe";
  const ech = herbe
    ? [[Math.max(1, d / 2), 1], [Math.max(1, d / 2), 1], [w / 3, d / 3], [1, 1], [Math.max(1, w / 2), 1], [Math.max(1, w / 2), 1]]
    : [[Math.max(1, d / 2), Math.max(1, h / 2)], [Math.max(1, d / 2), Math.max(1, h / 2)], [Math.max(1, w / 2), Math.max(1, d / 2)], [Math.max(1, w / 2), Math.max(1, d / 2)], [Math.max(1, w / 2), Math.max(1, h / 2)], [Math.max(1, w / 2), Math.max(1, h / 2)]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * ech[f][0], uv.getY(i) * ech[f][1]);
  }
  return g;
}

// Crée le maillage d'un bloc. aspect : "herbe" ou une couleur CSS (damier de cette couleur).
// propre = true donne une matière à part (pour un bloc qui devient transparent, par exemple).
export function maillageBloc(w, h, d, aspect, propre) {
  let mat = aspect === "herbe" ? matHerbe() : matDamier(aspect);
  if (propre) mat = Array.isArray(mat) ? mat.map((m) => m.clone()) : mat.clone();
  const m = new THREE.Mesh(geoBoite(w, h, d, aspect), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Touffes d'herbe : un seul objet pour toutes, dessiné en une fois.
export function creerTouffes(positions) {
  const geo = new THREE.BufferGeometry(), pos = [], col = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, cx = Math.cos(a) * 0.09, cz = Math.sin(a) * 0.09;
    pos.push(-cx, 0, -cz, cx, 0, cz, 0, 0.24, 0);
    col.push(.05, .2, .03, .05, .2, .03, .22, .55, .1);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), Math.max(1, positions.length));
  im.count = positions.length;
  const o = new THREE.Object3D();
  positions.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]); o.rotation.y = alea(i + 5) * 6.28;
    const s = 0.7 + alea(i + 8) * 0.8; o.scale.set(s, s * (0.8 + alea(i + 9) * 0.6), s);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  });
  im.receiveShadow = true;
  return im;
}

// Panneau de texte toujours tourné vers la caméra.
export function panneauTexte(txt, opts) {
  opts = opts || {};
  const taille = opts.taille || 28, haut = taille * 2.1, police = (opts.gras || 600) + " " + taille + "px system-ui,sans-serif";
  const c = document.createElement("canvas"); let k = c.getContext("2d"); k.font = police;
  const lw = Math.ceil(k.measureText(txt).width) + taille * 1.6;
  c.width = lw; c.height = Math.ceil(haut); k = c.getContext("2d");
  k.fillStyle = opts.fond || "rgba(20,22,32,.75)"; k.beginPath(); k.roundRect(3, haut * 0.12, lw - 6, haut * 0.76, taille * 0.45); k.fill();
  k.fillStyle = opts.couleur || "#fff"; k.font = police; k.textAlign = "center"; k.textBaseline = "middle"; k.fillText(txt, lw / 2, haut * 0.52);
  const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, depthTest: opts.devant ? false : true }));
  const echelle = opts.echelle || 0.6;
  sp.scale.set(echelle * lw / haut, echelle, 1);
  if (opts.devant) sp.renderOrder = 10;
  return sp;
}
