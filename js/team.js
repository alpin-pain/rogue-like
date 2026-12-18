'use strict';
/* =========================================================================
   ÉQUIPE : recrues (Fragments), évolutions (2 Fragments), onglet 👥
   ========================================================================= */
const TEAM_MAX=4;

/* un compagnon rejoint après la victoire sur un Fragment :
   classe aléatoire jamais identique à la classe de départ, 3 niveaux de retard */
function offerCompanion(){
  if(G.team.length>=TEAM_MAX){ log('👥 Équipe complète (4/4) : aucun nouveau héros ne peut vous rejoindre.','#8d8d99'); return; }
  const owned=G.team.map(m=>m.cls).concat([G.startCls]);
  const available=Object.keys(CLASSES).filter(c=>!owned.includes(c));
  if(!available.length){ log('👥 Tous les héros du royaume sont déjà à vos côtés.','#8d8d99'); return; }
  const cls=choice(available), c=CLASSES[cls];
  const lvl=Math.max(1, G.player.level-3);
  const nu=makePlayer(cls, lvl);
  nu.weapon=genWeapon(G.floor, cls);
  queueModal(`<h1>🤝 UN HÉROS SE JOINT À VOUS !</h1>
    <p>La chute du Fragment libère une prison d'âmes. Un survivant en émerge :</p>
    <p style="font-size:16px;color:#ffd54f">${c.emoji} ${c.name} — niveau ${lvl}</p>
    <p>${c.desc}</p>
    <p style="color:#8d8d99">Il rejoint votre équipe avec ${nu.skills.length} compétence${nu.skills.length>1?'s':''}
    et l'arme « ${nu.weapon.name} ». Il gagnera ses propres XP uniquement lorsqu'il sera <b>le héros actif</b>
    (icônes d'équipe sous le Labo, ou onglet 👥 Équipe, pour l'échanger à tout moment).
    Son mana (${nu.mp}) rejoint le <b>réservoir commun</b> de l'équipe.</p>`,
    [
      {label:`✅ Recruter ${c.emoji} ${c.name}`, cb:()=>{
        G.team.push(nu);
        G.mana+=nu.mp; syncMana();
        log(`🤝 ${c.emoji} ${c.name} (niveau ${lvl}) rejoint l'équipe ! (${G.team.length}/${TEAM_MAX}) — son mana (${nu.mp}) s'ajoute au réservoir commun (${G.mana}/${G.manaMax}).`,'#ffd54f');
      }},
      {label:'🛑 Refuser — continuer seul', cb:()=>{ log('Le survivant s\'éloigne dans les ténèbres…','#8d8d99'); }},
    ], 'companion');
}

/* une évolution à dépenser : le joueur choisit le héros PUIS sa voie */
function queueEvolution(){
  if(G.evoTokens<=0) return;
  const candidates=G.team.filter(m=>!m.evo);
  if(!candidates.length){
    G.evoTokens=0;
    log('🌟 Tous les héros de l\'équipe ont déjà évolué.','#8d8d99');
    return;
  }
  const buttons=candidates.map(m=>({
    label:`${m.emoji} ${m.name} — ${CLASSES[m.cls].name} niveau ${m.level}<span class="sub">${m.hp}/${m.maxhp} PV • ${m.skills.length} compétences</span>`,
    cb:()=>chooseEvolutionFor(m),
  }));
  buttons.push({label:'⏳ Plus tard <span class="sub">l\'évolution restera disponible dans l\'onglet 👥 Équipe</span>',
    cb:()=>{ log('🌟 Évolution différée — disponible via l\'onglet 👥 Équipe.','#8d8d99'); }});
  queueModal(`<h1>🌟 ÉVOLUTION DISPONIBLE !</h1>
    <p><b>2 Fragments du Chaos</b> ont été vaincus : un membre de votre équipe peut transcender sa classe.
    Choisissez le héros qui évoluera :</p>`,
    buttons, 'evo');
}
function chooseEvolutionFor(m){
  const list=EVOLUTIONS[m.cls];
  const buttons=list.map(e=>({
    label:`${e.emoji} ${e.name}<span class="sub">${e.desc} • +${e.bhp} PV max, +${e.bmp} mana max, +${e.batk} att — nouvelles compétences : ${e.skills.map(s=>s.name).join(', ')}</span>`,
    cb:()=>{ G.evoTokens--; applyEvolution(m,e); updateHUD(); },
  }));
  buttons.push({label:'↩ Choisir un autre héros', cb:()=>{ queueEvolution(); }});
  showModal(`<h1>🌟 Évolution de ${m.emoji} ${m.name}</h1>
    <p>Choisissez sa voie (définitive) :</p>`,
    buttons);
}

/* onglet 👥 Équipe : héros actif, échanges, renvoi, évolutions en attente */
function showTeamModal(){
  if(G.state!=='play' || modalOpen || G.modalQueue.length) return;
  let html=`<h1>👥 Équipe (${G.team.length}/${TEAM_MAX})</h1>
    <p>Le <b>héros actif</b> se déplace et combat — mais depuis le Lot 27, <b>tous les héros vivants
    gagnent l'XP</b> de chaque monstre vaincu (les réservistes montent en stats automatiquement).
    Échangez quand vous le souhaitez —
    chaque héros conserve son niveau, ses XP, ses compétences et son arme.
    💙 <b>Mana partagé</b> : ${G.mana}/${G.manaMax} — un seul réservoir pour toute l'équipe
    (sa capacité est la somme des réserves de chacun).</p>`;
  const buttons=[];
  G.team.forEach((m,i)=>{
    const actif=m===G.player, ko=m.hp<=0;
    html+=`<p style="${actif?'color:#ffd54f':'color:#cfc7b0'}">${actif?'▶ ':''}${m.emoji} <b>${m.name}</b>
      ${m.evo? '<i style="color:#ce93d8">('+CLASSES[m.cls].name+' évolué'+(m.evoChanged? ', voie changée':'')+')</i>':'('+CLASSES[m.cls].name+')'}
      — niveau ${m.level} • ${m.hp}/${m.maxhp} PV${ko? ' — <b style="color:#ef5350">💀 KO</b>':''} • réservoir mana +${m.maxmp} • XP ${m.xp}/${xpNext(m.level)}
      ${m.weapon? ' • 🗡 '+m.weapon.name:''}${m.artifacts.length? ' • '+m.artifacts.map(a=>{ const d=ARTIFACTS.find(x=>x.id===a.id); return d? d.emoji+' '+d.name : '🔷'; }).join(' • '):''} • ${m.skills.length} comp.${m.evo? (m.evoChanged? ' • 🔄 changement utilisé':' • 🔄 1 changement de voie disponible'):''}</p>`;
    if(!actif && !ko){
      buttons.push({label:`▶ Activer ${m.emoji} ${m.name} <span class="sub">prend la tête de l'équipe et gagne les XP</span>`,
        cb:()=>{ setActive(i); }});
    }
    if(m.evo && !m.evoChanged){
      buttons.push({label:`🔄 Changer la voie de ${m.emoji} ${m.name} <span class="sub">unique — bonus échangés, compétences remplacées (rangs ★ conservés)</span>`,
        cb:()=>{ chooseNewEvolution(m); }});
    }
    if(G.team.length>1){
      buttons.push({label:`❌ Renvoyer ${m.emoji} ${m.name}${actif?' (héros actif)':''} <span class="sub">il quittera définitivement l'équipe</span>`,
        cb:()=>{ dismissMember(i); }});
    }
  });
  if(G.evoTokens>0 && G.team.some(m=>!m.evo)){
    buttons.push({label:`🌟 Utiliser l'évolution en attente (${G.evoTokens}) <span class="sub">choisir un héros et sa voie</span>`,
      cb:()=>{ queueEvolution(); }});
  }
  if(G.team.length<TEAM_MAX){
    html+=`<p style="color:#8d8d99"><i>Une place est libre : un nouveau héros (classe aléatoire, jamais celle de votre personnage de départ) peut rejoindre l'équipe après la victoire sur un Fragment du Chaos.</i></p>`;
  }
  buttons.push({label:'✔ Fermer', cb:()=>{}});
  showModal(html, buttons);
}
function setActive(i){
  const old=G.player, nu=G.team[i];
  if(!nu || nu===old || nu.hp<=0) return;   // un héros KO ne peut pas prendre la tête
  /* BUFFS TRANSMIS : les effets positifs de l'ancien héros passent au nouveau
     (on garde la durée la plus longue), puis quittent l'ancien.
     Les malus (poison, brûlure, malédiction…) restent sur celui qui les porte. */
  const BUFF_LABELS={rage:'💢 Rage',def:'🛡 Bouclier',dodge:'💨 Esquive',rng:'🏹 Portée'};
  const passed=[];
  for(const s of ['rage','def','dodge','rng']){
    if((old.statuses[s]||0)>0){
      nu.statuses[s]=Math.max(nu.statuses[s]||0, old.statuses[s]);
      /* la puissance du buff passe aussi (on garde la meilleure, sans cumul) */
      if(old.bpow && old.bpow[s]!=null){
        nu.bpow = nu.bpow || {rage:1.3, def:0.5, rng:0};
        nu.bpow[s] = s==='def' ? Math.min(nu.bpow[s]==null?0.5:nu.bpow[s], old.bpow[s])
                               : Math.max(nu.bpow[s]||0, old.bpow[s]);
        old.bpow[s] = s==='def' ? 0.5 : 0;
      }
      old.statuses[s]=0;
      passed.push(BUFF_LABELS[s]);
    }
  }
  nu.x=old.x; nu.y=old.y; nu.face=old.face.slice();
  G.player=nu;
  log(`🔀 ${nu.emoji} ${nu.name} prend la tête de l'équipe !`
     +(passed.length? ` Buffs transmis : ${passed.join(', ')}.`:''),'#ffd54f');
  computeVisible();
  updateHUD(); // rafraîchit HUD, barre de sorts et icônes (clic sur une icône d'équipe)
}
function dismissMember(i){
  const m=G.team[i];
  if(!m || G.team.length<=1) return;
  const wasActive=G.player===m;
  G.team.splice(i,1);
  if(G.guardian===m){ G.guardian=null; G.guardTurns=0; }   // 🛡 le gardien renvoyé ne protège plus
  if(wasActive){
    const nu=G.team.find(x=>x.hp>0) || G.team[0];
    nu.x=m.x; nu.y=m.y; nu.face=m.face.slice();
    G.player=nu;
    computeVisible();
    if(nu.hp<=0){ syncMana(); log(`👋 ${m.emoji} ${m.name} quitte l'équipe… il ne reste personne pour continuer.`,'#8d8d99'); gameOver(); return; }
  }
  log(`👋 ${m.emoji} ${m.name} quitte l'équipe et s'en retourne au royaume.`, '#8d8d99');
  syncMana(); // son départ réduit la capacité du réservoir commun
}
