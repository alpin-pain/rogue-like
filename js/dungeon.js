'use strict';
/* =========================================================================
   GÉNÉRATION D'ÉTAGE (50x50, aléatoire, connexe)
   ========================================================================= */
function genFloor(){
  const grid = Array.from({length:SIZE},()=>Array(SIZE).fill(1)); // 1=mur
  let x=25,y=25, carved=0, steps=0;
  /* PINCEAU 2×2 : chaque étape creuse un bloc de 2 tuiles de large — les héros
     (sprites 1×2) et les monstres volumineux circulent partout, AUCUN passage
     n'est plus étroit que 2×2 tuiles. La marche en 4 directions garantit la
     connexité (les blocs se chevauchent le long du trajet). */
  const carve2=(bx,by)=>{
    let n=0;
    for(const [cx,cy] of [[bx,by],[bx+1,by],[bx,by+1],[bx+1,by+1]]){
      if(cx>=1&&cy>=1&&cx<=SIZE-2&&cy<=SIZE-2&&grid[cy][cx]===1){ grid[cy][cx]=0; n++; }
    }
    return n;
  };
  carved+=carve2(25,25);
  while(carved<1200 && steps<80000){
    steps++;
    // uniquement 4 directions : garantit la connexité de toutes les cases creusées
    const d=choice([[1,0],[-1,0],[0,1],[0,-1]]);
    x=clamp(x+d[0],1,SIZE-3); y=clamp(y+d[1],1,SIZE-3);   // le bloc 2×2 reste dans [1,SIZE-2]
    carved+=carve2(x,y);
  }
  /* SALLES OUVERTES : des rectangles sont creusés autour de cases praticables
     (moins de murs, presque plus de renfoncements clos) — la connexité est
     préservée car on ne fait qu'ouvrir des murs */
  const floors=[];
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++) if(grid[yy][xx]===0) floors.push({x:xx,y:yy});
  for(let r=0;r<30 && floors.length;r++){
    const c=floors[rnd(floors.length)];
    const w=ri(4,8), h=ri(3,7);
    const xA=clamp(c.x-((w/2)|0),1,SIZE-2), xB=clamp(c.x+((w/2)|0),1,SIZE-2);
    const yA=clamp(c.y-((h/2)|0),1,SIZE-2), yB=clamp(c.y+((h/2)|0),1,SIZE-2);
    for(let yy=yA;yy<=yB;yy++)for(let xx=xA;xx<=xB;xx++) grid[yy][xx]=0;
  }
  /* ÉROSION : les murs cernés de sol sur 3-4 côtés disparaissent, ceux cernés
     sur 2 côtés s'effritent souvent → parois minces, vastes cavernes */
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
    if(grid[yy][xx]!==1) continue;
    const n=(grid[yy][xx+1]===0?1:0)+(grid[yy][xx-1]===0?1:0)
           +(grid[yy+1][xx]===0?1:0)+(grid[yy-1][xx]===0?1:0);
    if(n>=3 || (n===2 && Math.random()<0.45)) grid[yy][xx]=0;
  }
  /* GARANTIE 2×2 : l'érosion peut laisser des lamelles d'1 tuile — toute case
     praticable doit faire partie d'un carré 2×2 ouvert (sprites héros 1×2 et
     gros monstres). Si ce n'est pas le cas, on élargit le carré qui la contient
     (on ne fait qu'ouvrir des murs : la connexité est préservée). */
  for(let yy=1;yy<SIZE-2;yy++)for(let xx=1;xx<SIZE-2;xx++){
    if(grid[yy][xx]!==0) continue;
    const ok2=(grid[yy][xx+1]===0&&grid[yy+1][xx]===0&&grid[yy+1][xx+1]===0)
            ||(grid[yy][xx-1]===0&&grid[yy+1][xx]===0&&grid[yy+1][xx-1]===0)
            ||(grid[yy-1][xx]===0&&grid[yy][xx+1]===0&&grid[yy-1][xx+1]===0)
            ||(grid[yy-1][xx]===0&&grid[yy][xx-1]===0&&grid[yy-1][xx-1]===0);
    if(!ok2){
      const bx=xx<SIZE-2? xx : xx-1, by=yy<SIZE-2? yy : yy-1;   // le carré reste dans [1,SIZE-2]
      grid[by][bx]=0; grid[by][bx+1]=0; grid[by+1][bx]=0; grid[by+1][bx+1]=0;
    }
  }
  /* 🌊 LACS (Lot 27/30) : 2 à 4 étangs d'eau COMPACTS (tuiles = 2) POSÉS sur
     du sol déjà creusé — disques à cœur plein et berge arrondie, centrés sur
     une poche bien ouverte (3×3 de sol), jamais éparpillés en flaques. Ils ne
     font que recouvrir, la connexité du réseau de couloirs est préservée.
     Ils sont placés AVANT le calcul des distances : le portail et les monstres
     sont donc forcément sur la terre ferme, du même côté que le départ.
     Héros, sbires et monstres terrestres ne peuvent pas nager — seuls l'HYDRE,
     la SIRÈNE DES ABYSSES et le DRAGON traversent l'eau (voir monCanEnter).
     La ligne de vue traverse l'eau (los ne bloque que les murs) : on peut
     tirer par-dessus. */
  const openTiles=[];
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++) if(grid[yy][xx]===0) openTiles.push({x:xx,y:yy});
  const farFromStart=c=>Math.max(Math.abs(c.x-25),Math.abs(c.y-25))>=8;   // jamais sur le départ
  const floor9=c=>{   // poche bien ouverte : le 3×3 autour de la graine est (presque) tout sol
    let n=0;
    for(let yy=c.y-1;yy<=c.y+1;yy++)for(let xx=c.x-1;xx<=c.x+1;xx++) if(grid[yy][xx]===0) n++;
    return n;
  };
  let farSeeds=openTiles.filter(c=>farFromStart(c)&&floor9(c)===9);
  if(!farSeeds.length) farSeeds=openTiles.filter(c=>farFromStart(c)&&floor9(c)>=7);   // repli rare
  const lakeCount=Math.min(2+ri(0,2), farSeeds.length);
  for(let k=0;k<lakeCount;k++){
    const seed=farSeeds[rnd(farSeeds.length)];
    /* 🌊 étang COMPACT (Lot 30) : disque à cœur plein (rayon R−0,5), puis
       berge arrondie qui ne pousse qu'ADJACENTE à l'eau déjà posée — chaque
       lac est donc d'un seul tenant par construction, et fini la croissance
       par frontière aléatoire qui éparpillait des flaques partout */
    const R=2+ri(0,1);              // rayon 2-3 : ~10-30 tuiles d'un seul tenant
    const inDisc=(xx,yy)=>{ const dd=Math.hypot(xx-seed.x,yy-seed.y); return dd<=R+0.25; };
    for(let yy=Math.max(1,seed.y-R);yy<=Math.min(SIZE-2,seed.y+R);yy++)   // 1) cœur plein
      for(let xx=Math.max(1,seed.x-R);xx<=Math.min(SIZE-2,seed.x+R);xx++)
        if(grid[yy][xx]===0 && Math.hypot(xx-seed.x,yy-seed.y)<=R-0.5) grid[yy][xx]=2;
    for(let yy=Math.max(1,seed.y-R);yy<=Math.min(SIZE-2,seed.y+R);yy++)   // 2) berge : que contre l'eau
      for(let xx=Math.max(1,seed.x-R);xx<=Math.min(SIZE-2,seed.x+R);xx++){
        if(grid[yy][xx]!==0 || !inDisc(xx,yy)) continue;
        const nearWater=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>grid[yy+dy][xx+dx]===2);
        if(nearWater && Math.random()<0.6) grid[yy][xx]=2;
      }
  }
  /* CONNEXITÉ : un lac peut sceller une poche de couloirs. BFS depuis le
     départ : toute case de sol devenue INATTEIGNABLE est REBOUCHÉE en mur
     (Lot 30 : en mur, pas en eau — l'eau reste exactement les étangs
     compacts ci-dessus, sans flaques parasites) — au final, 100 % du sol
     est connexe au départ. */
  {
    const dk=Array.from({length:SIZE},()=>Array(SIZE).fill(-1));
    dk[25][25]=0; const qq=[{x:25,y:25}];
    while(qq.length){
      const c=qq.shift();
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=c.x+dx, ny=c.y+dy;
        if(nx>=0&&ny>=0&&nx<SIZE&&ny<SIZE&&grid[ny][nx]===0&&dk[ny][nx]<0){
          dk[ny][nx]=dk[c.y][c.x]+1; qq.push({x:nx,y:ny});
        }
      }
    }
    for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
      if(grid[yy][xx]===0 && dk[yy][xx]<0) grid[yy][xx]=1;
    }
  }
  /* GARANTIE 2×2 (2e passe) : un lac peut laisser une lamelle de sol d'1 tuile
     entre deux berges — on rouvre les MURS voisins pour que chaque case
     praticable (bords compris) reste dans un carré 2×2 sans mur (sprites héros
     1×2 : déborder sur l'eau rend bien, déborder dans un mur non — Lot 30 :
     l'eau compte comme ouverte). L'eau n'est JAMAIS recouverte (l'ancienne
     version écrasait des tuiles de lac en sol et fendait les étangs). */
  const open2=v=>v===0||v===2;   // sol ou eau = ouvert pour un sprite
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
    if(grid[yy][xx]!==0) continue;
    const ok2=(open2(grid[yy][xx+1])&&open2(grid[yy+1][xx])&&open2(grid[yy+1][xx+1]))
            ||(open2(grid[yy][xx-1])&&open2(grid[yy+1][xx])&&open2(grid[yy+1][xx-1]))
            ||(open2(grid[yy-1][xx])&&open2(grid[yy][xx+1])&&open2(grid[yy-1][xx+1]))
            ||(open2(grid[yy-1][xx])&&open2(grid[yy][xx-1])&&open2(grid[yy-1][xx-1]));
    if(!ok2){
      const bx=Math.min(xx,SIZE-3), by=Math.min(yy,SIZE-3);
      if(grid[by][bx]===1)     grid[by][bx]=0;
      if(grid[by][bx+1]===1)   grid[by][bx+1]=0;
      if(grid[by+1][bx]===1)   grid[by+1][bx]=0;
      if(grid[by+1][bx+1]===1) grid[by+1][bx+1]=0;
    }
  }
  const start={x:25,y:25};
  // BFS distances depuis le départ (sur la carte finale)
  const dist=Array.from({length:SIZE},()=>Array(SIZE).fill(-1));
  dist[start.y][start.x]=0;
  const q=[start];
  while(q.length){
    const c=q.shift();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=c.x+dx, ny=c.y+dy;
      if(nx>=0&&ny>=0&&nx<SIZE&&ny<SIZE&&grid[ny][nx]===0&&dist[ny][nx]<0){
        dist[ny][nx]=dist[c.y][c.x]+1; q.push({x:nx,y:ny});
      }
    }
  }
  /* PORTAIL ALÉATOIRE : n'importe quelle direction (plus forcément « en bas »),
     tiré parmi les cases praticables à AU MOINS 18 cases du départ ;
     repli sur la case la plus éloignée si aucune ne convient */
  const far=[];
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
    if(grid[yy][xx]===0 && dist[yy][xx]>=18) far.push({x:xx,y:yy});
  }
  let exit;
  if(far.length){ exit=choice(far); }
  else{
    exit={x:start.x,y:start.y}; let best=-1;
    for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
      if(grid[yy][xx]===0 && dist[yy][xx]>best){ best=dist[yy][xx]; exit={x:xx,y:yy}; }
    }
  }
  return {grid, start, exit, dist};
}

function makeMonster(type, x, y, mL, isBoss, bossNum){
  const d=MONSTERS[type];
  const hpF = 1+0.4*(mL-1), atkF = 1+0.15*(mL-1);
  /* les 3 premiers Fragments (boss n°1-3) sont adoucis : ×1,5 PV au lieu de ×2 —
     le joueur est encore solo/petite équipe à ce stade, il doit pouvoir les vaincre
     pour recruter ses premiers compagnons */
  const bossMult = isBoss ? (type==='chaosgod' ? 1.5 : (type==='fragment' && bossNum<=3 ? 1.5 : 2)) : 1;
  const hp = Math.round(d.hp*1.3*hpF*bossMult);
  let name = d.name;
  if (isBoss && type==='fragment') name = 'Fragment du Dieu du Chaos n°'+bossNum;
  return {
    type, def:d, name, emoji:d.emoji, x, y, mL, isBoss:!!isBoss,
    hp, maxhp:hp, atk:Math.round(d.atk*1.3*(type==='chaosgod' ? 1+0.06*(mL-1) : atkF)),
    range: (type==='chaosgod' || type==='liche')? 5 : 3,   // ☠️ la Liche frappe de plus loin (5 cases)
    statuses:{burn:0,slow:0,root:0,stun:0,shield:0},
    revived:false, cd:0, summons:0, active:false,
  };
}

/* ---------- Densité des bandes : PROPORTIONNELLE au type de monstre ET à l'étage ----------
   Un monstre "lourd" (roi démon) arrive en petit nombre, un goblin en bande nombreuse.
   Le budget de base suit l'étage (rampe ci-dessous), puis est divisé par le poids. */
const MONSTER_WEIGHT={
  goblin:1, orc:1.3, squelette:1.3,
  chevalier:1.8, liche:1.8, demon:1.8,
  dragon:2.2, granddemon:3, roidemon:3.5,
  fragment:1, chaosgod:1,
  gelee:0.8, diablotin:1, harpie:1.2, golem:2, sirene:1.8, spectre:1.6,
  seraphin:2.2, hydre:3.5,
};

/* 📏 ESPACEMENT : au plus 3 monstres par zone de 10 cases (chebyshev). Le contrôle
   garantit l'INVARIANT complet — ni le candidat (qui aurait ≥3 voisins), ni un
   monstre proche déjà en zone de 3 ne peut recevoir un voisin de plus : aucune
   zone ne dépasse jamais 3, y compris via les placements suivants ou les boss. */
function spacingOk(x,y){
  const near=G.monsters.filter(m=>Math.max(Math.abs(m.x-x),Math.abs(m.y-y))<=10);
  if(near.length>=3) return false;
  return !near.some(m =>
    G.monsters.filter(o=>o!==m && Math.max(Math.abs(o.x-m.x),Math.abs(o.y-m.y))<=10).length>=2);
}

/* place une bande de `count` monstres d'un type sur les cases praticables à ≥ `minDist`
   (BFS) du départ, en respectant l'espacement (≤3 par zone de 10 cases) ; renvoie le
   nombre réellement placé (peut être moindre si les tentatives s'épuisent) */
function placeBand(gen, type, count, minDist){
  const f=G.floor, p=G.player;
  const spots=[];
  for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
    if(G.map[yy][xx]===0 && gen.dist[yy][xx]>=minDist && !(xx===G.exit.x&&yy===G.exit.y)) spots.push({x:xx,y:yy});
  }
  let placed=0, attempts=0;
  while(placed<count && spots.length && attempts<count*40){
    attempts++;
    const s=spots.splice(rnd(spots.length),1)[0];
    if(!spacingOk(s.x,s.y)) continue;
    const mL=clamp(Math.round(p.level*0.55 + f*0.45)+ri(-1,1), 1, 999);
    G.monsters.push(makeMonster(type,s.x,s.y,mL,false));
    placed++;
  }
  return placed;
}

function spawnFloor(){
  const f=G.floor, p=G.player;
  const gen=genFloor();
  G.map=gen.grid; G.exit=gen.exit; G.explored=Array.from({length:SIZE},()=>Array(SIZE).fill(false));
  p.x=gen.start.x; p.y=gen.start.y; p.face=[1,0];
  G.monsters=[];
  G.minions=[];          // les sbires du Nécromancien ne suivent pas au changement d'étage
  G.exitLocked=false;
  G.pendingMove=null; updatePendingBadge();   // ⏩ l'avance différée ne survit pas au changement d'étage
  G.lastCast=null;                            // 🥾 le surcoût de déplacement combiné non plus
  G.potUsed=0;                                // 🧪 3 potions max par étage : compteur remis à zéro

  // Boss : Fragment du Dieu du Chaos tous les 10 étages (10 → 140)
  // Les 3 premiers (n°1-3) sont adoucis : ×1,5 PV et niveau FIXE 1+bossNum
  // (le joueur est encore solo : n°1=niv 2, n°2=niv 3, n°3=niv 4) ;
  // à partir du n°4 (étage 40), l'équipe est formée : mL = niveau actif + 2, ×2 PV.
  // ⚠ placé AVANT les bandes : sur carte vide il trouve toujours une case lointaine
  // légale, puis les bandes spawn autour de lui EN RESPECTANT l'espacement (≤3/zone).
  if(f>0 && f<150 && f%10===0){
    const bossNum=f/10;
    const walk=[];
    for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
      if(G.map[yy][xx]===0 && gen.dist[yy][xx]>=25 && !(xx===G.exit.x&&yy===G.exit.y)) walk.push({x:xx,y:yy});
    }
    const loose=walk.filter(s=>spacingOk(s.x,s.y));
    const s=(loose.length? choice(loose) : (walk.length? choice(walk) : {x:G.exit.x,y:G.exit.y-1}));
    const mL=bossNum<=3 ? 1+bossNum : p.level+2;
    G.monsters.push(makeMonster('fragment',s.x,s.y,mL,true,bossNum));
    log(`🔮 Le Fragment n°${bossNum} rôde dans cet étage ! Vainquez-le, ainsi que toute la horde, pour ouvrir le portail.`);
  }
  // Étage 150 : le Dieu du Chaos
  if(f===150){
    const mL=p.level+5;
    G.monsters.push(makeMonster('chaosgod',25,25,mL,true));
    log('🌌 LE DIEU DU CHAOS se dresse devant vous. Portée : 5 cases !');
  }

  /* Bande de monstres d'un SEUL type (1 monstre max par case) — budget selon l'étage,
     DIVISÉ par le poids du monstre (nombre proportionnel au type et au niveau) ;
     placement à AU MOINS 15 cases (BFS) du joueur : jamais de spawn à proximité */
  const pool=floorPool(f);
  if(pool.length){
    const type=choice(pool);
    let budget=ri(10,16);
    if(f<10)       budget=ri(3,6);    // début de partie adouci : petites bandes
    else if(f<18)  budget=ri(4,7);    // étages orcs : transition douce
    else if(f<30)  budget=ri(5,9);
    else if(f<60)  budget=ri(8,12);
    if(f>=144) budget=ri(6,10);       // uniquement rois démons : gauntlet final
    else if(f>=120) budget=ri(8,12);  // grands démons
    const count=Math.max(1, Math.round(budget/(MONSTER_WEIGHT[type]||1)));
    const cnt=placeBand(gen, type, count, 15);
    let msg=`⚔ ${cnt} ${MONSTERS[type].name}${cnt>1?'s':''} bloquent le portail — tuez-les tous pour descendre !`;
    /* 👶 2e bande de PETITS ennemis (goblins/orcs) en sus de la bande principale :
       uniquement sous l'étage 50 — goblins et orcs ne hantent pas les profondeurs */
    if(f<50){
      const smallType=choice(['goblin','orc']);
      const n2=placeBand(gen, smallType, f<10? ri(1,2) : ri(2,5), 15);
      if(n2>0) msg+=` 👶 (+${n2} ${MONSTERS[smallType].name}${n2>1?'s':''} errant${n2>1?'s':''})`;
    }
    log(msg);
  }
  // le portail est scellé tant qu'un monstre vit
  G.exitLocked = G.monsters.length>0;
  if(f===0) G.exitLocked=false;
  if(f===0) log('🕊 Étage 0 — sanctuaire paisible. Trouvez le portail violet pour commencer la descente.');
  computeVisible();
}

/* =========================================================================
   VISIBILITÉ (brouillard de guerre)
   ========================================================================= */
const VISR=9;
function computeVisible(){
  G.vis=Array.from({length:SIZE},()=>Array(SIZE).fill(false));
  const p=G.player;
  const VR=visRadius(p);                    // 🎯 Sniper : vision accrue (12)
  for(let dy=-VR;dy<=VR;dy++)for(let dx=-VR;dx<=VR;dx++){
    const x=p.x+dx, y=p.y+dy;
    if(x<0||y<0||x>=SIZE||y>=SIZE) continue;
    if(dx*dx+dy*dy<=VR*VR && los(p.x,p.y,x,y)){ G.vis[y][x]=true; G.explored[y][x]=true; }
  }
}
