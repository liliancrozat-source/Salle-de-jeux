(function(){
  "use strict";
  // 1 unité = 1 bloc. Le perso fait 0,7 bloc de large et 1,6 de haut.
  var DEFAUT={vitesse:7,accel:45,frein:55,airControle:0.7,saut:2.6,gravite:38,chute:1.6,chuteMax:28,coyote:0.10,tampon:0.12,camDist:7,camHaut:1.2,sensi:1,rotation:14,camAuto:0.6,camCote:0.35,doubleSaut:1.6,sprint:1.6,doubleAppui:0.3};
  var R=Object.assign({},DEFAUT);
  var CURSEURS=[
    ["vitesse","Vitesse max","blocs/s",3,14,0.1,"Vitesse en courant."],
    ["accel","Accélération","",10,150,1,"Plus c'est haut, plus il atteint vite sa vitesse max."],
    ["frein","Freinage","",10,150,1,"Plus c'est bas, plus il glisse en lâchant la touche."],
    ["airControle","Contrôle en l'air","×",0.2,1,0.05,"1 = on dirige autant en l'air qu'au sol."],
    ["saut","Hauteur du saut","blocs",1,6,0.1,"Hauteur des pieds en gardant la touche appuyée."],
    ["gravite","Gravité","",15,100,1,"Plus c'est haut, plus le saut est court et sec."],
    ["chute","Chute plus rapide","×",1,3,0.05,"La descente est plus rapide que la montée (moins « flottant »)."],
    ["chuteMax","Vitesse de chute max","blocs/s",10,50,0.5,""],
    ["coyote","Tolérance au bord","s",0,0.25,0.01,"On peut encore sauter un instant après avoir quitté une plateforme."],
    ["tampon","Saut anticipé","s",0,0.25,0.01,"Un appui juste avant d'atterrir déclenche quand même le saut."],
    ["doubleSaut","Hauteur du double saut","blocs",0,4,0.1,"Deuxième appui sur Espace en l'air. 0 = pas de double saut."],
    ["sprint","Vitesse de sprint","×",1,2.5,0.05,"Double appui sur avancer, puis garde la touche enfoncée."],
    ["doubleAppui","Délai du double appui","s",0.15,0.5,0.01,"Temps max entre les deux appuis pour déclencher le sprint."],
    ["rotation","Vitesse de rotation du perso","",4,30,1,"À quelle vitesse il se tourne vers où il va."],
    ["camDist","Distance de la caméra","blocs",3,14,0.1,""],
    ["camHaut","Hauteur de la caméra","blocs",0,4,0.1,"Au-dessus de la tête du perso."],
    ["sensi","Sensibilité de la souris","×",0.2,3,0.05,""],
    ["camCote","Suivi sur les côtés","",0,1,0.05,"Quand tu vas à droite ou à gauche, la caméra tourne doucement : tu décris un arc. 0 = pas de suivi."],
    ["camAuto","Caméra automatique","",0,1,0.05,"0 = la caméra ne bouge qu'à la souris. Plus c'est haut, plus elle se replace vite derrière le perso quand tu avances."]
  ];
  try{var s=JSON.parse(localStorage.getItem("bac3d-reglages")||"null");if(s)Object.keys(DEFAUT).forEach(function(k){if(typeof s[k]==="number")R[k]=s[k]})}catch(e){}

  // ---------- Scène ----------
  var cv=document.getElementById("jeu");
  var rendu=new THREE.WebGLRenderer({canvas:cv,antialias:true});
  rendu.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  rendu.outputEncoding=THREE.sRGBEncoding;rendu.shadowMap.enabled=true;rendu.shadowMap.type=THREE.PCFSoftShadowMap;
  var scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9fc7ff);
  scene.fog=new THREE.Fog(0x9fc7ff,45,140);
  var cam=new THREE.PerspectiveCamera(60,1,0.1,400);
  scene.add(new THREE.HemisphereLight(0xdfefff,0x5a6b4a,0.9));
  var soleil=new THREE.DirectionalLight(0xffffff,0.9);
  soleil.position.set(20,40,15);soleil.castShadow=true;
  soleil.shadow.mapSize.set(2048,2048);
  var sc=soleil.shadow.camera;sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=1;sc.far=120;
  scene.add(soleil);scene.add(soleil.target);

  // Damier au sol : indispensable pour juger les distances en 3D
  function texDamier(a,b){
    var c=document.createElement("canvas");c.width=c.height=128;var x=c.getContext("2d");
    x.fillStyle=a;x.fillRect(0,0,128,128);x.fillStyle=b;x.fillRect(0,0,64,64);x.fillRect(64,64,64,64);
    x.strokeStyle="rgba(0,0,0,.12)";x.lineWidth=2;x.strokeRect(0,0,128,128);
    var t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.anisotropy=8;return t;
  }

  // ---------- Niveau d'essai ----------
  // Chaque élément : {x,y,z (coin bas), w,h,d, c (couleur), type}
  // type : "fixe", "mobile" (va-et-vient entre a et b), "fragile" (s'effondre), "trampo" (propulse)
  var BLOCS=[];
  function bloc(x,y,z,w,h,d,coul,extra){var o=Object.assign({x:x,y:y,z:z,w:w,h:h,d:d,c:coul,type:"fixe",solide:true},extra||{});BLOCS.push(o);return o}
  // plateforme centrée en (cx, cz), dessus à la hauteur « haut »
  function plat(cx,haut,cz,w,d,coul,extra){return bloc(cx-w/2,haut-1,cz-d/2,w,1,d,coul||"#cdbf9f",extra)}
  var C_DEPART="sol",C_NORMAL="#cdbf9f",C_MOBILE="#7cc4ff",C_FRAGILE="#f2a35e",C_TRAMPO="#ff6fae",C_TOUR="#a690e8",C_ARRIVEE="#ffd84d";
  // A. On avance au-dessus du vide
  plat(0,0,0,8,8,C_DEPART);
  plat(0,0,-9,4,4);plat(0,0,-16,3,3);plat(0,1,-22,3,3);plat(0,2,-28,3,3);
  var mob1=plat(0,2,-35,3,3,C_MOBILE,{type:"mobile",dz:-8,periode:5});      // traverse le grand trou
  plat(0,2,-48,6,6);                                                         // checkpoint 1
  // B. Plateformes fragiles puis saut au sprint
  [-54,-58,-62,-66].forEach(function(z){plat(0,2,z,2.2,2.2,C_FRAGILE,{type:"fragile"})});
  plat(0,2,-72,5,5);
  plat(0,2,-83.5,5,6);                                                       // écart de 6 : il faut sprinter (ou double sauter)
  // C. L'ascension autour de la tour
  plat(0,2,-92,4,4);
  bloc(-2,-12,-102,4,36,4,C_TOUR);                                           // la tour (dessus à 24)
  var R_SPI=4.25;
  function spirale(k,haut,coul,extra){var a=k*Math.PI/3;return plat(Math.sin(a)*R_SPI,haut,-100+Math.cos(a)*R_SPI,2.5,2.5,coul,extra)}
  spirale(0,4);spirale(1,6);spirale(2,8);spirale(3,10);
  spirale(4,10,C_TRAMPO,{type:"trampo",force:8.5});
  spirale(5,17);                                                             // checkpoint 3
  var asc=spirale(6,17,C_MOBILE,{type:"mobile",dy:8.5,periode:6});           // ascenseur
  plat(0,25,-100,6,6,C_ARRIVEE);                                             // arrivée, posée sur la tour
  var CHECKPOINTS=[{x:0,y:0,z:0},{x:0,y:2,z:-48},{x:0,y:2,z:-83.5},{x:Math.sin(5*Math.PI/3)*R_SPI,y:17,z:-100+Math.cos(5*Math.PI/3)*R_SPI}];
  var ARRIVEE={x:0,y:25,z:-100};
  var DEPART=new THREE.Vector3(0,0,0);

  // mer très loin en dessous, pour sentir le vide
  var mer=new THREE.Mesh(new THREE.PlaneGeometry(800,800),new THREE.MeshLambertMaterial({color:0x4f86c6}));
  mer.rotation.x=-Math.PI/2;mer.position.y=-40;scene.add(mer);

  // Textures dessinées en code : herbe sur le dessus, terre avec un rebord d'herbe sur les côtés
  function alea(n){var x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)}
  var TEX_HERBE=(function(){
    var c=document.createElement("canvas");c.width=c.height=256;var k=c.getContext("2d");
    k.fillStyle="#6cbf4a";k.fillRect(0,0,256,256);
    for(var i=0;i<2600;i++){var x=alea(i)*256,y=alea(i+9000)*256,r=alea(i+5000);
      k.fillStyle=r<.45?"#5aad3c":r<.8?"#7fcf58":"#8fdb63";k.fillRect(x,y,2+alea(i+77)*3,2+alea(i+33)*3)}
    k.strokeStyle="rgba(40,110,30,.55)";k.lineWidth=1.5;
    for(var j=0;j<420;j++){var bx=alea(j+300)*256,by=alea(j+700)*256;k.beginPath();k.moveTo(bx,by);k.lineTo(bx+(alea(j+11)-.5)*6,by-5-alea(j+13)*6);k.stroke()}
    return c;
  })();
  var TEX_COTE=(function(){
    var c=document.createElement("canvas");c.width=256;c.height=128;var k=c.getContext("2d");
    k.fillStyle="#8a5a3b";k.fillRect(0,0,256,128);
    for(var i=0;i<700;i++){var r=alea(i+40);k.fillStyle=r<.5?"#7a4e33":r<.85?"#9a6845":"#6b432c";k.fillRect(alea(i+1)*256,30+alea(i+2)*98,2+alea(i+3)*4,2+alea(i+4)*3)}
    // rebord d'herbe qui « coule » un peu sur la terre
    k.fillStyle="#6cbf4a";k.fillRect(0,0,256,22);
    for(var x=0;x<256;x+=6){var hh=22+alea(x+900)*14;k.fillRect(x,0,6,hh)}
    k.fillStyle="#5aad3c";for(var y=0;y<12;y++)k.fillRect(alea(y+60)*256,4+alea(y+70)*12,14,3);
    return c;
  })();
  function texDe(canvas,rx,ry){var t=new THREE.CanvasTexture(canvas);t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(rx,ry);return t}
  function matHerbe(b){
    var dessus=new THREE.MeshLambertMaterial({map:texDe(TEX_HERBE,b.w/3,b.d/3)});
    var cx=new THREE.MeshLambertMaterial({map:texDe(TEX_COTE,Math.max(1,b.d/2),1)});
    var cz=new THREE.MeshLambertMaterial({map:texDe(TEX_COTE,Math.max(1,b.w/2),1)});
    var dessous=new THREE.MeshLambertMaterial({color:0x6b432c});
    return [cx,cx,dessus,dessous,cz,cz]; // ordre des faces : +x, -x, +y, -y, +z, -z
  }
  var touffesPos=[];
  var maillages=[];
  BLOCS.forEach(function(b){
    var g=new THREE.BoxGeometry(b.w,b.h,b.d),m;
    var herbe=b.type==="fixe"&&(b.c==="sol"||b.c==="#cdbf9f");
    if(herbe){m=matHerbe(b);
      var n=Math.round(b.w*b.d*1.6);for(var i=0;i<n;i++)touffesPos.push([b.x+0.2+alea(touffesPos.length*3+1)*(b.w-0.4),b.y+b.h,b.z+0.2+alea(touffesPos.length*3+2)*(b.d-0.4)]);
    }
    else{var t2=texDamier(b.c,new THREE.Color(b.c).multiplyScalar(0.9).getStyle());t2.repeat.set(Math.max(1,b.w/2),Math.max(1,b.d/2));m=new THREE.MeshLambertMaterial({map:t2,transparent:b.type==="fragile"})}
    var me=new THREE.Mesh(g,m);me.position.set(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);me.castShadow=true;me.receiveShadow=true;
    scene.add(me);maillages.push(me);b.mesh=me;b.x0=b.x;b.y0=b.y;b.z0=b.z;b.dx=0;b.dy_=0;b.dzv=0;
    if(b.type==="fragile"){b.etat="ok";b.t=0}
  });
  // touffes d'herbe : un seul objet dessiné en une fois, donc très léger
  (function(){
    var geo=new THREE.BufferGeometry(),pos=[],col=[];
    for(var k=0;k<3;k++){var a=k*Math.PI/3,cx=Math.cos(a)*0.09,cz=Math.sin(a)*0.09;
      pos.push(-cx,0,-cz, cx,0,cz, 0,0.24,0);col.push(.05,.2,.03, .05,.2,.03, .22,.55,.1)}
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("color",new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
    var mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    var im=new THREE.InstancedMesh(geo,mat,touffesPos.length),o=new THREE.Object3D();
    touffesPos.forEach(function(p,i){o.position.set(p[0],p[1],p[2]);o.rotation.y=alea(i+5)*6.28;var sc=0.7+alea(i+8)*0.8;o.scale.set(sc,sc*(0.8+alea(i+9)*0.6),sc);o.updateMatrix();im.setMatrixAt(i,o.matrix)});
    im.receiveShadow=true;scene.add(im);
  })();
  // étiquettes flottantes
  function etiquette(txt,x,y,z){
    var c=document.createElement("canvas"),k=c.getContext("2d");k.font="600 28px system-ui,sans-serif";
    var lw=Math.ceil(k.measureText(txt).width)+48;c.width=lw;c.height=64;k=c.getContext("2d");
    k.fillStyle="rgba(20,22,32,.75)";k.beginPath();k.roundRect(4,8,lw-8,48,14);k.fill();
    k.fillStyle="#fff";k.font="600 28px system-ui,sans-serif";k.textAlign="center";k.textBaseline="middle";k.fillText(txt,lw/2,33);
    var tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,depthWrite:false}));
    sp.scale.set(0.6*lw/64,0.6,1);sp.position.set(x,y,z);scene.add(sp);
  }
  etiquette("Plateforme mobile",0,4.2,-31);
  etiquette("Fragiles : ne traîne pas !",0,4.2,-52);
  etiquette("Écart de 6 : sprinte (Z Z) !",0,4.2,-76);
  etiquette("Trampoline",Math.sin(4*Math.PI/3)*R_SPI,12,-100+Math.cos(4*Math.PI/3)*R_SPI);
  etiquette("Ascenseur",Math.sin(2*Math.PI)*R_SPI,19.5,-100+Math.cos(2*Math.PI)*R_SPI);
  // drapeaux de checkpoint
  var drapeaux=CHECKPOINTS.map(function(c,i){
    if(i===0)return null;
    var g=new THREE.Group();
    var mat=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.2,8),new THREE.MeshLambertMaterial({color:0xdddddd}));mat.position.y=1.1;g.add(mat);
    var tissu=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.55,0.05),new THREE.MeshLambertMaterial({color:0xb0b0b0}));tissu.position.set(0.48,1.9,0);g.add(tissu);
    g.position.set(c.x+1.2,c.y,c.z);scene.add(g);g.userData.tissu=tissu;return g;
  });
  // arche d'arrivée
  (function(){
    var g=new THREE.Group(),m=new THREE.MeshLambertMaterial({color:0x22252f});
    var p1=new THREE.Mesh(new THREE.BoxGeometry(0.3,3,0.3),m);p1.position.set(-2,1.5,0);g.add(p1);
    var p2=p1.clone();p2.position.x=2;g.add(p2);
    var c=document.createElement("canvas");c.width=256;c.height=64;var k=c.getContext("2d");
    for(var i=0;i<16;i++)for(var j=0;j<4;j++){k.fillStyle=(i+j)%2?"#111":"#fff";k.fillRect(i*16,j*16,16,16)}
    var tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;
    var ban=new THREE.Mesh(new THREE.BoxGeometry(4.3,0.7,0.2),new THREE.MeshLambertMaterial({map:tx}));ban.position.y=3;g.add(ban);
    g.position.set(ARRIVEE.x,ARRIVEE.y,ARRIVEE.z+1.5);scene.add(g);
  })();

  // ---------- Perso ----------
  var LARG=0.35,HAUT=1.6;
  // Bonhomme très simple : tête, corps, bras avec mains, jambes avec pieds. Les membres pivotent pour l'animation.
  function couleur(h){return new THREE.Color(h).convertSRGBToLinear()}
  var M_PEAU=new THREE.MeshLambertMaterial({color:couleur(0xf6c79a)}),M_SOMBRE=new THREE.MeshLambertMaterial({color:couleur(0x2f3547)});
  function piece(geo,mat,parent,x,y,z){var m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
  function creerBonhomme(coul){
    var g=new THREE.Group(),M=new THREE.MeshLambertMaterial({color:couleur(coul)});
    var B={g:g,mat:M,phase:0};
    B.corps=piece(new THREE.CapsuleGeometry(0.24,0.32,6,12),M,g,0,1.0,0);
    B.tete=piece(new THREE.SphereGeometry(0.26,18,14),M_PEAU,g,0,1.47,0);
    piece(new THREE.SphereGeometry(0.045,8,6),M_SOMBRE,B.tete,-0.09,0.03,0.235);
    piece(new THREE.SphereGeometry(0.045,8,6),M_SOMBRE,B.tete,0.09,0.03,0.235);
    piece(new THREE.SphereGeometry(0.27,18,10,0,Math.PI*2,0,Math.PI/2.2),M,B.tete,0,0.03,0);
    piece(new THREE.BoxGeometry(0.3,0.04,0.18),M,B.tete,0,0.1,0.25);
    function membre(x,y,longueur,rayon,mat,bout,boutMat){
      var pivot=new THREE.Group();pivot.position.set(x,y,0);g.add(pivot);
      piece(new THREE.CapsuleGeometry(rayon,longueur,4,8),mat,pivot,0,-longueur/2-rayon*0.5,0);
      piece(bout,boutMat,pivot,0,-longueur-rayon*1.2,bout.type==="BoxGeometry"?0.06:0);
      return pivot;
    }
    B.brasG=membre(-0.33,1.2,0.3,0.075,M,new THREE.SphereGeometry(0.095,10,8),M_PEAU);
    B.brasD=membre(0.33,1.2,0.3,0.075,M,new THREE.SphereGeometry(0.095,10,8),M_PEAU);
    B.jambeG=membre(-0.12,0.72,0.42,0.095,M_SOMBRE,new THREE.BoxGeometry(0.17,0.1,0.28),M_SOMBRE);
    B.jambeD=membre(0.12,0.72,0.42,0.095,M_SOMBRE,new THREE.BoxGeometry(0.17,0.1,0.28),M_SOMBRE);
    scene.add(g);return B;
  }
  // v : vitesse horizontale, vy : vitesse verticale
  function animerBonhomme(B,v,sol,vy,sprint,dt){
    var k=Math.min(1,v/7);
    if(sol){
      B.phase+=dt*(4+v*1.25);
      var amp=0.95*k,s1=Math.sin(B.phase);
      B.jambeG.rotation.x=s1*amp;B.jambeD.rotation.x=-s1*amp;
      B.brasG.rotation.x=-s1*amp*0.9;B.brasD.rotation.x=s1*amp*0.9;
      B.brasG.rotation.z=-0.08;B.brasD.rotation.z=0.08;
      B.corps.rotation.x=0.12*k+(sprint?0.12:0);
      var rebond=Math.abs(Math.cos(B.phase))*0.05*k+(k<0.05?Math.sin(performance.now()/500)*0.012:0);
      B.corps.position.y=1.0+rebond;B.tete.position.y=1.47+rebond;
    }else{
      var montee=vy>0?1:0.6,f=Math.min(1,dt*12),f2=Math.min(1,dt*10);
      B.jambeG.rotation.x+=(0.7*montee-B.jambeG.rotation.x)*f;
      B.jambeD.rotation.x+=(-0.35-B.jambeD.rotation.x)*f;
      B.brasG.rotation.x+=(-0.4-B.brasG.rotation.x)*f2;B.brasD.rotation.x+=(-0.4-B.brasD.rotation.x)*f2;
      B.brasG.rotation.z+=(-1.0-B.brasG.rotation.z)*f2;B.brasD.rotation.z+=(1.0-B.brasD.rotation.z)*f2;
      B.corps.rotation.x*=0.9;
    }
  }
  var MOI=creerBonhomme(0xff8a1f),perso=MOI.g;
  function animer(dt){animerBonhomme(MOI,Math.hypot(P.v.x,P.v.z),P.sol,P.v.y,P.sprint,dt)}
  // ombre ronde toujours sous le perso : pour voir où on va atterrir
  var ombre=new THREE.Mesh(new THREE.CircleGeometry(0.42,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.35,depthWrite:false}));
  ombre.rotation.x=-Math.PI/2;scene.add(ombre);

  var anneau=new THREE.Mesh(new THREE.RingGeometry(0.35,0.55,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false}));
  anneau.rotation.x=-Math.PI/2;anneau.visible=false;scene.add(anneau);
  var P={p:DEPART.clone(),v:new THREE.Vector3(),sol:true,coyote:0,tampon:0,angle:Math.PI,doubleDispo:true,sprint:false,ecrase:0,saut:null};
  var chutes=0,dernier={h:null,d:null};
  var G={cp:0,debut:null,fin:null,temps:0,t:0};
  var record=null;try{record=+localStorage.getItem("niveau-essai-record")||null}catch(e){}
  var touches={};
  var yaw=0,pitch=0.32;

  function chevauche(p,b){return p.x+LARG>b.x&&p.x-LARG<b.x+b.w&&p.z+LARG>b.z&&p.z-LARG<b.z+b.d&&p.y+HAUT>b.y&&p.y<b.y+b.h}
  var SOLIDES=BLOCS;
  function resoudre(axe){
    for(var i=0;i<SOLIDES.length;i++){
      var b=SOLIDES[i];if(!b.solide||!chevauche(P.p,b))continue;
      if(axe==="x"){P.p.x=P.v.x>0?b.x-LARG-1e-4:b.x+b.w+LARG+1e-4;P.v.x=0}
      else if(axe==="z"){P.p.z=P.v.z>0?b.z-LARG-1e-4:b.z+b.d+LARG+1e-4;P.v.z=0}
      else{
        if(P.v.y<=0){
          P.p.y=b.y+b.h;
          if(b.type==="trampo"){P.v.y=Math.sqrt(2*R.gravite*b.force);P.propulse=true;P.doubleDispo=true;P.ecrase=0.9;P.saut=null;continue}
          if(!P.sol)atterrir();P.sol=true;P.support=b;
        }
        else P.p.y=b.y-HAUT-1e-4;
        P.v.y=0;
      }
    }
  }
  function sousLePerso(){
    var top=-Infinity;
    for(var i=0;i<SOLIDES.length;i++){var b=SOLIDES[i];
      if(b.solide&&P.p.x>b.x&&P.p.x<b.x+b.w&&P.p.z>b.z&&P.p.z<b.z+b.d&&b.y+b.h<=P.p.y+0.01)top=Math.max(top,b.y+b.h)}
    return top;
  }
  function atterrir(){
    P.doubleDispo=true;
    P.ecrase=Math.min(1,Math.abs(P.v.y)/22+0.25);
    if(P.saut){dernier.h=Math.max(0,P.saut.max-P.saut.y);dernier.d=Math.hypot(P.p.x-P.saut.x,P.p.z-P.saut.z);P.saut=null}
  }
  function sauter(){
    P.v.y=Math.sqrt(2*R.gravite*R.saut);P.sol=false;P.coyote=0;P.tampon=0;P.ecrase=-0.6;
    P.saut={x:P.p.x,y:P.p.y,z:P.p.z,max:P.p.y};
  }
  function doubleSaut(){
    P.v.y=Math.sqrt(2*R.gravite*R.doubleSaut);P.doubleDispo=false;P.tampon=0;P.ecrase=-0.7;
    if(P.saut)P.saut.max=Math.max(P.saut.max,P.p.y);
    anneau.position.set(P.p.x,P.p.y+0.05,P.p.z);anneau.userData.t=0.35;anneau.visible=true;
  }
  function reapparaitre(){var c=CHECKPOINTS[G.cp];P.p.set(c.x,c.y,c.z);P.v.set(0,0,0);P.sol=true;P.saut=null;P.doubleDispo=true;P.support=null;P.sprint=false}
  function recommencer(){
    G.cp=0;G.debut=null;G.fin=null;G.temps=0;chutes=0;
    drapeaux.forEach(function(d){if(d)d.userData.tissu.material.color.set(0xb0b0b0)});
    reapparaitre();P.angle=Math.PI;yaw=0;
    document.getElementById("fin").hidden=true;
  }

  var dirMonde=new THREE.Vector3();
  function majPlateformes(dt){
    G.t+=dt;
    BLOCS.forEach(function(b){
      if(b.type==="mobile"){
        var k=0.5-0.5*Math.cos(2*Math.PI*tempsPartage()/b.periode);
        var nx=b.x0,ny=b.y0+(b.dy||0)*k,nz=b.z0+(b.dz||0)*k;
        b.dx=nx-b.x;b.dy_=ny-b.y;b.dzv=nz-b.z;b.x=nx;b.y=ny;b.z=nz;
        b.mesh.position.set(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);
        // une plateforme qui monte et rencontre les pieds du perso le soulève (au lieu de le pousser sur le côté)
        if(chevauche(P.p,b)&&P.p.y>=b.y+b.h-0.7){P.p.y=b.y+b.h;if(P.v.y<0)P.v.y=0;if(!P.sol)atterrir();P.sol=true;P.support=b}
      }else if(b.type==="fragile"){
        if(b.etat==="tremble"){b.t-=dt;b.mesh.position.x=b.x+b.w/2+(Math.random()-.5)*0.12;if(b.t<=0){b.etat="tombe";b.solide=false;b.t=2.5}}
        else if(b.etat==="tombe"){b.t-=dt;b.mesh.position.y-=dt*(9*(2.5-b.t));b.mesh.material.opacity=Math.max(0,b.t/2.5);
          if(b.t<=0){b.etat="ok";b.solide=true;b.mesh.position.set(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);b.mesh.material.opacity=1}}
      }
    });
  }
  function etape(dt){
    majPlateformes(dt);
    // on reste collé à la plateforme qui nous porte
    majAutres();
    if(P.sol&&P.support&&(P.support.type==="mobile"||P.support.type==="joueur")){P.p.x+=P.support.dx;P.p.y+=P.support.dy_;P.p.z+=P.support.dzv}
    if(P.sol&&P.support&&P.support.type==="fragile"&&P.support.etat==="ok"){P.support.etat="tremble";P.support.t=0.55}
    var av=(touches.KeyW||touches.KeyZ||touches.ArrowUp)?1:0,re=(touches.KeyS||touches.ArrowDown)?1:0;
    var ga=(touches.KeyA||touches.KeyQ||touches.ArrowLeft)?1:0,dr=(touches.KeyD||touches.ArrowRight)?1:0;
    var f=av-re,l=dr-ga;
    // les touches sont relatives à la caméra
    var fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
    dirMonde.set(fx*f+rx*l,0,fz*f+rz*l);
    var ctrl=P.sol?1:R.airControle;
    var hv=new THREE.Vector2(P.v.x,P.v.z);
    if(dirMonde.lengthSq()>0){
      var amp=Math.min(1,dirMonde.length());dirMonde.normalize();
      if(!f||f<0)P.sprint=false;
      var vmax=R.vitesse*(P.sprint?R.sprint:1);
      var cible=new THREE.Vector2(dirMonde.x*vmax*amp,dirMonde.z*vmax*amp);
      var diff=cible.clone().sub(hv),pas=R.accel*ctrl*dt;
      if(diff.length()>pas)diff.setLength(pas);hv.add(diff);
      var vise=Math.atan2(dirMonde.x,dirMonde.z),da=((vise-P.angle+Math.PI*3)%(Math.PI*2))-Math.PI;
      P.angle+=da*Math.min(1,R.rotation*dt);
    }else{
      var fr=R.frein*ctrl*dt,lo=hv.length();
      if(lo<=fr)hv.set(0,0);else hv.setLength(lo-fr);
    }
    P.v.x=hv.x;P.v.z=hv.y;
    if(P.sol)P.coyote=R.coyote;else P.coyote=Math.max(0,P.coyote-dt);
    P.tampon=Math.max(0,P.tampon-dt);
    if(P.tampon>0&&(P.sol||P.coyote>0))sauter();
    var tient=touches.Space;
    if(P.v.y<=0)P.propulse=false;
    var g=R.gravite;if(P.v.y<0)g*=R.chute;else if(P.v.y>0&&!tient&&!P.propulse)g*=2.2;
    P.v.y-=g*dt;if(P.v.y<-R.chuteMax)P.v.y=-R.chuteMax;
    P.p.x+=P.v.x*dt;resoudre("x");
    P.p.z+=P.v.z*dt;resoudre("z");
    P.sol=false;P.support=null;P.p.y+=P.v.y*dt;resoudre("y");
    if(P.saut)P.saut.max=Math.max(P.saut.max,P.p.y);
    if(P.p.y<-25){chutes++;reapparaitre()}
    if(G.debut!=null&&G.fin==null)G.temps=G.t-G.debut;
    // checkpoints : on les valide en passant à côté du drapeau
    for(var ci=G.cp+1;ci<CHECKPOINTS.length;ci++){var c=CHECKPOINTS[ci];
      if(Math.abs(P.p.y-c.y)<1.5&&Math.hypot(P.p.x-c.x,P.p.z-c.z)<2.6){G.cp=ci;drapeaux[ci].userData.tissu.material.color.set(0x5fdc6e);annonce("Checkpoint "+ci+" !")}}
    if(G.fin==null&&P.sol&&Math.abs(P.p.y-ARRIVEE.y)<0.2&&Math.hypot(P.p.x-ARRIVEE.x,P.p.z-ARRIVEE.z)<3)arriver();
    P.ecrase*=Math.pow(0.0005,dt);
    if(anneau.visible){anneau.userData.t-=dt;var k=1-anneau.userData.t/0.35;anneau.scale.setScalar(1+k*1.8);anneau.material.opacity=0.8*(1-k);if(anneau.userData.t<=0)anneau.visible=false}
  }

  // ---------- Caméra derrière le perso (avec anti-traversée des murs) ----------
  var ray=new THREE.Raycaster(),tete=new THREE.Vector3(),camVoulue=new THREE.Vector3(),camLisse=null;
  var derniereSouris=-10;
  function majCamera(dt){
    var vh=Math.hypot(P.v.x,P.v.z),av=touches.KeyW||touches.KeyZ||touches.ArrowUp,re=touches.KeyS||touches.ArrowDown;
    var cote=(touches.KeyA||touches.KeyQ||touches.ArrowLeft||touches.KeyD||touches.ArrowRight)&&!av&&!re;
    var libre=performance.now()/1000-derniereSouris>1.2;
    var taux=0;
    if(vh>1&&libre){
      if(av&&!re)taux=R.camAuto*3;                     // on avance : elle se replace derrière
      else if(cote)taux=R.camCote*1.2;                 // sur le côté : elle tourne doucement (arc de cercle)
    }                                                  // en arrière : elle ne bouge pas
    if(taux>0){
      var cible=P.angle+Math.PI,da=((cible-yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
      yaw+=da*Math.min(1,taux*dt);
    }
    tete.set(P.p.x,P.p.y+HAUT+R.camHaut*0.4,P.p.z);
    var cp=Math.cos(pitch);
    camVoulue.set(Math.sin(yaw)*cp,Math.sin(pitch),Math.cos(yaw)*cp);
    var dist=R.camDist;
    ray.set(tete,camVoulue);ray.far=dist;
    var hits=ray.intersectObjects(maillages,false);
    if(hits.length)dist=Math.max(0.6,hits[0].distance-0.3);
    var pos=tete.clone().addScaledVector(camVoulue,dist);pos.y+=R.camHaut*0.6;
    if(!camLisse)camLisse=pos.clone();
    camLisse.lerp(pos,1-Math.pow(0.0001,dt));
    if(hits.length)camLisse.copy(pos); // contre un mur : pas de lissage, sinon on voit à travers
    cam.position.copy(camLisse);
    cam.lookAt(tete.x,tete.y+R.camHaut*0.3,tete.z);
  }

  // ---------- Boucle ----------
  var PAS=1/120,acc=0,prec=performance.now();
  function taille(){var w=innerWidth,h=innerHeight;rendu.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  addEventListener("resize",taille);taille();
  function boucle(t){
    var dt=Math.min(0.1,(t-prec)/1000);prec=t;acc+=dt;
    while(acc>=PAS){etape(PAS);acc-=PAS}
    perso.position.copy(P.p);perso.rotation.y=P.angle;animer(dt);
    afficherAutres(dt);envoyerEtat();
    var e=P.ecrase;perso.scale.set(1+e*0.25,1-e*0.3,1+e*0.25);
    var sol=sousLePerso();ombre.visible=isFinite(sol);
    if(ombre.visible){ombre.position.set(P.p.x,sol+0.02,P.p.z);var hh=P.p.y-sol;ombre.scale.setScalar(Math.max(0.45,1-hh*0.06));ombre.material.opacity=Math.max(0.15,0.4-hh*0.02)}
    soleil.position.set(P.p.x+20,P.p.y+40,P.p.z+15);soleil.target.position.copy(P.p);
    majCamera(dt);
    rendu.render(scene,cam);hud();
    requestAnimationFrame(boucle);
  }
  function chrono(t){var m=Math.floor(t/60),s2=t-m*60;return m+":"+(s2<10?"0":"")+s2.toFixed(2)}
  function hud(){
    document.getElementById("h-t").textContent=chrono(G.temps);
    document.getElementById("h-c").textContent=chutes;
    document.getElementById("h-cp").textContent=G.cp+" / "+(CHECKPOINTS.length-1);
    document.getElementById("h-r").textContent=record?chrono(record):"–";
    document.getElementById("h-v").textContent=P.sprint?"sprint":"";
  }
  var annT=null;
  function annonce(t){var a=document.getElementById("annonce");a.textContent=t;a.hidden=false;clearTimeout(annT);annT=setTimeout(function(){a.hidden=true},1600)}
  function arriver(){
    G.fin=G.t;var t=G.temps,nouveau=!record||t<record;
    if(nouveau){record=t;try{localStorage.setItem("niveau-essai-record",String(t))}catch(e){}}
    document.getElementById("f-t").textContent=chrono(t);
    document.getElementById("f-c").textContent=chutes;
    document.getElementById("f-r").textContent=nouveau?"Nouveau record !":"Record : "+chrono(record);
    document.getElementById("fin").hidden=false;
    if(document.exitPointerLock)document.exitPointerLock();
  }

  // ---------- Souris (caméra) ----------
  var verrou=false,glisse=false;
  cv.addEventListener("mousedown",function(e){
    glisse=true;
    if(!verrou&&cv.requestPointerLock){try{var pr=cv.requestPointerLock();if(pr&&pr.catch)pr.catch(function(){})}catch(x){}}
  });
  addEventListener("mouseup",function(){glisse=false});
  document.addEventListener("pointerlockchange",function(){verrou=document.pointerLockElement===cv;majClic()});
  var aJoue=false;
  function majClic(){document.getElementById("clic").hidden=verrou||aJoue}
  // le message d'accueil disparaît dès qu'on joue, même si la souris n'est pas capturée
  addEventListener("keydown",function(){if(!aJoue){aJoue=true;majClic()}});
  cv.addEventListener("mousedown",function(){if(!aJoue){aJoue=true;majClic()}});
  document.addEventListener("mousemove",function(e){
    if(!verrou&&!glisse)return;
    var dx=e.movementX||0,dy=e.movementY||0;
    if(!dx&&!dy)return;
    derniereSouris=performance.now()/1000;
    yaw-=dx*0.0025*R.sensi;
    pitch=Math.max(-0.35,Math.min(1.25,pitch+dy*0.0025*R.sensi));
  });

  // ---------- Clavier ----------
  var JEU=["KeyW","KeyA","KeyS","KeyD","KeyZ","KeyQ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"];
  addEventListener("keydown",function(e){
    if(e.target&&(e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA"))return; // on tape son prénom ou un code
    if(e.code==="Tab"){e.preventDefault();var p=document.getElementById("panneau");p.hidden=!p.hidden;if(!p.hidden&&document.exitPointerLock)document.exitPointerLock();return}
    if(JEU.indexOf(e.code)>=0){
      e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
      if(e.code==="Space"&&!touches.Space){
        if(!P.sol&&P.coyote<=0&&P.doubleDispo&&R.doubleSaut>0)doubleSaut();
        else P.tampon=R.tampon||0.001;
      }
      var avance=e.code==="KeyW"||e.code==="KeyZ"||e.code==="ArrowUp";
      if(avance&&!touches[e.code]){var t=performance.now()/1000;if(t-dernierAvance<R.doubleAppui)P.sprint=true;dernierAvance=t}
      touches[e.code]=true;
      if(G.debut==null&&G.fin==null)G.debut=G.t;
    }
    if(e.code==="KeyR")recommencer();
  },true);
  var dernierAvance=-10;
  addEventListener("keyup",function(e){touches[e.code]=false;if((e.code==="KeyW"||e.code==="KeyZ"||e.code==="ArrowUp")&&!(touches.KeyW||touches.KeyZ||touches.ArrowUp))P.sprint=false},true);
  addEventListener("blur",function(){touches={}});

  // ---------- Curseurs ----------
  var zone=document.getElementById("curseurs");
  function fmt(v,pas){return pas<0.1?v.toFixed(2):pas<1?v.toFixed(1):String(Math.round(v))}
  function exporter(){
    document.getElementById("export").value="Réglages bac à sable 3D :\n"+CURSEURS.map(function(c){return c[1]+" : "+fmt(R[c[0]],c[5])+(c[2]?" "+c[2]:"")}).join("\n");
    try{localStorage.setItem("bac3d-reglages",JSON.stringify(R))}catch(e){}
  }
  function construire(){
    zone.innerHTML=CURSEURS.map(function(c){
      return '<div class="r"><label for="c-'+c[0]+'">'+c[1]+'<output id="o-'+c[0]+'">'+fmt(R[c[0]],c[5])+(c[2]?" "+c[2]:"")+'</output></label>'+
        '<input type="range" id="c-'+c[0]+'" min="'+c[3]+'" max="'+c[4]+'" step="'+c[5]+'" value="'+R[c[0]]+'">'+(c[6]?'<small>'+c[6]+'</small>':'')+'</div>'}).join("");
    CURSEURS.forEach(function(c){
      var i=document.getElementById("c-"+c[0]);
      i.addEventListener("input",function(){R[c[0]]=+i.value;document.getElementById("o-"+c[0]).textContent=fmt(R[c[0]],c[5])+(c[2]?" "+c[2]:"");exporter()});
      i.addEventListener("change",function(){i.blur()});
    });
    exporter();
  }
  construire();
  document.getElementById("b-defaut").onclick=function(){R=Object.assign({},DEFAUT);construire();this.blur()};
  document.getElementById("b-copier").onclick=function(){
    var t=document.getElementById("export"),b=this;
    var fini=function(){b.textContent="Copié !";setTimeout(function(){b.textContent="Copier mes réglages"},1500)};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t.value).then(fini,function(){t.select();document.execCommand("copy");fini()});
    else{t.select();document.execCommand("copy");fini()}
    b.blur();
  };

  // =================== Coop en ligne ===================
  var COULEURS=[0xff8a1f,0x3fa9ff,0x4fcf5a,0xff5fa8];
  var NET={socket:null,code:null,moi:null,decalage:0,ping:null,dernierEnvoi:0,joueurs:[]};
  var AUTRES={}; // id -> {B, buf:[{t,x,y,z,a,v,vy,sol,sp}], x,y,z,..., boite}
  function tempsPartage(){return ((Date.now()+NET.decalage)%3600000)/1000}
  function etiquetteNom(txt,coul){
    var c=document.createElement("canvas"),k=c.getContext("2d");k.font="700 30px system-ui,sans-serif";
    var lw=Math.ceil(k.measureText(txt).width)+36;c.width=lw;c.height=56;k=c.getContext("2d");
    k.fillStyle="rgba(20,22,32,.7)";k.beginPath();k.roundRect(2,6,lw-4,44,12);k.fill();
    k.fillStyle="#"+new THREE.Color(coul).getHexString();k.font="700 30px system-ui,sans-serif";k.textAlign="center";k.textBaseline="middle";k.fillText(txt,lw/2,29);
    var tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,depthTest:false}));sp.scale.set(0.5*lw/56,0.5,1);sp.renderOrder=10;return sp;
  }
  function ajouterAutre(j){
    if(AUTRES[j.id]||j.id===NET.moi)return;
    var B=creerBonhomme(COULEURS[j.slot%4]),et=etiquetteNom(j.nom,COULEURS[j.slot%4]);et.position.y=2.15;B.g.add(et);
    B.g.visible=false;
    AUTRES[j.id]={B:B,buf:[],nom:j.nom,x:0,y:-999,z:0,a:0,v:0,vy:0,sol:true,sp:false,
      boite:{x:0,y:-999,z:0,w:0.7,h:HAUT,d:0.7,type:"joueur",solide:true,dx:0,dy_:0,dzv:0}};
  }
  function retirerAutre(id){var o=AUTRES[id];if(!o)return;scene.remove(o.B.g);delete AUTRES[id]}
  // On affiche les autres avec 120 ms de retard, en glissant entre deux positions reçues : c'est ce qui rend le mouvement fluide
  var RETARD=0.12;
  function majAutres(){
    var t=Date.now()/1000+NET.decalage/1000-RETARD,liste=[];
    for(var id in AUTRES){var o=AUTRES[id],b=o.buf;
      if(!b.length)continue;
      while(b.length>2&&b[1].t<=t)b.shift();
      var A=b[0],Bn=b[1]||b[0],k=Bn.t>A.t?Math.max(0,Math.min(1.25,(t-A.t)/(Bn.t-A.t))):1;
      var nx=A.x+(Bn.x-A.x)*k,ny=A.y+(Bn.y-A.y)*k,nz=A.z+(Bn.z-A.z)*k;
      var bo=o.boite;bo.dx=nx-0.35-bo.x;bo.dy_=ny-bo.y;bo.dzv=nz-0.35-bo.z;
      if(o.y<-900){bo.dx=bo.dy_=bo.dzv=0}
      bo.x=nx-0.35;bo.y=ny;bo.z=nz-0.35;
      var da=((Bn.a-A.a+Math.PI*3)%(Math.PI*2))-Math.PI;
      o.x=nx;o.y=ny;o.z=nz;o.a=A.a+da*Math.min(1,k);o.v=Bn.v;o.vy=Bn.vy;o.sol=Bn.sol;o.sp=Bn.sp;
      liste.push(bo);
    }
    SOLIDES=liste.length?BLOCS.concat(liste):BLOCS;
  }
  function afficherAutres(dt){
    for(var id in AUTRES){var o=AUTRES[id];if(o.y<-900)continue;
      o.B.g.visible=true;o.B.g.position.set(o.x,o.y,o.z);o.B.g.rotation.y=o.a;
      animerBonhomme(o.B,o.v,o.sol,o.vy,o.sp,dt);
    }
  }
  function envoyerEtat(){
    if(!NET.socket||!NET.code)return;
    var t=performance.now();if(t-NET.dernierEnvoi<50)return;NET.dernierEnvoi=t; // 20 fois par seconde
    NET.socket.volatile.emit("pf:etat",[+P.p.x.toFixed(3),+P.p.y.toFixed(3),+P.p.z.toFixed(3),+P.angle.toFixed(3),+Math.hypot(P.v.x,P.v.z).toFixed(2),+P.v.y.toFixed(2),P.sol?1:0,P.sprint?1:0]);
  }
  function majListe(){
    var el=document.getElementById("joueurs");if(!el)return;
    if(!NET.code){el.innerHTML="";return}
    el.innerHTML='<div class="code">Partie <b>'+NET.code+'</b>'+(NET.ping!=null?' · ping '+NET.ping+' ms':'')+'</div>'+NET.joueurs.map(function(j){
      return '<div><i style="background:#'+new THREE.Color(COULEURS[j.slot%4]).getHexString()+'"></i>'+j.nom.replace(/[<>&]/g,"")+(j.id===NET.moi?" (toi)":"")+'</div>'}).join("");
  }
  function connecter(){
    if(typeof io!=="function")return null;
    var so=io({transports:["websocket"]});NET.socket=so;
    so.on("pf:joueurs",function(liste){
      NET.joueurs=liste;
      var ids={};liste.forEach(function(j){ids[j.id]=1;if(j.id===NET.moi)MOI.mat.color.copy(couleur(COULEURS[j.slot%4]));else ajouterAutre(j)});
      for(var id in AUTRES)if(!ids[id])retirerAutre(id);
      majListe();
    });
    so.on("pf:etat",function(m){
      var o=AUTRES[m.id];if(!o)return;var e=m.e;
      o.buf.push({t:m.t/1000,x:e[0],y:e[1],z:e[2],a:e[3],v:e[4],vy:e[5],sol:!!e[6],sp:!!e[7]});
      if(o.buf.length>30)o.buf.shift();
      if(o.y<-900){o.y=e[1]}
    });
    so.on("connect",function(){
      if(NET.code)so.emit("pf:rejoindre",{code:NET.code,nom:NET.nom},function(r){if(!r||r.err){NET.code=null;majListe();annonce(r&&r.err||"Partie perdue")}else NET.moi=r.id});
    });
    // mesure du ping et de l'écart d'horloge avec le serveur
    setInterval(function(){
      if(!so.connected)return;var t0=Date.now();
      so.emit("pf:ping",function(ts){var t1=Date.now(),rtt=t1-t0;NET.ping=rtt;NET.decalage=ts+rtt/2-t1;majListe()});
    },2000);
    return so;
  }
  function entrerPartie(code,nom,creer){
    var so=NET.socket||connecter();if(!so){document.getElementById("s-err").textContent="Le mode en ligne ne marche que sur le site.";return}
    var msg=creer?"pf:creer":"pf:rejoindre";
    so.timeout(8000).emit(msg,{code:code,nom:nom},function(x,r){
      if(x||!r)return document.getElementById("s-err").textContent="Le serveur ne répond pas. Réessaie dans un instant.";
      if(r.err)return document.getElementById("s-err").textContent=r.err;
      NET.code=r.code;NET.moi=r.id;NET.nom=nom;
      try{localStorage.setItem("pf-nom",nom)}catch(e){}
      document.getElementById("salon").hidden=true;majListe();annonce("Partie "+r.code);
    });
  }
  (function(){
    var nom="";try{nom=localStorage.getItem("pf-nom")||""}catch(e){}
    document.getElementById("s-nom").value=nom;
    document.getElementById("s-creer").onclick=function(){var n=document.getElementById("s-nom").value.trim().slice(0,14);if(n.length<2)return document.getElementById("s-err").textContent="Indique ton prénom.";entrerPartie(null,n,true)};
    document.getElementById("s-rejoindre").onclick=function(){var n=document.getElementById("s-nom").value.trim().slice(0,14),c=document.getElementById("s-code").value.toUpperCase().replace(/[^A-Z0-9]/g,"");
      if(n.length<2)return document.getElementById("s-err").textContent="Indique ton prénom.";if(c.length!==4)return document.getElementById("s-err").textContent="Le code fait 4 caractères.";entrerPartie(c,n,false)};
    document.getElementById("s-solo").onclick=function(){document.getElementById("salon").hidden=true};
  })();
  window.__bac={P:P,R:R,G:G,B:BLOCS,NET:NET,AUTRES:AUTRES,setYaw:function(v){yaw=v},tp:function(x,y,z){P.p.set(x,y,z);P.v.set(0,0,0)}};
  requestAnimationFrame(boucle);
})();
