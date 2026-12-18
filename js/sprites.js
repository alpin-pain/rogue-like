'use strict';
/* =========================================================================
   SPRITES 🖼 : images des héros et des monstres (dossier images/)
   - le FOND de chaque modèle est RETIRÉ au chargement (remplissage depuis les
     bords : couleur de fond = moyenne des 4 coins, tolérance ~55) puis le
     sprite est recadré sur son contenu (marges transparentes supprimées)
   - évolutions ÉLÉMENTAIRES (feu, eau, air…) : pas d'image dédiée → la couleur
     de l'élément est appliquée en TEINTE sur le sprite de la classe de base
   - le Dieu du Chaos est DESSINÉ PROCÉDURALEMENT (makeChaosGodSprite)
   - tant qu'une image n'est pas prête (ou en headless), l'emoji sert de repli
   ========================================================================= */
const HERO_SPRITES={                       // classes de base → fichier
  mage:  'mage_sprite.png',
  tank:  'tank_sprite.jpg',
  epeiste:'epeiste_sprite.webp',
  archer:'archer_sprite.jpg',
};
const EVO_SPRITES={                        // évolutions avec un sprite DÉDIÉ
  necro:'necromencien_sprite.png', soigneur:'soigneur_sprite.webp',
  mousq:'mousquetaire_sprite.jpg', sniper:'sniper_sprite.png', cowboy:'cowboy_sprite.png',
};
const EVO_ELEMENT={                        // autres évolutions → teinte élémentaire sur la classe de base
  buffer:'esprit', lourd:'terre',
  mfeu:'feu', mvent:'air', mterre:'terre', mlum:'lumiere', mtenebres:'noire', mesprit:'esprit',
  tfeu:'feu', teau:'eau', tvent:'air', tlum:'lumiere', ttenebres:'noire', tesprit:'esprit',
  efeu:'feu', eeau:'eau', event:'air', elum:'lumiere', etenebres:'noire', eesprit:'esprit',
  avent:'air', afeu:'feu', aeau:'eau', aterre:'terre', alum:'lumiere', atenebres:'noire', aesprit:'esprit',
};
const MONSTER_SPRITES={
  goblin:'goblin_sprite.png', orc:'orc_sprite.webp', squelette:'squelette_sprite.webp',
  dragon:'dragon_sprite.avif', liche:'liche_sprite.jpg', chevalier:'chevalier_squelette_sprite.png',
  demon:'demon_sprite.png', granddemon:'grand_demon_sprite.png', roidemon:'roi_demon_sprite.jpg',
  fragment:'fragment_sprite.webp',
  /* Lot 22/25 : les 8 nouveaux monstres ont leur sprite dans images/ */
  gelee:'gelee_des_marais_sprite.webp', diablotin:'diablotin_incendiaire_sprite.webp',
  harpie:'harpie_sprite.jpg', golem:'golem_de_pierre_sprite.avif', sirene:'sirene_des_abysses_sprite.avif',
  spectre:'spectre_sprite.jpg', seraphin:'seraphin_dechu_sprite.jpg', hydre:'hydre_sprite.png',
  /* chaosgod : dessiné procéduralement (makeChaosGodSprite) */
};
const WALL_SPRITE='mur_sprite.webp';      // texture de mur : dessinée BRUTE (pas de détourage)
const WALL_ZOOM=2;                        // agrandissement : l'image couvre un bloc de 2×2 tuiles
/* hauteur visuelle des monstres, en TUILES (proportionnée au sprite) */
const MONSTER_SCALE={
  goblin:0.9, orc:1.35, squelette:1.05, chevalier:1.45, dragon:1.8, liche:1.25,
  demon:1.35, granddemon:1.9, roidemon:2.2, fragment:1.5, chaosgod:3.2,
  /* Lot 22/25 : sprites branchés sur images/ (repli emoji si le fichier manque) */
  gelee:0.8, diablotin:0.8, harpie:1.1, golem:1.6, sirene:1.3, spectre:1.2,
  seraphin:1.6, hydre:2.2,
};

const SPRITES={};                          // clé → canvas prêt à dessiner (fond retiré)
function removeBackground(c2d, tol=55){
  const w=c2d.canvas.width, h=c2d.canvas.height;
  if(!isFinite(w) || !isFinite(h) || w<2 || h<2) return;      // garde headless
  const img=c2d.getImageData(0,0,w,h), d=img.data;
  const idx=(x,y)=>(y*w+x)*4;
  let br=0,bg=0,bb=0;                                          // fond = moyenne des 4 coins
  [[0,0],[w-1,0],[0,h-1],[w-1,h-1]].forEach(([x,y])=>{ const i=idx(x,y); br+=d[i]; bg+=d[i+1]; bb+=d[i+2]; });
  br/=4; bg/=4; bb/=4;
  const near=i=> Math.abs(d[i]-br)+Math.abs(d[i+1]-bg)+Math.abs(d[i+2]-bb) <= tol*3;
  const seen=new Uint8Array(w*h), stack=[];
  for(let x=0;x<w;x++){ stack.push([x,0],[x,h-1]); }           // amorçage sur toute la bordure
  for(let y=0;y<h;y++){ stack.push([0,y],[w-1,y]); }
  while(stack.length){
    const [x,y]=stack.pop();
    if(x<0||y<0||x>=w||y>=h) continue;
    const p=y*w+x; if(seen[p]) continue;
    const i=p*4; if(!near(i)) continue;
    seen[p]=1; d[i+3]=0;                                       // transparent
    stack.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
  }
  c2d.putImageData(img,0,0);
}
/* recadrage sur le contenu (supprime les marges transparentes) */
function cropToContent(c){
  const w=c.width, h=c.height;
  if(!isFinite(w) || !isFinite(h) || w<2 || h<2) return c;
  const d=c.getContext('2d').getImageData(0,0,w,h).data;
  let x0=w, y0=h, x1=-1, y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(d[(y*w+x)*4+3]>8){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  }
  if(x1<0) return c;                                           // entièrement transparent
  const cw=x1-x0+1, ch=y1-y0+1;
  if(cw===w && ch===h) return c;
  const out=document.createElement('canvas'); out.width=cw; out.height=ch;
  out.getContext('2d').drawImage(c, -x0, -y0);
  return out;
}
/* teinte élémentaire : colore le sprite en ne touchant que ses pixels opaques */
function tintCanvas(src, color, alpha=0.45){
  const c=document.createElement('canvas'); c.width=src.width||1; c.height=src.height||1;
  const x=c.getContext('2d');
  x.drawImage(src,0,0);
  x.globalCompositeOperation='source-atop';
  x.globalAlpha=alpha; x.fillStyle=color; x.fillRect(0,0,c.width,c.height);
  return c;
}
function loadSprite(key, file, tint, raw){
  if(typeof Image==='undefined') return;                       // headless : repli emoji
  const img=new Image();
  img.onload=()=>{
    try{
      const c=document.createElement('canvas');
      c.width=img.naturalWidth||img.width; c.height=img.naturalHeight||img.height;
      const c2d=c.getContext('2d');
      c2d.drawImage(img,0,0);
      if(raw){ SPRITES[key]=c; return; }                       // texture brute (murs) : pas de détourage
      removeBackground(c2d);
      SPRITES[key]= tint? tintCanvas(cropToContent(c), tint) : cropToContent(c);
    }catch(e){ /* image illisible → repli emoji */ }
  };
  img.onerror=()=>{ /* fichier manquant → repli emoji */ };
  img.src=SPRITE_DATA[file] || (IMG_DIR+encodeURI(file));      // data URI embarquée, sinon dossier
}
/* sprite d'un héros : évolution dédiée > évolution teintée > classe de base */
function heroSprite(p){
  return p? SPRITES['hero:'+(p.evo||p.cls)] : null;
}

/* ---------- 🌌 LE DIEU DU CHAOS : sprite dessiné procéduralement ----------
   Nébulosité constellée, yeux magenta incandescents, couronne de cristaux
   flottants, six bras d'ombre — aucun fichier image requis. */
function makeChaosGodSprite(){
  const W=300, H=470, c=document.createElement('canvas'); c.width=W; c.height=H;
  const x=c.getContext('2d');
  /* aura cosmique */
  let g=x.createRadialGradient(W/2,H*0.40,20,W/2,H*0.40,W*0.58);
  g.addColorStop(0,'rgba(186,104,200,.55)'); g.addColorStop(1,'rgba(186,104,200,0)');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  /* six bras d'ombre (3 par côté) */
  x.strokeStyle='rgba(46,22,74,.95)'; x.lineCap='round';
  [[-1,-30,-70,-60,-105],[-1,10,-80,0,-120],[-1,45,-70,55,-100],
   [1,30,70,60,105],[1,-10,80,0,120],[1,-45,70,-55,100]].forEach(([s,ay,cx1,cy1,ex])=>{
    x.lineWidth=11;
    x.beginPath();
    x.moveTo(W/2+s*46, H*0.40+ay);
    x.quadraticCurveTo(W/2+s*(46+Math.abs(cx1)*0.6), H*0.40+cy1*0.6, W/2+ex, H*0.40+(cy1+ay)*0.5);
    x.stroke();
    x.fillStyle='#ba68c8';                                    // griffes
    for(let k=-1;k<=1;k++){
      x.beginPath();
      x.moveTo(W/2+ex, H*0.40+(cy1+ay)*0.5+k*9);
      x.lineTo(W/2+ex+s*14, H*0.40+(cy1+ay)*0.5+k*9-4);
      x.lineTo(W/2+ex+s*6, H*0.40+(cy1+ay)*0.5+k*9+6);
      x.closePath(); x.fill();
    }
  });
  /* robe-capuche nébuleuse */
  x.beginPath();
  x.moveTo(W/2,52);
  x.bezierCurveTo(W/2+56,74, W/2+70,160, W/2+96,H-14);
  x.lineTo(W/2-96,H-14);
  x.bezierCurveTo(W/2-70,160, W/2-56,74, W/2,52);
  g=x.createLinearGradient(0,40,0,H);
  g.addColorStop(0,'#5a2c86'); g.addColorStop(0.45,'#331a55'); g.addColorStop(1,'#140a24');
  x.fillStyle=g; x.fill();
  x.save(); x.clip();                                          // constellations dans le tissu
  for(let i=0;i<110;i++){
    const sx=Math.random()*W, sy=40+Math.random()*(H-60), r=Math.random()*1.9+0.4;
    x.fillStyle= Math.random()<0.28? 'rgba(255,213,79,.95)' : 'rgba(235,225,255,.85)';
    x.beginPath(); x.arc(sx,sy,r,0,Math.PI*2); x.fill();
  }
  x.restore();
  /* capuche : orbite du visage */
  x.beginPath(); x.ellipse(W/2,86,34,40,0,0,Math.PI*2);
  x.fillStyle='#0d0618'; x.fill();
  /* yeux incandescents */
  x.save(); x.shadowColor='#ff4fd8'; x.shadowBlur=16; x.fillStyle='#ff4fd8';
  x.beginPath(); x.ellipse(W/2-13,84,6,3.5,-0.3,0,Math.PI*2); x.fill();
  x.beginPath(); x.ellipse(W/2+13,84,6,3.5,0.3,0,Math.PI*2); x.fill();
  x.restore();
  /* couronne de cristaux flottants */
  for(let k=-2;k<=2;k++){
    const cx=W/2+k*26, cy=40-Math.abs(k)*10+Math.sin(k*1.7)*6, s=14-Math.abs(k)*3;
    x.save(); x.translate(cx,cy); x.rotate(k*0.35);
    x.shadowColor='#ba68c8'; x.shadowBlur=12;
    x.fillStyle= k%2? '#ce93d8' : '#9c4fbb';
    x.beginPath(); x.moveTo(0,-s); x.lineTo(s*0.55,s*0.5); x.lineTo(-s*0.55,s*0.5); x.closePath(); x.fill();
    x.restore();
  }
  return c;
}

/* chargement initial de tous les sprites */
(()=>{
  for(const cls in HERO_SPRITES) loadSprite('hero:'+cls, HERO_SPRITES[cls]);
  for(const evo in EVO_SPRITES)  loadSprite('hero:'+evo, EVO_SPRITES[evo]);
  for(const cls in EVOLUTIONS) for(const evo of EVOLUTIONS[cls]){
    if(EVO_SPRITES[evo.id] || !EVO_ELEMENT[evo.id]) continue;
    loadSprite('hero:'+evo.id, HERO_SPRITES[cls], TYPE_INFO[EVO_ELEMENT[evo.id]].color);
  }
  for(const mt in MONSTER_SPRITES) loadSprite('mon:'+mt, MONSTER_SPRITES[mt]);
  loadSprite('tile:wall', WALL_SPRITE, null, true);           // texture de mur (brute)
  try{ SPRITES['mon:chaosgod']=makeChaosGodSprite(); }catch(e){ /* repli emoji */ }
})();
