'use strict';
/* =========================================================================
   COMBAT
   ========================================================================= */
function floatText(x,y,text,color){
  G.floats.push({x,y,text,color,life:1});
}
/* ---------- Contour d'écran (feedback couleur) ----------
   v-red = dégât subi • v-blue = buff gagné • v-green = soin reçu • v-yellow = résurrection */
function screenFlash(kind){
  const v=$('vignette'); if(!v) return;
  v.className=''; void v.offsetWidth;   // relance l'animation CSS
  v.className='v-'+kind;
}
/* ---------- Animations d'attaque (canvas, rendues dans draw) ----------
   bolt  : projectile qui file de la source vers la cible (traînée + orbe lumineux)
   slash : arc de frappe au corps à corps sur la cible (orienté vers elle)
   ring  : onde de choc qui s'étend (zones de sorts, buffs, soins, résurrections)
   t progresse de 0 → 1 ; l'animation est retirée à t ≥ 1 */
const ANIM_SPEED={ bolt:0.09, slash:0.16, ring:0.055 };
function addAnim(a){
  if(!G.anims) G.anims=[];
  G.anims.push(Object.assign({t:0, color:'#fff', x0:0, y0:0}, a, {speed:ANIM_SPEED[a.kind]||0.08}));
  if(G.anims.length>80) G.anims.splice(0, G.anims.length-80);   // garde-fou (headless : draw ne vide pas)
}
/* ---------- Butin ---------- */
function dropIngredient(m){
  const total=Object.values(ING_WEIGHTS).reduce((a,b)=>a+b,0);
  let r=Math.random()*total, id='herbe';
  for(const k in ING_WEIGHTS){ r-=ING_WEIGHTS[k]; if(r<=0){ id=k; break; } }
  G.bag.ing[id]=(G.bag.ing[id]||0)+1;
  log(`🎁 Butin : ${INGREDIENTS[id].emoji} ${INGREDIENTS[id].name} (x${G.bag.ing[id]} au total).`, '#9ccc65');
  floatText(m.x,m.y,'🎁','#9ccc65');
}
function dropArtifact(m){
  const a=choice(ARTIFACTS);
  G.bag.artifacts.push({id:a.id, lvl:1});
  log(`🎁 BUTIN RARE : ${a.emoji} ${a.name} — ${a.desc}. Cumulez deux exemplaires identiques pour les FUSIONNER dans le 🧪 Labo !`,'#ffd54f');
  floatText(m.x,m.y,'⭐','#ffd54f');
}
function damageMonster(m, amount, type, ignoreType, srcName){
  /* 👻 Spectre : esquive 25% des coups normaux (physiques) */
  if(m.type==='spectre' && type==='normal' && rnd(100)<25){
    floatText(m.x,m.y,'ESQUIVE','#80cbc4');
    log(`👻 ${m.name} devient intangible : le coup le traverse !`,'#80cbc4');
    m.active=true;
    return 0;
  }
  /* 🗿 Golem : peau de pierre, -50% aux dégâts normaux */
  if(m.type==='golem' && type==='normal') amount=Math.max(1,Math.round(amount*0.5));
  if(m.statuses.shield>0){
    const absorbed=Math.min(m.statuses.shield,amount);
    m.statuses.shield-=absorbed; amount-=absorbed;
    if(absorbed>0) floatText(m.x,m.y,'🛡 -'+absorbed,'#90caf9');
  }
  if(amount<=0) return 0;
  /* affinité élémentaire du héros (évolution) : cycle Lumière/Esprit> Ténèbres,
     Vent>Terre, Eau>Feu ; maîtrise pour Feu/Terre/Ténèbres — pas pour les sbires */
  const eb=srcName? 1 : elemBonus(G.player, m.def.nat, type);
  let mult = (ignoreType?1:typeMult(type, m.def.nat))*eb;
  const final=Math.max(1, Math.round(amount*mult));
  m.hp-=final;
  m.active=true;
  floatText(m.x,m.y,'-'+final, mult>1?'#ffd54f':(mult<1?'#78909c':'#ff8a80'));
  /* vol de vie : passif épeiste (10%), artefact Coupe-Sang (12%), arme Vampirique (10%)
     ⚠ déclenché UNIQUEMENT à la mise à mort ; annulé si le squelette se relève (réanimation)
     ⚠ si un ennemi est à ≤ 3 cases du héros (danger), le vol de vie est réduit de moitié */
  const ti=TYPE_INFO[type];
  if(eb>1){
    const el=heroElem(G.player);
    log(`✨ Affinité ${ELEM_LABEL[el]} : vos dégâts sont renforcés sur ${m.name} ! (${final} dgts)`, '#ffd54f');
  }
  else if(mult>1) log(`${ti.name} : c'est super efficace sur ${m.name} ! (${final} dgts)`, '#ffd54f');
  else if(mult<1) log(`${ti.name} : peu efficace sur ${m.name}… (${final} dgts)`, '#90a4ae');
  else if(srcName) log(`${srcName} (votre sbire) touche ${m.name} (${final} dgts).`, '#ba68c8');
  else log(`Vous touchez ${m.name} (${final} dgts).`);
  if(m.hp<=0){
    if(m.type==='squelette' && !m.revived){
      m.revived=true; m.hp=Math.round(m.maxhp*0.4);
      log(`💀 ${m.name} se RELÈVE ! (réanimation)`, '#ba68c8');
      floatText(m.x,m.y,'RÉANIMATION!','#ba68c8');
    } else {
      if(!srcName && G.player && G.player.hp>0){
        let steal=0;
        if(G.player.cls==='epeiste') steal+=0.10;
        if(hasArtifact(G.player,'coupe')) steal+=0.12*artifactLvl(G.player,'coupe');
        if(G.player.weapon && G.player.weapon.spec==='vampirique') steal+=specVal(G.player.weapon,10)/100;
        if(steal>0){
          const threatened=G.monsters.some(mm=>mm.hp>0 && cheb(mm,G.player)<=3);
          if(threatened) steal*=0.5;
          healSilent(Math.round(final*steal));
        }
      }
      killMonster(m);
    }
  }
  return final;
}
function killMonster(m){
  const i=G.monsters.indexOf(m);
  if(i>=0) G.monsters.splice(i,1);
  /* le Nécromancier peut animer la dernière dépouille (60% de sa puissance) */
  if(m.type!=='chaosgod'){
    G.lastSlain={type:m.type, name:m.name, emoji:m.emoji, mL:m.mL,
      maxhp:Math.max(6,Math.round(m.maxhp*0.6)), atk:Math.max(2,Math.round(m.atk*0.6))};
  }
  /* XP plus rare (équilibre : montée de niveau ralentie) */
  const xp=Math.max(5, Math.round(m.def.xp*(1+m.mL*0.09)*(m.isBoss?3:1)*(m.split?GELEE_SPLIT_HP:1)));  // petite gelée : XP réduite
  log(`☠ ${m.name} (niv ${m.mL}) vaincu ! +${xp} XP`, '#9ccc65');
  floatText(m.x,m.y,'☠','#9ccc65');
  /* butin : ingrédients (~35%) et artefacts (~6%) ; Fragments = garantie */
  if(m.type!=='chaosgod'){
    if(m.isBoss || Math.random()<0.35) dropIngredient(m);
    if(m.isBoss || Math.random()<0.06) dropArtifact(m);
  }
  if(m.isBoss){
    if(m.type==='fragment'){
      G.fragments++;
      log('🔮 Le Fragment du Chaos est vaincu !','#ce93d8');
      offerCompanion();
      if(G.fragments%2===0){
        G.evoTokens++;
        log('🌟 Deux Fragments vaincus : une ÉVOLUTION est disponible !','#ffd54f');
        queueEvolution();
      }
    }
    if(m.type==='chaosgod'){ winGame(); }
  }
  onMonsterDeath(m);
  gainXp(xp);
  /* étage entièrement nettoyé → le portail s'ouvre */
  if(G.monsters.length===0 && G.floor<150 && G.state!=='win' && G.state!=='dead'){
    G.exitLocked=false;
    log('🔓 ÉTAGE NETTOYÉ ! Le portail est ouvert — rejoignez-le pour descendre.','#ce93d8');
    const p=G.player;
    G.arrow={dx:G.exit.x-p.x, dy:G.exit.y-p.y, dist:cheb(G.exit,p), life:1.4, color:'#ce93d8'};
  }
}
/* effets à la mort (Lot 22) — appelés AVANT le contrôle « étage nettoyé » :
   les petites gelées gardent le portail scellé */
function onMonsterDeath(m){
  if(m.type==='gelee' && !m.split){             // 🫧 division
    const spots=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]
      .map(v=>[m.x+v[0],m.y+v[1]]).filter(v=>isWalkable(v[0],v[1]));
    let n=0;
    for(const s of spots.slice(0,2)){
      const g=makeMonster('gelee',s[0],s[1],m.mL,false);
      g.split=true; g.name='Petite gelée'; g.active=true;
      g.hp=g.maxhp=Math.max(1,Math.round(m.maxhp*GELEE_SPLIT_HP));
      G.monsters.push(g); n++;
    }
    if(n){ log(`🫧 ${m.name} se divise en ${n} petite${n>1?'s':''} gelée${n>1?'s':''} !`,'#4fc3f7'); floatText(m.x,m.y,'DIVISION','#4fc3f7'); }
  }
  if(m.type==='diablotin'){                     // 🔥 explosion
    addAnim({kind:'ring', x0:m.x, y0:m.y, x1:m.x, y1:m.y, color:TYPE_INFO.feu.color});
    floatText(m.x,m.y,'💥','#ff7043');
    const p=G.player;
    if(p && p.hp>0 && cheb(m,p)<=1){
      log(`💥 ${m.name} explose !`,'#ff7043');
      hurtPlayer(Math.round(m.atk*1.5),'feu','l\'explosion de '+m.name);
      if(G.player.hp>0){ G.player.statuses.burn=2; floatText(G.player.x,G.player.y,'BRÛLURE','#ff7043'); }
    } else log(`💥 ${m.name} explose dans le vide.`,'#8d8d99');
  }
}
function healPlayer(n){
  const p=G.player;
  const h=Math.min(n, p.maxhp-p.hp);
  p.hp+=h;
  if(h>0){ floatText(p.x,p.y,'+'+h,'#9ccc65'); screenFlash('green'); log(`💚 Vous récupérez ${h} PV.`); }
}
/* soin silencieux (passif de l'épeiste) */
function healSilent(n){
  const p=G.player;
  if(!p || p.hp<=0) return;
  const h=Math.min(n, p.maxhp-p.hp);
  if(h>0){ p.hp+=h; floatText(p.x,p.y,'+'+h,'#9ccc65'); screenFlash('green'); }
}

/* ---------- Attaque du joueur au corps à corps (bump) ---------- */
function playerMelee(m){
  const dist=cheb(m, G.player);
  let dmg=playerAtk();
  /* 🤝 portée partagée : au-delà de 3 cases, un héros qui n'est NI mage NI archer
     frappe à -50% (l'allonge d'un mage/archer de l'équipe n'est pas la sienne) */
  if(dist>3 && G.player.cls!=='mage' && G.player.cls!=='archer'){
    dmg=Math.round(dmg*0.5);
    floatText(m.x,m.y,'-50% PORTÉE','#8d8d99');
  }
  /* animation : slash au contact, bolt (trait) si l'attaque de base vise à distance */
  addAnim({kind: dist > 1 ? 'bolt' : 'slash', x0:G.player.x, y0:G.player.y, x1:m.x, y1:m.y,
    color: G.player.weapon && G.player.weapon.spec==='brulante' ? '#ff7043' : '#f4e8c1'});
  damageMonster(m,dmg,'normal');
  /* arme Brûlante : enflamme la cible — uniquement au corps à corps
     (durée évolutive avec le rang de l'arme) */
  if(G.player.weapon && G.player.weapon.spec==='brulante' && dist<=1 && G.monsters.includes(m)){
    m.statuses.burn=Math.max(m.statuses.burn,Math.round(specVal(G.player.weapon,2)));
    floatText(m.x,m.y,'🔥','#ff7043');
  }
}

/* ---------- Attaque de base au CLIC GAUCHE (0 mana, portée du héros) ----------
   mage/archer : 5 cases • épeiste : 3 • tank : 2 • 🎯 Sniper : 7 • 🤠 Cowboy : 3
   🤝 +5 cases pour TOUS si un mage/archer vit dans l'équipe (atkRange) —
   hors mage/archer : -50% de dégâts au-delà de 3 cases — dégâts = attaque de base */
let camX=0, camY=0;   // position caméra (globale : utilisée par le clic et la transparence)
function handleCanvasClick(e){
  if(G.state!=='play') return;
  const p=G.player;
  if(p.statuses.stun>0){ p.statuses.stun--; log('😵 Étourdi ! Votre tour est perdu.'); endTurn(); return; }
  if(p.statuses.slow>0 && G.turn%2===1){ log('🐌 Engourdi : vous n\'agissez qu\'un tour sur deux…'); endTurn(); return; }
  const r=cv.getBoundingClientRect();
  const tx=Math.floor((e.clientX-r.left+camX)/T), ty=Math.floor((e.clientY-r.top+camY)/T);
  if(tx<0||ty<0||tx>=SIZE||ty>=SIZE) return;
  const m=monsterAt(tx,ty);
  if(!m) return;
  if(!G.vis[ty] || !G.vis[ty][tx]){ log('👀 Rien de visible à cet endroit.','#8d8d99'); return; }
  const range=atkRange(p);
  if(cheb(m,p)>range || !los(p.x,p.y,m.x,m.y)){
    log(`🎯 ${m.emoji} ${m.name} est hors de portée de l'attaque de base (${range} cases max).`,'#ef5350');
    return;
  }
  p.face=[Math.sign(m.x-p.x)||p.face[0], Math.sign(m.y-p.y)||p.face[1]];
  log(`⚔ ${p.emoji} attaque ${m.emoji} ${m.name} (attaque de base, 0 mana).`,'#ffd54f');
  playerMelee(m);
  endTurn();
}

/* ---------- Panneaux semi-transparents (barre de sorts, carte du joueur/HUD) :
   si un monstre visible, le portail exploré ou le héros actif passe dessous,
   le panneau s'efface (opacité 0,4) — le canvas continue derrière ---------- */
function entityUnderRect(bx, byTop, bw, bh){
  const hit=(px,py)=> px>bx-T*0.6 && px<bx+bw+T*0.6 && py>byTop-T*0.6 && py<byTop+bh+T*0.6;
  for(const m of G.monsters){
    if(!G.vis[m.y] || !G.vis[m.y][m.x]) continue;
    if(hit(m.x*T-camX+T/2, m.y*T-camY+T/2)) return true;
  }
  if(G.explored[G.exit.y] && G.explored[G.exit.y][G.exit.x]
     && hit(G.exit.x*T-camX+T/2, G.exit.y*T-camY+T/2)) return true;
  /* le héros actif : toujours visible — s'il passe sous un panneau, il s'efface aussi */
  if(G.player && hit(G.player.x*T-camX+T/2, G.player.y*T-camY+T/2)) return true;
  return false;
}
function updateSkillbarAlpha(){
  const bar=$('skillbar');
  if(G.state!=='play' || !G.map){ bar.style.opacity='1'; return; }
  const bw=bar.offsetWidth||700, bh=bar.offsetHeight||90;
  const bx=cv.width/2-bw/2, byTop=cv.height-10-bh;   // barre : fixed, bottom:10px, centrée
  bar.style.opacity = entityUnderRect(bx,byTop,bw,bh)? '0.4' : '1';
}
/* carte du joueur (HUD, en haut à droite) : same principe */
function updateHudAlpha(){
  const hud=$('hud');
  if(G.state!=='play' || !G.map){ hud.style.opacity='1'; return; }
  const hw=hud.offsetWidth||250, hh=hud.offsetHeight||240;
  const hx=cv.width-12-hw, hy=12;                    // hud : fixed, top:12px, right:12px
  hud.style.opacity = entityUnderRect(hx,hy,hw,hh)? '0.4' : '1';
}

/* ---------- Lancement de compétence ---------- */
function visibleEnemiesInRange(range){
  const p=G.player;
  return G.monsters
    .filter(m=>cheb(m,p)<=range && G.vis[m.y][m.x] && los(p.x,p.y,m.x,m.y))
    .sort((a,b)=>cheb(a,p)-cheb(b,p));
}
/* coût effectif d'une compétence : ×1,5 pour les classes non-mage (le mage reste au tarif de base) */
function manaCost(p, def){
  return Math.round(def.mana * (p.cls==='mage' ? 1 : 1.5));
}
/* ---------- Buffs du joueur (rage, bouclier, esquive, portée) — NON CUMULABLES ----------
   Relancer le même buff RAFRAÎCHIT la durée (on garde la plus longue) et conserve la
   MEILLEURE puissance (jamais additionnée) : un Cri de Guerre ×1,5 puis une potion de
   Furie ×1,3 laissent le buff à ×1,5. `def` : plus bas = plus fort (part des dégâts subis). */
function applyBuff(p, key, dur, pow){
  p.bpow = p.bpow || {rage:1.3, def:0.5, rng:0};
  p.statuses[key]=Math.max(p.statuses[key]||0, dur);
  if(key==='def') p.bpow.def=Math.min(p.bpow.def==null?0.5:p.bpow.def, pow);
  else            p.bpow[key]=Math.max(p.bpow[key]||0, pow);
}
function castSkill(i){
  if(G.state!=='play') return;
  const p=G.player, sk=p.skills[i];
  if(!sk) return;
  if(p.statuses.stun>0){ p.statuses.stun--; log('😵 Étourdi ! Votre tour est perdu.'); endTurn(); return; }
  if(p.statuses.slow>0 && G.turn%2===1){ log('🐌 Engourdi : vous n\'agissez qu\'un tour sur deux…'); endTurn(); return; }
  if(sk.cool>0){
    log(`⏳ ${sk.def.name} se recharge (${sk.cool} tour${sk.cool>1?'s':''})…`, '#ef5350');
    return;
  }
  const cost=manaCost(p, sk.def);
  if(G.mana<cost){
    log(`⛔ Mana insuffisant pour ${sk.def.name} (${cost} requis — surcoût non-mage ×1,5 — réservoir de l'équipe : ${G.mana}/${G.manaMax}).`, '#ef5350');
    return;
  }
  const d=sk.def, dmg=skillDmg(sk), targets=visibleEnemiesInRange(Math.max(1,d.range||1));
  const needTarget=['damage','slow','root','drain','holy','burn','execute','multi2','multi3','dodge','splash2','pierce','stun','aoe'].includes(d.effect);

  if(needTarget && targets.length===0){
    log(`🎯 Aucun ennemi à portée pour ${d.name}.`, '#ef5350');
    return;
  }
  /* Levée des Morts (Nécromancien) : validée AVANT de dépenser le mana */
  if(d.effect==='raise' && !canRaise()) return;
  G.mana-=cost;
  G.lastCast={turn:G.turn, cost};   // 🥾 surcoût si l'avance différée exécute un déplacement ce tour (execPendingMove)
  sk.cool=d.cd||0;
  log(`✦ ${d.name} ! (${cost} mana${p.cls!=='mage'? ' (×1,5 non-mage)':''})`, TYPE_INFO[d.type].color);
  /* 🎯 TIR LOURD DU SNIPER : l'équipe ENTIERE se met à couvert pendant que le
     tireur se cale — personne ne peut se déplacer au tour suivant (le Sniper
     en personne, mais aussi les réservistes : gelés s'ils prennent la tête).
     anchor=2 survit au endTurn du tir (2→1), bloque le tour suivant puis
     retombe à 0 (1→0). Sorts et attaques restent possibles : seul le
     déplacement est verrouillé. */
  if(p.evo==='sniper' && EVOLUTIONS[p.cls].find(x=>x.id==='sniper').skills.some(s=>s.id===d.id)){
    let calés=0;
    for(const mate of G.team){
      if(mate.hp>0){ mate.statuses.anchor=2; calés++; }
    }
    floatText(p.x,p.y,'🎯 CALÉ','#b0bec5');
    log(`🎯 Position de tir : le Sniper s'est calé et l'équipe se met à couvert (${calés} héros figés) — déplacement impossible pour tous au prochain tour.`,'#8d8d99');
  }

  /* ⚡ ANIMATION D'ATTAQUE, selon l'effet du sort — STRICTEMENT les cibles réellement
     touchées par le switch ci-dessous (aucune animation sur un ennemi non ciblé) :
     - sorts self (bouclier, rage, soin, mana, purifie, levée) → onde ring sur le lanceur
     - zones aoe → bolt vers CHAQUE ennemi à portée + onde ring à l'impact (tous sont touchés)
     - splash2 → bolt + ring sur les 4 plus proches uniquement (les seuls frappés)
     - cible unique → bolt si portée ≥ 2, slash au corps à corps, sur targets[0] SEULEMENT */
  /* ⚔ LOT 27 : les attaques DE ZONE (aoe, splash2) frappent jusqu'à 4 ennemis
     avec un bonus de dégâts de +50% — une zone lancée sans cible à portée est
     refusée (besoin d'une cible), plus de mana gaspillé dans le vide */
  const zoneDmg = Math.round(dmg * 1.5);
  {
    const ac=(TYPE_INFO[d.type]||TYPE_INFO.normal).color;
    if(d.effect==='shield'||d.effect==='rage'||d.effect==='cleanse'||d.effect==='mana')
      addAnim({kind:'ring', x1:p.x, y1:p.y, color: d.effect==='rage' ? '#ff8a65' : '#4fc3f7'});
    else if(d.effect==='guard')
      addAnim({kind:'ring', x1:p.x, y1:p.y, color:'#90caf9'});
    else if(d.effect==='heal')  addAnim({kind:'ring', x1:p.x, y1:p.y, color:'#9ccc65'});
    else if(d.effect==='raise') addAnim({kind:'ring', x1:p.x, y1:p.y, color:'#ba68c8'});
    else if(d.effect==='aoe')
      visibleEnemiesInRange(d.range||3).slice(0,4).forEach(tg=>{    // mêmes 4 cibles que les dégâts
        addAnim({kind:'bolt', x0:p.x, y0:p.y, x1:tg.x, y1:tg.y, color:ac});
        addAnim({kind:'ring', x1:tg.x, y1:tg.y, color:ac});
      });
    else if(d.effect==='splash2')
      targets.slice(0,4).forEach(tg=>{
        addAnim({kind:'bolt', x0:p.x, y0:p.y, x1:tg.x, y1:tg.y, color:ac});
        addAnim({kind:'ring', x1:tg.x, y1:tg.y, color:ac});
      });
    else if(d.effect==='damage' && (d.range||1)<baseRange(p))
      /* compétence de dégât de proximité : les DEUX cibles frappées sont animées */
      targets.slice(0,2).forEach(tg=>addAnim({kind:(d.range||1)>=2 ? 'bolt' : 'slash', x0:p.x, y0:p.y, x1:tg.x, y1:tg.y, color:ac}));
    else if(targets.length)
      addAnim({kind:(d.range||1)>=2 ? 'bolt' : 'slash', x0:p.x, y0:p.y, x1:targets[0].x, y1:targets[0].y, color:ac});
  }

  switch(d.effect){
    case 'damage':{
      /* ⚔ les compétences de DÉGÂT (hors longue portée) frappent en zone :
         maximum 2 ennemis par tour (les plus proches) */
      const isLong=(d.range||1)>=baseRange(p);
      (isLong? targets.slice(0,1) : targets.slice(0,2)).forEach(t=>damageMonster(t,dmg,d.type));
      break;
    }
    case 'slow':   damageMonster(targets[0],dmg,d.type); targets[0].statuses.slow=2; floatText(targets[0].x,targets[0].y,'GELÉ','#4fc3f7'); break;
    case 'root':   damageMonster(targets[0],dmg,d.type); targets[0].statuses.root=2; floatText(targets[0].x,targets[0].y,'IMMOBILISÉ','#bcaaa4'); break;
    case 'burn':   damageMonster(targets[0],dmg,d.type); targets[0].statuses.burn=3; break;
    case 'drain':  { const t=targets[0]; const done=damageMonster(t,dmg,d.type);
      /* vol de vie : 50% par défaut — 25% pour le Souffle de l'Aïeul (drainPct par sort) */
      healPlayer(Math.round(done*(d.drainPct!=null? d.drainPct : 0.5))); break; }
    case 'holy':   { const t=targets[0]; const mult=(t.def.nat==='noire')?2:1; damageMonster(t,dmg*mult,d.type); break; }
    case 'execute':{ const t=targets[0]; const done=damageMonster(t, t.hp<t.maxhp*0.3? dmg*2:dmg, d.type); healPlayer(Math.round(done*0.25)); break; }
    case 'multi2': damageMonster(targets[0],dmg,d.type); if(G.monsters.includes(targets[0])) damageMonster(targets[0],dmg,d.type); break;
    case 'multi3': for(let k=0;k<3;k++){ const t=visibleEnemiesInRange(Math.max(1,d.range||1))[0]; if(!t) break; damageMonster(t,dmg,d.type); } break;
    case 'dodge':  damageMonster(targets[0],dmg,d.type); p.statuses.dodge=1; log('💨 Vous esquivez le prochain coup.'); screenFlash('blue'); break;
    case 'splash2':{ const ts=targets.slice(0,4); ts.forEach(t=>damageMonster(t,zoneDmg,d.type)); break; }
    case 'aoe':    visibleEnemiesInRange(d.range||3).slice(0,4).forEach(t=>damageMonster(t,zoneDmg,d.type)); break;  // ⚔ zone : 4 cibles max, +50% dégâts
    case 'pierce': damageMonster(targets[0],dmg,d.type,true); break;
    case 'stun':   damageMonster(targets[0],dmg,d.type); targets[0].statuses.stun=1; floatText(targets[0].x,targets[0].y,'ÉTOURDI','#ffd54f'); break;
    case 'heal':   healPlayer(Math.round(p.maxhp*((d.dmg||22)/100))); break;
    case 'shield':{
      /* 🛡 buffs du TANK plus longs et plus forts : 6t et -60% (les autres classes : 3t, -50%) */
      const tank=p.cls==='tank';
      applyBuff(p,'def', tank?6:3, tank?0.4:0.5);
      log(tank? '🛡 Mur de Pierre : -60% dégâts subis (6t).'
               : '🛡 Bouclier : -50% dégâts subis (3t).','#90caf9');
      screenFlash('blue'); break;
    }
    case 'rage':{
      /* 💢 buffs du TANK plus longs et plus forts : 6t et ×1,5 dégâts (les autres : 3t, ×1,3) ;
         🏹 ET portée d'attaque accrue pour les AUTRES héros : +0,5 par niveau de compétence
         (1 case réelle tous les 2 niveaux, arrondi bas), 6t, non cumulable */
      const tank=p.cls==='tank';
      applyBuff(p,'rage', tank?6:3, tank?1.5:1.3);
      let msg = tank? '💢 Cri de Guerre : +50% dégâts (6t).'
                    : '💢 Rage : +30% dégâts (3t).';
      if(tank){
        const bonus=0.5*(1+(sk.up||0));
        let boosted=0;
        for(const mate of G.team){
          if(mate===p || mate.hp<=0) continue;
          applyBuff(mate,'rng', 6, bonus);
          boosted++;
        }
        if(boosted) msg+=' 🏹 Portée d\'attaque +'+String(bonus).replace('.',',')+' pour '+boosted+' coéquipier(s) (6t).';
      }
      log(msg,'#ff8a65'); screenFlash('blue'); break;
    }
    case 'guard':{
      /* 🛡 Gardien du Bastion (tank) : pendant 3 tours après le sien, le tank
         encaisse les dégâts destinés aux autres héros (même en réserve) */
      G.guardian=p;
      G.guardTurns=4;          // son propre endTurn tique → 3 tours pleins après le sien
      log(`🛡 Gardien du Bastion : ${p.emoji} ${p.name} encaisse les dégâts à la place des autres héros (3t).`,'#90caf9');
      screenFlash('blue'); break;
    }
    case 'cleanse':p.statuses.burn=0; p.statuses.curse=0; p.statuses.poison=0; healPlayer(Math.round(p.maxhp*0.12)); log('✨ Purifié ! Poison, brûlure et malédiction levés.','#ffd54f'); break;
    case 'mana':   { syncMana(); const g=Math.min(G.manaMax-G.mana, d.dmg||20); G.mana+=g; log('💙 Vague de Mana : +'+g+' mana au réservoir de l\'équipe.','#4fc3f7'); break; }
    case 'raise':  raiseDead(); break;
  }
  endTurn();
}
