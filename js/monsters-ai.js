'use strict';
/* =========================================================================
   TOUR DES MONSTRES (IA)
   ========================================================================= */
function monsterAt(x,y){ return G.monsters.find(m=>m.x===x&&m.y===y); }
/* ---------- Sbires du Nécromancien (Levée des Morts) ---------- */
function minionAt(x,y){ return (G.minions||[]).find(mi=>mi.x===x&&mi.y===y); }
function freeRaiseSpot(){
  return [[1,0],[-1,0],[0,1],[0,-1]]
    .map(v=>[G.player.x+v[0], G.player.y+v[1]])
    .find(v=>isWalkable(v[0],v[1]) && !minionAt(v[0],v[1]));
}
function canRaise(){
  if(G.minions.length>=2){ log('☠ Deux sbires sont déjà animés — la mort n\'en soutient pas davantage.','#ef5350'); return false; }
  if(!G.lastSlain){ log('☠ Aucune dépouille récente à animer — vainquez d\'abord un ennemi.','#ef5350'); return false; }
  if(!freeRaiseSpot()){ log('☠ Aucune place libre autour de vous pour la levée.','#ef5350'); return false; }
  return true;
}
function raiseDead(){
  const s=freeRaiseSpot(), L=G.lastSlain;
  if(!s || !L) return;
  G.minions.push({name:L.name, emoji:L.emoji, x:s[0], y:s[1],
    hp:L.maxhp, maxhp:L.maxhp, atk:L.atk, ttl:15});
  log(`☠ LEVÉE DES MORTS : ${L.emoji} ${L.name} (niv ${L.mL}) se relève et combat pour vous ! (2 sbires max, 15 tours)`,'#ba68c8');
  floatText(s[0],s[1],'LEVÉE !','#ba68c8');
}
function removeMinion(mi, why){
  const i=G.minions.indexOf(mi); if(i<0) return;
  G.minions.splice(i,1);
  floatText(mi.x,mi.y,'☠','#ba68c8');
  log(why==='vaincu'
    ? `☠ Votre sbire ${mi.emoji} ${mi.name} est détruit par l'ennemi !`
    : `☠ ${mi.emoji} ${mi.name} s'effondre en poussière : l'animation prend fin.`, '#8d8d99');
}
function minionStep(mi, tx, ty){
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
    .sort((a,b)=>cheb({x:mi.x+a[0],y:mi.y+a[1]},{x:tx,y:ty})-cheb({x:mi.x+b[0],y:mi.y+b[1]},{x:tx,y:ty}));
  for(const [dx,dy] of dirs){
    if(dx!==0 && dy!==0 && (G.map[mi.y][mi.x+dx]===1 || G.map[mi.y+dy][mi.x]===1)) continue;
    const nx=mi.x+dx, ny=mi.y+dy;
    if(isWalkable(nx,ny) && !minionAt(nx,ny)){ mi.x=nx; mi.y=ny; return; }
  }
}
function actMinion(mi){
  if(!G.monsters.length) return;
  const adj=G.monsters.filter(m=>cheb(m,mi)<=1).sort((a,b)=>a.hp-b.hp);
  if(adj.length){ damageMonster(adj[0], Math.max(1,mi.atk), 'normal', false, mi.name); return; }
  let best=null, bd=1e9;
  for(const m of G.monsters){ const dd=cheb(m,mi); if(dd<bd){ bd=dd; best=m; } }
  if(best) minionStep(mi, best.x, best.y);
}
function isWalkable(x,y){
  return x>=0&&y>=0&&x<SIZE&&y<SIZE&&G.map[y][x]===0&&!monsterAt(x,y)&&!minionAt(x,y)&&!(G.player.x===x&&G.player.y===y);
}
/* 🌊 LACS (Lot 27) : seuls l'HYDRE, la SIRÈNE DES ABYSSES et le DRAGON savent
   nager — ils traversent les tuiles d'eau (2), tous les autres monstres, les
   sbires et le héros contournent. La case d'eau reste « occupable » par un
   nageur uniquement (pas de monstre terrestre dessus). */
const LAKE_SWIMMERS=new Set(['hydre','sirene','dragon']);
function monCanEnter(m,x,y){
  if(x<0||y<0||x>=SIZE||y>=SIZE) return false;
  if(G.map[y][x]===2)
    return LAKE_SWIMMERS.has(m.type)&&!monsterAt(x,y)&&!minionAt(x,y)&&!(G.player.x===x&&G.player.y===y);
  return isWalkable(x,y);
}
function hurtPlayer(amount, type, srcName){
  let p=G.player;
  /* 🛡 GARDIEN DU BASTION : pendant 3 tours après le sien, le tank encaisse
     les dégâts destinés aux autres héros (même en réserve) */
  if(G.guardTurns>0 && G.guardian && G.guardian!==p && G.guardian.hp>0){
    const g=G.guardian;
    let gdmg=Math.max(1,Math.round(amount));
    if(g.statuses && g.statuses.def>0 && g.bpow && g.bpow.def!=null)
      gdmg=Math.max(1,Math.round(gdmg*g.bpow.def));      // son propre bouclier s'applique
    g.hp-=gdmg;
    floatText(p.x,p.y,'🛡'+gdmg,'#90caf9');
    screenFlash('blue');
    log(`🛡 ${g.emoji} ${g.name} encaisse ${gdmg} dgts à la place de ${p.emoji} ${p.name} !`,'#90caf9');
    if(g.hp<=0){
      g.hp=0;
      G.guardian=null; G.guardTurns=0;                   // le gardien tombe : la protection prend fin
      log(`💀 ${g.emoji} ${g.name} s'effondre en protégeant l'équipe — une 🕯️ Potion de Résurrection peut le ranimer.`,'#ef5350');
    }
    return;
  }
  if(p.statuses.dodge>0){
    p.statuses.dodge=0;
    floatText(p.x,p.y,'ESQUIVE!','#a5d6a7');
    log(`💨 Vous esquivez l'attaque de ${srcName} !`,'#a5d6a7');
    return;
  }
  let dmg=amount;
  /* 🛡 bouclier : part des dégâts subis selon la puissance du buff (tank -60%, autre -50%) */
  if(p.statuses.def>0) dmg=Math.round(dmg*(p.bpow&&p.bpow.def!=null? p.bpow.def : 0.5));
  if(hasArtifact(p,'pierre')) dmg=Math.round(dmg*(1-Math.min(0.7, 0.15*artifactLvl(p,'pierre')))); // Pierre d'Endurance (cap -70%)
  if(p.weapon && p.weapon.spec==='protectrice') dmg=Math.round(dmg*(1-specVal(p.weapon,10)/100)); // arme Protectrice (évolutive avec le rang)
  dmg=Math.max(1,Math.round(dmg));
  p.hp-=dmg;
  floatText(p.x,p.y,'-'+dmg,'#ff5252');
  screenFlash('red');
  const ti=TYPE_INFO[type]||TYPE_INFO.normal;
  log(`${srcName} vous touche : ${dmg} dgts (${ti.name}).`, '#ef5350');
  if(p.hp<=0) heroFell();
}
function monsterRangedAttack(m, mult=1){
  const t=m.def.rtype||'normal';
  addAnim({kind:'bolt', x0:m.x, y0:m.y, x1:G.player.x, y1:G.player.y, color:(TYPE_INFO[t]||TYPE_INFO.normal).color});
  hurtPlayer(Math.round(m.atk*0.9*mult), t, m.name);
  floatText(m.x,m.y,'⚡', TYPE_INFO[t].color);
}
function monsterMeleeAttack(m, mult=1){
  addAnim({kind:'slash', x0:m.x, y0:m.y, x1:G.player.x, y1:G.player.y, color:'#ff5252'});
  hurtPlayer(Math.round(m.atk*mult), meleeType(m), m.name);
}
/* type des coups au corps à corps : champ `atype` du monstre, sinon règle historique */
function meleeType(m){
  if(m.def.atype) return m.def.atype;
  return m.type==='dragon'?'feu':(m.def.nat==='noire'&&m.type!=='chevalier'?'noire':'normal');
}
const AGGRO_R=16; // rayon d'aggro (ligne de vue requise)
function stepToward(m, tx, ty){
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
    .sort((a,b)=>cheb({x:m.x+a[0],y:m.y+a[1]},{x:tx,y:ty})-cheb({x:m.x+b[0],y:m.y+b[1]},{x:tx,y:ty}));
  for(const [dx,dy] of dirs){
    if(m.statuses.root>0) return false;
    /* anti coupe de coin : un pas diagonal exige les deux cases orthogonales
       adjacentes libres — les monstres ne traversent plus les murs */
    if(dx!==0 && dy!==0 && (G.map[m.y][m.x+dx]===1 || G.map[m.y+dy][m.x]===1)) continue;
    if(monCanEnter(m,m.x+dx,m.y+dy)){ m.x+=dx; m.y+=dy; return true; }
  }
  return false;
}
/* 🦅 recule d'une case en s'éloignant de (tx,ty) ; false si acculé */
function stepAway(m, tx, ty){
  if(m.statuses.root>0) return false;
  const here=cheb(m,{x:tx,y:ty});
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
    .map(v=>({v, d:cheb({x:m.x+v[0],y:m.y+v[1]},{x:tx,y:ty})}))
    .filter(o=>o.d>here)
    .sort((a,b)=>b.d-a.d);
  for(const {v:[dx,dy]} of dirs){
    if(dx!==0 && dy!==0 && (G.map[m.y][m.x+dx]===1 || G.map[m.y+dy][m.x]===1)) continue;
    if(monCanEnter(m,m.x+dx,m.y+dy)){ m.x+=dx; m.y+=dy; return true; }
  }
  return false;
}
/* 🧜 attire le héros actif d'au plus n cases vers le monstre (jamais à travers un mur
   ni sur une case occupée) ; renvoie le nombre de cases parcourues */
function pullPlayer(m, n){
  const p=G.player; let moved=0;
  for(let k=0;k<n;k++){
    if(cheb(p,m)<=1) break;
    const dx=Math.sign(m.x-p.x), dy=Math.sign(m.y-p.y);
    const opts=[[dx,dy],[dx,0],[0,dy]].filter(([a,b])=>a||b);
    let stepped=false;
    for(const [a,b] of opts){
      if(a!==0 && b!==0 && (G.map[p.y][p.x+a]===1 || G.map[p.y+b][p.x]===1)) continue;
      if(isWalkable(p.x+a,p.y+b)){ p.x+=a; p.y+=b; stepped=true; break; }
    }
    if(!stepped) break;
    moved++;
  }
  if(moved) computeVisible();
  return moved;
}
function monsterAct(m){
  const p=G.player, d=cheb(m,p);
  m.cd++;

  /* --- états --- */
  if(m.statuses.stun>0){ m.statuses.stun--; floatText(m.x,m.y,'ÉTOURDI','#ffd54f'); return; }
  if(m.statuses.slow>0 && G.turn%2===1) return;

  /* sbires du Nécromancier : un monstre adjacent à un sbire (et pas au joueur) le frappe */
  if(G.minions.length && d>1){
    const adj=G.minions.filter(mi=>cheb(m,mi)<=1);
    if(adj.length){
      const t=adj.sort((a,b)=>a.hp-b.hp)[0];
      const dmg=Math.max(1,Math.round(m.atk*0.8));
      t.hp-=dmg;
      floatText(t.x,t.y,'-'+dmg,'#ff8a80');
      log(`${m.emoji} ${m.name} frappe votre sbire ${t.emoji} ${t.name} (${dmg} dgts).`,'#ef5350');
      if(t.hp<=0) removeMinion(t,'vaincu');
      return;
    }
  }

  if(d<=AGGRO_R && los(m.x,m.y,p.x,p.y)) m.active=true;
  if(!m.active){ if(rnd(10)===0) stepToward(m, ri(1,48), ri(1,48)); return; }

  /* 🌊 Lot 27 : un monstre qui NAGE (dans un lac) ne peut ni tirer ni chanter —
     submergé, il doit approcher au contact. Sinon un dragon posté au milieu
     d'un lac serait intouchable pour un héros de courte portée (échange
     impossible en boucle). L'hydre, pure mêlée, nage sans restriction. */
  const inWater = G.map[m.y][m.x]===2;
  const canShoot = !inWater && m.def.ranged && d<=m.range && los(m.x,m.y,p.x,p.y);

  /* --- capacité spéciale par type --- */
  switch(m.type){
    case 'goblin':
      if(d<=1){ monsterMeleeAttack(m); if(rnd(100)<30 && p.hp>0){ log('👺 Coup double !','#ff8a65'); monsterMeleeAttack(m); } return; }
      break;
    case 'orc':
      if(d<=1){
        if(m.cd%3===0){
          log('👹 CHARGE FURIEUSE !','#ff8a65');
          monsterMeleeAttack(m,1.5);
          if(p.hp>0 && rnd(100)<25){ p.statuses.stun=1; floatText(p.x,p.y,'ÉTOURDI','#ffd54f'); log('😵 La charge vous étourdit : vous perdrez votre prochain tour !','#ffd54f'); }
        }
        else monsterMeleeAttack(m);
        return;
      }
      break;
    case 'squelette':
      if(canShoot && d>1){ monsterRangedAttack(m); return; }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'dragon':
      if(canShoot && d>1){
        log('🐉 Souffle brûlant !','#ff7043');
        monsterRangedAttack(m);
        if(p.hp>0){ p.statuses.burn=2; floatText(p.x,p.y,'BRÛLURE','#ff7043'); }
        return;
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'liche':
      if(canShoot){
        if(m.cd%6===0 && G.monsters.filter(x=>x.summoned).length<2){
          const spots=[[1,0],[-1,0],[0,1],[0,-1]].map(v=>[m.x+v[0],m.y+v[1]]).filter(v=>isWalkable(v[0],v[1]));
          if(spots.length){
            const s=spots[0], sm=makeMonster('squelette',s[0],s[1],Math.max(1,m.mL-1),false);
            sm.summoned=true; sm.active=true; G.monsters.push(sm);
            log('☠ La Liche invoque un Squelette !','#ba68c8');
            floatText(s[0],s[1],'INVOCATION','#ba68c8');
            return;
          }
        }
        const before=p.hp;
        monsterRangedAttack(m);
        const drained=Math.max(0,before-p.hp);
        if(drained>0){ m.hp=Math.min(m.maxhp,m.hp+Math.round(drained/3)); floatText(m.x,m.y,'DRAIN +'+Math.round(drained/3),'#9ccc65'); }
        if(p.hp>0 && rnd(100)<30){ p.statuses.poison=3; floatText(p.x,p.y,'☠ POISON','#9ccc65'); log('☠ Le sort de la Liche vous empoisonne (3 tours) !','#9ccc65'); }
        return;
      }
      break;
    case 'chevalier':
      if(m.cd%4===0 && m.statuses.shield<=0){
        m.statuses.shield=Math.round(m.maxhp*0.2);
        log('🦴 Garde d\'os : bouclier activé !','#90caf9');
        floatText(m.x,m.y,'🛡','#90caf9');
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'demon':
      if(m.cd%5===0 && d<=m.range+2 && los(m.x,m.y,p.x,p.y)){
        p.statuses.curse=3;
        log('😈 Malédiction ! Vos dégâts -25% (3t).','#ba68c8');
        floatText(p.x,p.y,'MALÉDICTION','#ba68c8');
        return;
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      if(canShoot && d>1){ monsterRangedAttack(m); return; }
      break;
    case 'granddemon':
      if(d<=1){ // aura infernale + attaque
        log('👿 Aura infernale !','#ff7043');
        hurtPlayer(Math.round(m.atk*0.4),'feu','l\'aura de '+m.name);
        if(p.hp>0) monsterMeleeAttack(m);
        return;
      }
      if(canShoot){ monsterRangedAttack(m); return; }
      break;
    case 'roidemon':
      if(m.cd%6===0){
        m.hp=Math.min(m.maxhp, m.hp+Math.round(m.maxhp*0.05));
        log('👑 Sombre Soin : le Roi Démon récupère des PV.','#9ccc65');
        floatText(m.x,m.y,'SOIN','#9ccc65');
        return;
      }
      if(canShoot && (d>1 || rnd(100)<70)){
        log('👑 Nova du chaos !','#ba68c8');
        monsterRangedAttack(m);
        /* 🐌 le gel frappe TOUTE l'équipe : héros actif et réservistes
           (les héros KO, déjà à terre, sont épargnés) */
        if(p.hp>0 && rnd(100)<25){
          let gelés=0;
          for(const mate of G.team){
            if(mate.hp>0){ mate.statuses.slow=2; gelés++; }
          }
          floatText(p.x,p.y,'ENGOURDI','#4fc3f7');
          log(`🐌 La nova du chaos engourdit l'équipe entière (${gelés} héros, réserves comprises) : chacun n'agit qu'un tour sur deux (2t) !`,'#4fc3f7');
        }
        return;
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'fragment':
      if(m.cd%6===0){
        m.hp=Math.min(m.maxhp, m.hp+Math.round(m.maxhp*0.02));
        floatText(m.x,m.y,'RÉGÉN','#ba68c8');
        log('🔮 Le Fragment se régénère…','#ba68c8');
        return;
      }
      if(canShoot && d>1){ log('🔮 Éclat du chaos !','#ba68c8'); monsterRangedAttack(m,1.1); return; }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'chaosgod':
      chaosGodAct(m); return;
    /* ---- Lot 22 ---- */
    case 'harpie':                       // harcèlement : garde ses distances, tire de loin
      if(d<=2 && (d===2 || rnd(100)<60) && stepAway(m,p.x,p.y)){
        if(canShoot && cheb(m,p)>1 && los(m.x,m.y,p.x,p.y)) monsterRangedAttack(m,0.7);
        return;
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      if(canShoot){ monsterRangedAttack(m); return; }
      break;
    case 'golem':                        // lent : n'agit qu'un tour sur deux
      if(G.turn%2===0) return;
      if(d<=1){
        if(m.cd%3===0){
          log('🗿 Coup de massue du Golem !','#bcaaa4');
          monsterMeleeAttack(m,1.3);
          if(p.hp>0 && rnd(100)<35){ p.statuses.stun=1; floatText(p.x,p.y,'ÉTOURDI','#ffd54f'); log('😵 Le coup du Golem vous étourdit : vous perdrez votre prochain tour !','#ffd54f'); }
        } else monsterMeleeAttack(m);
        return;
      }
      break;
    case 'sirene':                       // chant : attire le héros (casse le jeu à distance)
      if(!inWater && m.cd%5===0 && d>=3 && d<=6 && los(m.x,m.y,p.x,p.y)){
        const n=pullPlayer(m,2);
        if(n>0){
          log(`🧜 Chant de la Sirène : vous êtes attiré de ${n} case${n>1?'s':''} vers elle !`,'#4fc3f7');
          floatText(p.x,p.y,'ENVOÛTÉ','#4fc3f7');
          return;
        }
      }
      if(d<=1){ monsterMeleeAttack(m); return; }
      if(canShoot){ monsterRangedAttack(m); return; }
      break;
    case 'spectre':                      // siphon d'âme : vide le mana PARTAGÉ de l'équipe
      if(m.cd%4===0 && d<=m.range+1 && los(m.x,m.y,p.x,p.y) && G.mana>0){
        const lost=Math.min(G.mana,20);
        G.mana-=lost;
        log(`👻 Siphon d'âme : le Spectre aspire ${lost} mana à l'équipe !`,'#80cbc4');
        floatText(p.x,p.y,'-'+lost+' 💙','#80cbc4');
        return;
      }
      if(canShoot && d>1){ monsterRangedAttack(m); return; }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    case 'seraphin':{                    // soutien : soigne les monstres proches
      const hurt=G.monsters.filter(o=>cheb(o,m)<=4 && o.hp<o.maxhp);
      if(m.cd%5===0 && hurt.length){
        for(const o of hurt){
          const h=Math.round(o.maxhp*0.10);
          o.hp=Math.min(o.maxhp,o.hp+h);
          floatText(o.x,o.y,'+'+h,'#ffd54f');
        }
        log(`😇 Lumière déchue : le Séraphin soigne ${hurt.length} monstre${hurt.length>1?'s':''} !`,'#ffd54f');
        return;
      }
      if(canShoot && d>1){ monsterRangedAttack(m); return; }
      if(d<=1){ monsterMeleeAttack(m); return; }
      break;
    }
    case 'hydre':                        // têtes multiples + régénération (coupée par la brûlure)
      if(m.statuses.burn<=0 && m.hp<m.maxhp){
        const h=Math.max(1,Math.round(m.maxhp*0.03));
        m.hp=Math.min(m.maxhp,m.hp+h);
        floatText(m.x,m.y,'RÉGÉN','#9ccc65');
      }
      if(d<=1){
        monsterMeleeAttack(m);
        if(p.hp>0 && G.player===p && cheb(m,G.player)<=1){ log('🐍 Une autre tête de l\'Hydre frappe !','#4fc3f7'); monsterMeleeAttack(m,0.8); }
        return;
      }
      break;
  }
  /* --- comportement par défaut : approcher --- */
  if(d>1 || !m.def.melee){ if(!(m.def.ranged&&d<=m.range&&los(m.x,m.y,p.x,p.y))) stepToward(m,p.x,p.y); }
  else if(d<=1 && m.def.melee) monsterMeleeAttack(m);
}
function chaosGodAct(m){
  const p=G.player, d=cheb(m,p);
  const summonCount=G.monsters.filter(x=>x.summoned).length;
  if(m.cd%7===0 && summonCount<2){
    const spots=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]].map(v=>[m.x+v[0],m.y+v[1]]).filter(v=>isWalkable(v[0],v[1]));
    if(spots.length){
      const s=choice(spots), sm=makeMonster('demon',s[0],s[1],Math.max(1,Math.round(m.mL*0.5)),false);
      sm.summoned=true; sm.active=true; G.monsters.push(sm);
      log('🌌 Le Dieu du Chaos invoque un Démon !','#ba68c8');
      return;
    }
  }
  if(m.cd%8===0){
    m.hp=Math.min(m.maxhp, m.hp+Math.round(m.maxhp*0.02));
    floatText(m.x,m.y,'RÉGÉN','#9ccc65');
    return;
  }
  const types=['noire','feu','esprit','terre'];
  if(d<=m.range && los(m.x,m.y,p.x,p.y) && d>1){
    const t=choice(types);
    hurtPlayer(Math.round(m.atk*1.1), t, m.name+' ('+TYPE_INFO[t].name+')');
    floatText(m.x,m.y,'⚡',TYPE_INFO[t].color);
    return;
  }
  if(d<=1){ hurtPlayer(m.atk,'noire',m.name); return; }
  stepToward(m,p.x,p.y);
}
