'use strict';
/* =========================================================================
   TOUR DE JEU
   ========================================================================= */
function tickMonsterStatuses(m){
  if(m.statuses.burn>0){
    const dmg=Math.max(1,Math.round(m.maxhp*0.05));
    m.hp-=dmg;
    floatText(m.x,m.y,'-'+dmg,'#ff7043');
    m.statuses.burn--;
    if(m.hp<=0) killMonster(m);
  }
  if(m.statuses.slow>0) m.statuses.slow--;
  if(m.statuses.root>0) m.statuses.root--;
  if(m.statuses.shield<0) m.statuses.shield=0;
}
function endTurn(){
  if(G.state!=='play') return;
  G.turn++;
  const p=G.player;
  /* ⏩ avance différée : s'exécute à la FIN du tour, après l'action du joueur ;
     'exit' = portail emprunté → la descente prend le relais, le tour s'arrête */
  if(G.pendingMove){
    if(execPendingMove()==='exit') return;
  }
  /* sbires du Nécromancien : ils agissent pour vous, puis dépérissent */
  if(G.minions.length){
    for(const mi of [...G.minions]){ if(G.minions.includes(mi) && mi.hp>0) actMinion(mi); }
    for(const mi of [...G.minions]){
      if(!G.minions.includes(mi)) continue;
      if(mi.hp<=0){ removeMinion(mi,'vaincu'); continue; }
      mi.ttl--;
      if(mi.ttl<=0) removeMinion(mi,'dépéri');
    }
  }
  /* monstres */
  for(const m of [...G.monsters]){
    if(!G.monsters.includes(m)) continue;
    if(p.hp<=0) break;
    monsterAct(m);
  }
  /* états des monstres */
  for(const m of [...G.monsters]){ if(G.monsters.includes(m)) tickMonsterStatuses(m); }
  /* états du joueur */
  if(p.statuses.burn>0){
    const dmg=Math.max(1,Math.round(p.maxhp*0.04));
    p.hp-=dmg; p.statuses.burn--;
    floatText(p.x,p.y,'-'+dmg,'#ff7043');
    screenFlash('red');
    log(`🔥 Brûlure : ${dmg} dgts.`,'#ff7043');
    if(p.hp<=0){ heroFell(); return; }
  }
  if(p.statuses.poison>0){
    const dmg=Math.max(1,Math.round(p.maxhp*0.03));
    p.hp-=dmg; p.statuses.poison--;
    floatText(p.x,p.y,'-'+dmg,'#9ccc65');
    screenFlash('red');
    log(`☠ Poison : ${dmg} dgts.`,'#9ccc65');
    if(p.hp<=0){ heroFell(); return; }
  }
  if(p.statuses.curse>0) p.statuses.curse--;
  if(p.statuses.def>0)  p.statuses.def--;
  if(p.statuses.rage>0) p.statuses.rage--;
  if(p.statuses.rng>0)  p.statuses.rng--;    // 🏹 buff de portée (Cri de Guerre)
  if(p.statuses.slow>0) p.statuses.slow--;
  if(p.statuses.anchor>0) p.statuses.anchor--;   // 🎯 position de tir du Sniper
  /* 🛡 Gardien du Bastion : décompte des 3 tours de protection */
  if(G.guardTurns>0){
    G.guardTurns--;
    if(G.guardTurns===0){
      G.guardian=null;
      log('🛡 Gardien du Bastion : la protection prend fin.','#8d8d99');
    }
  }
  /* malus des héros EN RÉSERVE : ils tiquent aussi (brûlure, poison, malédiction…) ;
     un héros qui y succombe tombe KO (réanimable par la 🕯️ Potion de Résurrection),
     il ne quitte plus l'équipe */
  for(const m of G.team){
    if(m===G.player || m.hp<=0) continue;
    if(m.statuses.burn>0){
      const dmg=Math.max(1,Math.round(m.maxhp*0.04));
      m.hp-=dmg; m.statuses.burn--;
      log(`🔥 ${m.emoji} ${m.name} (en réserve) : brûlure, ${dmg} dgts.`,'#ff7043');
    }
    if(m.statuses.poison>0){
      const dmg=Math.max(1,Math.round(m.maxhp*0.03));
      m.hp-=dmg; m.statuses.poison--;
      log(`☠ ${m.emoji} ${m.name} (en réserve) : poison, ${dmg} dgts.`,'#9ccc65');
    }
    if(m.statuses.curse>0) m.statuses.curse--;
    if(m.statuses.def>0)   m.statuses.def--;
    if(m.statuses.rage>0)  m.statuses.rage--;
    if(m.statuses.rng>0)   m.statuses.rng--;     // 🏹 buff de portée (Cri de Guerre)
    if(m.statuses.slow>0)  m.statuses.slow--;
    if(m.statuses.stun>0)  m.statuses.stun--;
    if(m.statuses.anchor>0) m.statuses.anchor--;   // 🎯 Sniper calé en réserve
    if(m.hp<=0){
      m.hp=0;
      log(`💀 ${m.emoji} ${m.name} tombe KO en réserve — une 🕯️ Potion de Résurrection peut le ranimer.`,'#ef5350');
    }
  }
  /* régén douce : +1 mana tous les 2 tours, +1 PV tous les 3 tours
     (le mana va au réservoir commun de l'équipe)
     passif archer : +1 mana supplémentaire à chaque tour
     artefacts : Plume de Célérité (+1 mana/tour), Étoile du Matin (PV doublés) */
  syncMana();
  if(G.turn%2===0 && G.mana<G.manaMax) G.mana=Math.min(G.manaMax,G.mana+1);
  if(G.turn%3===0 && p.hp<p.maxhp && p.hp>0) p.hp=Math.min(p.maxhp,p.hp+1+(hasArtifact(p,'etoile')? artifactLvl(p,'etoile') : 0));
  if(p.cls==='archer' && G.mana<G.manaMax) G.mana=Math.min(G.manaMax,G.mana+1);
  if(hasArtifact(p,'plume') && G.mana<G.manaMax) G.mana=Math.min(G.manaMax,G.mana+artifactLvl(p,'plume'));
  /* recharges des compétences */
  for(const sk of p.skills) if(sk.cool>0) sk.cool--;
  /* anti-blocage : si le boss d'un étage est trop fort, des monstres errants
     réapparaissent lentement tant qu'il vit (source d'XP pour se renforcer) */
  if(G.floor>0 && G.floor<150 && G.turn%15===0 && G.monsters.length<4
     && G.monsters.some(mo=>mo.isBoss)){
    const pool=floorPool(G.floor);
    if(pool.length){
      const spots=[];
      for(let yy=1;yy<SIZE-1;yy++)for(let xx=1;xx<SIZE-1;xx++){
        if(G.map[yy][xx]===0 && cheb({x:xx,y:yy},p)>=15 && !monsterAt(xx,yy)
           && !(xx===G.exit.x&&yy===G.exit.y) && !(xx===p.x&&yy===p.y)) spots.push({x:xx,y:yy});
      }
      if(spots.length){
        const s=choice(spots), type=choice(pool);
        const mL=clamp(Math.round(p.level*0.55+G.floor*0.45)+ri(-1,1),1,999);
        const sm=makeMonster(type,s.x,s.y,mL,false);
        G.monsters.push(sm);
        log('👥 Un nouveau '+MONSTERS[type].name+' errant arrive…','#8d8d99');
      }
    }
  }
  computeVisible();
  /* flèche-boussole : tous les 3 tours, indique le monstre le plus proche
     (ou la sortie une fois l'étage nettoyé) */
  if(G.turn%3===0){
    if(G.monsters.length){
      const n=G.monsters.slice().sort((a,b)=>cheb(a,p)-cheb(b,p))[0];
      G.arrow={dx:n.x-p.x, dy:n.y-p.y, dist:cheb(n,p), life:1.4, color:'#ff8a80'};
    } else if(!G.exitLocked && G.floor<150){
      G.arrow={dx:G.exit.x-p.x, dy:G.exit.y-p.y, dist:cheb(G.exit,p), life:1.4, color:'#ce93d8'};
    } else G.arrow=null;
  }
  updateHUD();
  queueLevelUp();
}

/* ---------- Déplacement / attaque au bump / portail ---------- */
/* ---------- ⏩ AVANCE DIFFÉRÉE : Shift+direction ----------
   La direction est mise en file (badge en haut au milieu de l'écran) et le
   déplacement s'exécute à la FIN du tour, APRÈS l'attaque/le sort/attente —
   on peut donc frapper puis reculer d'une case dans le même tour.
   Shift+même direction : annule. */
function queueMove(dx,dy){
  if(G.state!=='play') return;
  const p=G.player;
  if(G.pendingMove && G.pendingMove[0]===dx && G.pendingMove[1]===dy){
    G.pendingMove=null;
    log('⏩ Avance différée annulée.','#8d8d99');
    updatePendingBadge(); return;
  }
  G.pendingMove=[dx,dy];
  p.face=[dx,dy];
  log('⏩ Avance différée armée : elle s\'exécutera à la fin de ce tour, juste après votre action.','#ffd54f');
  updatePendingBadge();
}
function updatePendingBadge(){
  const el=$('pmBadge'); if(!el) return;
  if(!G.pendingMove || G.state!=='play'){ el.style.display='none'; el.innerHTML=''; return; }
  const [dx,dy]=G.pendingMove;
  const arrow = dy<0?'↑' : dy>0?'↓' : dx<0?'←' : '→';
  el.innerHTML=`⏩ AVANCE DIFFÉRÉE : <b>${arrow}</b>`;
  el.style.display='block';
}
/* exécute l'avance différée (appelé par endTurn) — renvoie 'exit' si le héros
   a emprunté le portail (le tour s'interrompt, la descente prend le relais) */
function execPendingMove(){
  const [dx,dy]=G.pendingMove;
  G.pendingMove=null; updatePendingBadge();
  const p=G.player;
  if(p.statuses.anchor>0){ log('🎯 Position de tir : l\'avance différée est annulée (le Sniper reste calé).','#8d8d99'); return 'ok'; }
  p.face=[dx,dy];
  const nx=p.x+dx, ny=p.y+dy;
  if(nx<0||ny<0||nx>=SIZE||ny>=SIZE || G.map[ny][nx]===1){
    log('⏩ Avance différée bloquée : mur ou bord de l\'étage.','#8d8d99'); return 'ok';
  }
  if(G.map[ny][nx]===2){   // 🌊 lac : aucun héros ne nage
    log('⏩ Avance différée bloquée : un lac barre la route.','#8d8d99'); return 'ok';
  }
  const m=monsterAt(nx,ny);
  if(m){ log(`⏩ Avance différée bloquée : ${m.emoji} ${m.name} occupe la case.`,'#8d8d99'); return 'ok'; }
  /* 🥾 surcoût de déplacement combiné : se déplacer ET lancer un sort dans le même
     tour coûte +50% du mana du sort (arrondi au-dessus ; l'attaque de base à 0 mana
     ne coûte rien de plus). Sans assez de mana pour le surcoût, l'avance est
     ANNULÉE — le sort seul a bien été payé, le déplacement supplémentaire non. */
  const castCost=(G.lastCast && G.lastCast.turn===G.turn-1)? G.lastCast.cost : 0;
  if(castCost>0){
    const surch=Math.ceil(castCost/2);
    if(G.mana<surch){
      log(`⛔ Surcoût de déplacement insuffisant : combiner un sort (${castCost} mana) et un déplacement exige ${surch} mana de plus (50% du sort) — avance annulée.`,'#ef5350');
      return 'ok';
    }
    G.mana-=surch; syncMana();
    log(`🥾 Sort + déplacement dans le même tour : surcoût de ${surch} mana (50% du sort à ${castCost}).`,'#8d8d99');
  }
  p.x=nx; p.y=ny;
  log('⏩ Avance différée : vous glissez d\'une case.','#ffd54f');
  if(p.x===G.exit.x && p.y===G.exit.y){
    if(G.exitLocked){
      log(`🔒 Le portail est scellé ! Encore ${G.monsters.length} monstre${G.monsters.length>1?'s':''} à vaincre.`,'#ef5350');
      return 'ok';
    }
    descend(); return 'exit';
  }
  return 'ok';
}
function tryMove(dx,dy){
  if(G.state!=='play') return;
  const p=G.player;
  if(p.statuses.stun>0){ p.statuses.stun--; log('😵 Étourdi ! Votre tour est perdu.'); endTurn(); return; }
  if(p.statuses.slow>0 && G.turn%2===1){ log('🐌 Engourdi : vous n\'agissez qu\'un tour sur deux…'); endTurn(); return; }
  if(p.statuses.anchor>0){ log('🎯 Position de tir : calé derrière son fusil, le Sniper ne peut pas se déplacer ce tour (sorts et attaques restent possibles).','#8d8d99'); return; }
  p.face=[dx,dy];
  const nx=p.x+dx, ny=p.y+dy;
  if(nx<0||ny<0||nx>=SIZE||ny>=SIZE) return;
  const m=monsterAt(nx,ny);
  if(m){ playerMelee(m); endTurn(); return; }
  if(G.map[ny][nx]===1){ return; } // mur : ne consomme pas de tour
  if(G.map[ny][nx]===2){           // 🌊 lac : aucun héros ne sait nager (Lot 27)
    log('🌊 Le lac est infranchissable — seuls les monstres aquatiques (hydre, sirène, dragon) nagent.', '#8d8d99');
    return;
  }
  p.x=nx; p.y=ny;
  if(p.x===G.exit.x && p.y===G.exit.y){
    if(G.exitLocked){
      log(`🔒 Le portail est scellé ! Encore ${G.monsters.length} monstre${G.monsters.length>1?'s':''} à vaincre.`,'#ef5350');
    }
    else descend();
    return;
  }
  endTurn();
}
function descend(){
  const go=()=>{
    G.floor++;
    const p=G.player;
    p.hp=Math.min(p.maxhp,p.hp+Math.round(p.maxhp*0.2));
    syncMana();
    G.mana=Math.min(G.manaMax, G.mana+Math.round(G.manaMax*0.25));
    spawnFloor(); updateHUD();
    log('🌀 Vous descendez à l\'étage '+G.floor+'. (+20% PV / +25% mana au réservoir commun)','#ce93d8');
    autoSave(); // sauvegarde automatique au début de chaque étage
  };
  // la suite est jouée à la fermeture de la modale d'arme
  G.afterModal=go;
  offerWeapon();
}
