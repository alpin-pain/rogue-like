'use strict';
/* =========================================================================
   SAUVEGARDE / CHARGEMENT
   ========================================================================= */
const SAVE_KEY='royaumes-du-chaos-sauvegarde';
const SAVE_V=5;

function serializeMember(p){
  return {
    cls:p.cls, level:p.level, xp:Math.round(p.xp),
    hp:Math.round(p.hp), maxhp:p.maxhp, mp:Math.round(p.mp), maxmp:p.maxmp,
    skills:p.skills.map(s=>({id:s.def.id, up:s.up})),
    weapon:p.weapon, evo:p.evo||null, evoChanged:!!p.evoChanged,
    artifacts:(p.artifacts||[]).map(a=>({id:a.id, lvl:a.lvl||1})).slice(0,ARTIFACT_SLOTS),
  };
}
function serializeGame(){
  return { v:SAVE_V, floor:G.floor, savedAt:Date.now(),
    startCls:G.startCls, fragments:G.fragments, evoTokens:G.evoTokens,
    activeIdx:clamp(G.team.indexOf(G.player),0,TEAM_MAX-1),
    mana:Math.round(G.mana||0),          // réservoir de mana partagé (v5)
    reviveReady:G.reviveReady||0,        // 🕯️ étage de réutilisation de la Potion de Résurrection
    team:G.team.map(serializeMember),
    bag:{ artifacts:G.bag.artifacts.map(a=>({id:a.id, lvl:a.lvl||1})),
          weapons:(G.bag.weapons||[]).slice(),
          ing:Object.assign({},G.bag.ing) },
    potions:Object.assign({},G.potions) };
}
function saveToLocal(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(serializeGame())); return true; }
  catch(e){ return false; }
}
function readLocalSave(){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    return raw? JSON.parse(raw) : null;
  }catch(e){ return null; }
}
function autoSave(){
  if(G.state!=='play' && G.state!=='modal') return;
  if(saveToLocal()) log('💾 Sauvegarde automatique (étage '+G.floor+').','#64b5f6');
}
function saveToFile(){
  if(G.state!=='play' || !G.player) return;
  const json=JSON.stringify(serializeGame(), null, 1);
  saveToLocal();
  try{
    const blob=new Blob([json],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='royaumes-du-chaos-etage-'+G.floor+'-niv-'+G.player.level+'.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
    log('💾 Partie sauvegardée : fichier téléchargé + copie navigateur (étage '+G.floor+').','#64b5f6');
  }catch(e){
    log('💾 Sauvegardé dans le navigateur (étage '+G.floor+'). Le téléchargement de fichier a échoué.','#64b5f6');
  }
}
function loadMember(sm){
  if(!sm || !CLASSES[sm.cls]) throw new Error('membre invalide');
  const p=makePlayer(sm.cls, Math.max(1, sm.level|0));
  p.level=Math.max(1, sm.level|0);
  p.xp=Math.max(0, Math.round(sm.xp||0));
  if(sm.evo){
    const e=EVOLUTIONS[p.cls].find(x=>x.id===sm.evo);
    if(!e) throw new Error('évolution inconnue');
    p.evo=e.id; p.name=e.name; p.emoji=e.emoji; p.atk+=e.batk;
    p.evoChanged=!!sm.evoChanged;              // 🔄 changement de voie déjà utilisé ?
  }
  p.maxhp=Math.max(1, sm.maxhp|0)||p.maxhp;
  p.hp=clamp(Math.round(typeof sm.hp==='number'? sm.hp : p.maxhp), 0, p.maxhp); // 0 = héros KO (réanimable)
  p.maxmp=Math.max(1, sm.maxmp|0)||p.maxmp;
  p.mp=clamp(Math.round(sm.mp||p.maxmp), 0, p.maxmp);
  const pool=skillPool(p);
  p.skills=(sm.skills||[]).map(s=>{
    const def=pool.find(d=>d.id===s.id);
    return def? {def, up:clamp(s.up|0, 0, MAXUP), cool:0} : null;
  }).filter(Boolean);
  if(!p.skills.length) p.skills=[{def:SKILLS[p.cls][0], up:0, cool:0}];
  p.weapon=(sm.weapon && sm.weapon.name && typeof sm.weapon.flat==='number')
    ? Object.assign({}, sm.weapon, {lvl:clamp(sm.weapon.lvl|0 || 1, 1, MAXFUSE), cls:sm.weapon.cls || sm.cls})
    : null;
  if(Array.isArray(sm.artifacts)){
    /* accepte l'ancien format v3 (ids bruts) et le format v4 ({id, lvl}) */
    p.artifacts=sm.artifacts.map(x=>{
      const id=typeof x==='string'? x : x.id;
      const lvl=(typeof x==='object' && x.lvl)? clamp(x.lvl|0, 1, MAXFUSE) : 1;
      return ARTIFACTS.some(a=>a.id===id)? {id, lvl} : null;
    }).filter(Boolean).slice(0,ARTIFACT_SLOTS);
  }
  return p;
}
/* 🔧 cohérence d'une sauvegarde : des PV/mana incohérents (négatifs, NaN, supérieurs
   aux maxima — fichier édité ou corrompu) sont réparés aux VALEURS THÉORIQUES du
   héros : 70% des maxima recalculés (classe + niveaux + évolution + artefacts).
   Un héros à 0 PV reste valide (KO, réanimable) — seule l'incohérence est réparée. */
function sanitizeVitals(team, mana, manaMax){
  let repaired=0;
  for(const m of team){
    if(!Number.isFinite(m.maxhp) || m.maxhp<1){
      const c=CLASSES[m.cls]||CLASSES.mage;
      m.maxhp=c.hp + c.hpG*((m.level||1)-1);
      if(m.evo){ const e=(EVOLUTIONS[m.cls]||[]).find(x=>x.id===m.evo); if(e) m.maxhp+=e.bhp||0; }
      if(hasArtifact(m,'coeur')) m.maxhp+=40*artifactLvl(m,'coeur');
      m.maxhp=Math.max(1, Math.round(m.maxhp));
    }
    if(!Number.isFinite(m.hp) || m.hp<0 || m.hp>m.maxhp){ m.hp=Math.max(0, Math.round(m.maxhp*0.7)); repaired++; }
  }
  if(!Number.isFinite(mana) || mana<0 || mana>manaMax){ mana=Math.round(manaMax*0.7); repaired++; }
  return {mana, repaired};
}
function loadGame(data){
  if(!data) throw new Error('format invalide');
  let team, startCls, fragments=0, evoTokens=0, activeIdx=0;
  const hasTeam=Array.isArray(data.team) && data.team.length>0;
  if(hasTeam && data.v>=2 && data.v<=SAVE_V){
    team=data.team.slice(0,TEAM_MAX).map(loadMember);
    startCls=(CLASSES[data.startCls]? data.startCls : team[0].cls);
    fragments=clamp(data.fragments|0, 0, 999);
    evoTokens=clamp(data.evoTokens|0, 0, 99);
    activeIdx=clamp(data.activeIdx|0, 0, team.length-1);
  } else if(data.player && CLASSES[data.player.cls] && (data.v===1 || data.v===2)){
    team=[loadMember(data.player)];           // tout premier format : héros solo
    startCls=team[0].cls;
  } else throw new Error('version de sauvegarde incompatible');
  if(!team.length) throw new Error('équipe vide');

  G.team=team;
  G.player=team[activeIdx];
  G.startCls=startCls;
  G.fragments=fragments; G.evoTokens=evoTokens;
  if(data.bag && data.v>=3){
    /* v3 : artefacts = ids bruts, pas d'armes en stock → conversion automatique */
    const rawArts=Array.isArray(data.bag.artifacts)? data.bag.artifacts : [];
    G.bag={
      artifacts:rawArts.map(x=>{
        const id=typeof x==='string'? x : x.id;
        const lvl=(typeof x==='object' && x.lvl)? clamp(x.lvl|0, 1, MAXFUSE) : 1;
        return ARTIFACTS.some(a=>a.id===id)? {id, lvl} : null;
      }).filter(Boolean),
      weapons:(data.v>=4 && Array.isArray(data.bag.weapons))
        ? data.bag.weapons.filter(w=>w && w.name && typeof w.flat==='number')
            .map(w=>Object.assign({}, w, {lvl:clamp(w.lvl|0 || 1, 1, MAXFUSE)}))
        : [],
      ing:Object.assign({}, data.bag.ing||{})
    };
    G.potions=Object.assign({}, data.potions||{});
  } else { G.bag={artifacts:[], weapons:[], ing:{}}; G.potions={}; }
  G.floor=clamp(data.floor|0, 0, 150);
  G.turn=0; G.pendingLevels=0; G.floats=[]; G.modalQueue=[]; G.anims=[];
  /* mana partagé : v5 = valeur sauvegardée ; v4 et moins = somme des réserves
     individuelles des membres (chacun avait alors son propre mana) */
  G.mana=(typeof data.mana==='number')? Math.round(data.mana) : team.reduce((s,m)=>s+(m.mp||0),0);
  /* 🔧 cohérence PV/mana AVANT le clamp de syncMana : une valeur réellement
     incohérente (et non simplement plafonnée) est réparée aux valeurs théoriques */
  const rep=sanitizeVitals(team, G.mana, manaMaxOf());
  G.mana=rep.mana;
  syncMana();
  G.minions=[];
  G.lastSlain=null;
  G.guardian=null; G.guardTurns=0;           // 🛡 Gardien du Bastion : non sauvegardé (comme les buffs)
  G.pendingMove=null;                        // ⏩ avance différée : non sauvegardée
  G.potUsed=0;                               // 🧪 compteur de potions : repart à zéro au chargement
  G.reviveReady=clamp(data.reviveReady|0, 0, 260);
  /* le héros actif sauvegardé peut être KO (hp 0) → le premier vivant prend la tête */
  if(G.player.hp<=0){
    const alive=G.team.filter(m=>m.hp>0);
    if(alive.length){
      alive[0].x=G.player.x; alive[0].y=G.player.y; alive[0].face=G.player.face.slice();
      G.player=alive[0];
    }
  }
  G.state='play'; modalOpen=false; overlay.style.display='none';
  $('hud').style.display='block';
  $('skillbar').style.display='flex';
  $('help').style.display='block';
  logEl.innerHTML='';
  spawnFloor(); updateHUD();
  const names=team.map(m=>m.emoji+' '+m.name).join(', ');
  log(`📂 Partie chargée : équipe de ${team.length} — ${names}. Étage ${G.floor}.`,'#64b5f6');
  if(rep.repaired>0) log(`🔧 Sauvegarde réparée : ${rep.repaired} valeur(s) de PV/mana incohérente(s) remise(s) aux valeurs théoriques (70% des maxima).`,'#ef5350');
  log('Bienvenue de retour ! L\'étage a été régénéré.','#ffd54f');
}
function showSaveError(){
  showModal(`<h1>⚠ Sauvegarde illisible</h1>
    <p>Le fichier choisi n'est pas une sauvegarde valide de Royaumes du Chaos
    (ou elle provient d'une version incompatible).</p>`,
    [{label:'↩ Retour au menu', cb:()=>showClassSelect()}]);
}
