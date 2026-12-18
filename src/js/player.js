'use strict';
/* =========================================================================
   JOUEUR
   ========================================================================= */
function makePlayer(clsId, level=1){
  const c=CLASSES[clsId];
  level=Math.max(1, level|0);
  const p={
    cls:clsId, name:c.name, emoji:c.emoji, evo:null,
    level:1, xp:0,
    maxhp:c.hp, hp:c.hp, maxmp:c.mp, mp:c.mp,
    atk:c.atk, hpG:c.hpG, mpG:c.mpG,
    skills:[], weapon:null, artifacts:[], x:25, y:25, face:[1,0],
    statuses:{burn:0,curse:0,def:0,rage:0,dodge:0,poison:0,stun:0,slow:0,anchor:0,rng:0},
    /* puissance des buffs (non cumulables : on garde la meilleure valeur) :
       rage = multiplicateur de dégâts • def = part des dégâts subis • rng = portée bonus */
    bpow:{rage:1.3, def:0.5, rng:0},
  };
  /* croissance des niveaux (pour un compagnon qui rejoint en cours de route) */
  for(let l=2;l<=level;l++){
    p.level=l;
    p.maxhp+=p.hpG; p.maxmp+=p.mpG;
  }
  p.hp=p.maxhp; p.mp=p.maxmp;
  /* compétences auto-granties selon le niveau d'arrivée (1 comp. / 3 niveaux) */
  const nSkills=clamp(1+Math.floor((level-1)/3), 1, SKILLS[clsId].length);
  p.skills=SKILLS[clsId].slice(0,nSkills).map(d=>({def:d, up:0, cool:0}));
  return p;
}
/* pool de compétences apprenables : base de classe + compétences d'évolution */
function skillPool(p){
  let pool=SKILLS[p.cls].slice();
  if(p.evo){
    const e=EVOLUTIONS[p.cls].find(x=>x.id===p.evo);
    if(e){ e.skills.forEach(s=>s.evoName=e.name); pool=pool.concat(e.skills); }
  }
  return pool;
}
/* applique une évolution (bonus de stats + nouvelles compétences au pool) */
function applyEvolution(p, evoDef){
  p.evo=evoDef.id;
  p.name=evoDef.name; p.emoji=evoDef.emoji;
  p.maxhp+=evoDef.bhp; p.hp=Math.min(p.maxhp, p.hp+evoDef.bhp);
  p.maxmp+=evoDef.bmp; syncMana(); G.mana=Math.min(G.manaMax, G.mana+evoDef.bmp);
  p.atk+=evoDef.batk;
  log(`🌟 ${CLASSES[p.cls].name} a évolué en ${evoDef.emoji} ${evoDef.name} ! (+${evoDef.bhp} PV max, +${evoDef.bmp} mana max, +${evoDef.batk} att) Ses compétences s'ajoutent au pool.`, '#ffd54f');
  const el=heroElem(p);
  if(el){
    const prey=ELEM_PREY[el];
    log(`✨ Affinité ${ELEM_LABEL[el]} : ${prey? `+25% de dégâts contre les ennemis ${ELEM_LABEL[prey]}.` : `+25% de dégâts quand il attaque en ${ELEM_LABEL[el]} (maîtrise).`}`,'#ffd54f');
  }
}
const xpNext = lvl => 45 + (lvl-1)*40;

/* ---------- 🔄 Changement d'évolution — UNIQUE par héros ----------
   Les bonus PV/mana/att de l'ancienne voie sont RETIRÉS, ceux de la nouvelle
   appliqués (échange propre, pas de cumul). Les compétences de l'ancienne voie
   déjà apprises sont remplacées par celles de la nouvelle, dans l'ordre, avec
   leurs rangs d'amélioration (★) conservés. */
function changeEvolution(m, newE){
  const old=EVOLUTIONS[m.cls].find(x=>x.id===m.evo);
  if(!old || m.evoChanged || newE.id===m.evo) return;
  /* 1. retirer les bonus de l'ancienne voie */
  m.maxhp=Math.max(1, m.maxhp-old.bhp);
  m.hp=clamp(m.hp, 0, m.maxhp);
  m.maxmp=Math.max(1, m.maxmp-old.bmp);
  m.atk-=old.batk;
  /* 2. remplacer les compétences de l'ancienne voie (mêmes rangs ★) */
  const oldIds=old.skills.map(s=>s.id);
  const learned=m.skills.filter(s=>oldIds.includes(s.def.id));
  m.skills=m.skills.filter(s=>!oldIds.includes(s.def.id));
  newE.skills.forEach((d,k)=>{
    if(learned[k]) m.skills.push({def:d, up:learned[k].up, cool:0});
  });
  /* 3. appliquer la nouvelle voie */
  m.evo=newE.id; m.name=newE.name; m.emoji=newE.emoji;
  m.maxhp+=newE.bhp; m.hp=Math.min(m.maxhp, m.hp+newE.bhp);
  m.maxmp+=newE.bmp; m.atk+=newE.batk;
  m.evoChanged=true;                       // un seul changement, pour toujours
  syncMana(); G.mana=Math.min(G.manaMax, G.mana);
  log(`🔄 ${m.emoji} ${m.name} change de voie : il était ${old.emoji} ${old.name},`
    +` il est désormais ${newE.emoji} ${newE.name} ! (bonus échangés, compétences remplacées)`
    +` Changement unique — plus possible désormais.`,'#ce93d8');
  const el=heroElem(m);
  if(el){
    const prey=ELEM_PREY[el];
    log(`✨ Affinité ${ELEM_LABEL[el]} : ${prey? `+25% de dégâts contre les ennemis ${ELEM_LABEL[prey]}.` : `+25% de dégâts quand il attaque en ${ELEM_LABEL[el]} (maîtrise).`}`,'#ffd54f');
  }
}
/* modale de choix de la nouvelle voie (toutes sauf l'actuelle) */
function chooseNewEvolution(m){
  if(!m.evo || m.evoChanged) return;         // voie définitive : plus de changement
  const others=EVOLUTIONS[m.cls].filter(e=>e.id!==m.evo);
  const buttons=others.map(e=>({
    label:`${e.emoji} ${e.name}<span class="sub">${e.desc} • +${e.bhp} PV max, +${e.bmp} mana max, +${e.batk} att — compétences : ${e.skills.map(s=>s.name).join(', ')}</span>`,
    cb:()=>{ changeEvolution(m,e); updateHUD(); showTeamModal(); },
  }));
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  showModal(`<h2>🔄 Changer la voie de ${m.emoji} ${m.name}</h2>
    <p><b>⚠ Changement unique</b> — après celui-ci, la voie sera définitive.
    Les bonus de ${m.name} (ancienne voie) sont échangés contre les nouveaux,
    et ses compétences d'évolution apprises sont remplacées par celles de la
    nouvelle voie <b>à rangs d'amélioration (★) identiques</b>.</p>`, buttons);
}

function hasArtifact(p,id){ return p.artifacts && p.artifacts.some(a=>a.id===id); }
function artifactLvl(p,id){ const a=(p.artifacts||[]).find(x=>x.id===id); return a? (a.lvl||1):0; }
/* ---------- Mana partagé : un seul réservoir pour toute l'équipe ----------
   La capacité du réservoir = somme des réserves de mana max des membres
   (elle grandit avec les niveaux, évolutions, Larmes…). Tous les héros lancent
   leurs sorts depuis ce pool commun. */
function manaMaxOf(){ return G.team.reduce((s,m)=>s+(m.maxmp||0),0); }
function syncMana(){
  G.manaMax=manaMaxOf();
  if(!(G.mana>=0)) G.mana=0;
  if(G.mana>G.manaMax) G.mana=G.manaMax;
}
function weaponMult(){
  const p=G.player;
  let m = 1 + (p.weapon? (p.weapon.pct*wLvlMult(p.weapon))/100 : 0);
  if(p.weapon && p.weapon.spec==='mystique') m*=1+specVal(p.weapon,10)/100;   // arme Mystique (évolutive avec le rang)
  if(hasArtifact(p,'oeil')) m*= 1 + 0.20*artifactLvl(p,'oeil'); // artefact Œil du Chaos
  return m;
}
function weaponFlat(){
  const p=G.player;
  let f = p.weapon? Math.round(p.weapon.flat*wLvlMult(p.weapon)) : 0;
  if(p.weapon && p.weapon.spec==='lourde') f=Math.round(f*(1+specVal(p.weapon,50)/100)); // arme Lourde (évolutive avec le rang)
  return f;
}
const MAXUP = 5; // rangs max d'amélioration par compétence (+25% chacun)
function skillDmg(sk){
  const p=G.player;
  /* 💢 la Rage booste AUSSI les sorts (puissance du buff, non cumulable) */
  return Math.round((sk.def.dmg + p.level*1.6) * (1+0.25*sk.up) * weaponMult()
    * (p.statuses.rage>0? (p.bpow&&p.bpow.rage||1.3) : 1) * (p.statuses.curse>0?0.75:1));
}
function playerAtk(){
  const p=G.player;
  const atk = p.atk + p.level + weaponFlat() + (hasArtifact(p,'griffe')? 8*artifactLvl(p,'griffe') : 0);
  return Math.round(atk * (p.statuses.rage>0? (p.bpow&&p.bpow.rage||1.3) : 1) * (p.statuses.curse>0?0.75:1));
}
/* ---------- Spécialités des attaques (affichées sous l'amélioration) ---------- */
const RANGE_CAP={ mage:5, tank:2, epeiste:3, archer:5 }; // longue portée max par classe
/* portée d'attaque de base selon l'ÉVOLUTION du héros actif :
   🎯 Sniper : tire de très loin (7) • 🤠 Cowboy : doit approcher (3) */
function baseRange(p){
  if(!p) return 2;
  let r;
  if(p.evo==='sniper') r=7;
  else if(p.evo==='cowboy') r=3;
  else r=RANGE_CAP[p.cls]||2;
  /* 🏹 buff de portée (Cri de Guerre du tank) : +0,5 case par niveau de compétence —
     1 case réelle gagnée tous les 2 niveaux (arrondi vers le bas), non cumulable */
  if(p.statuses && p.statuses.rng>0 && p.bpow && p.bpow.rng>0) r+=Math.floor(p.bpow.rng);
  return r;
}
/* 🤝 portée de l'ATTAQUE DE BASE : si un mage ou un archer VIT dans l'équipe, tous
   les héros peuvent frapper aussi loin qu'eux (5 cases) — mais un héros qui n'est
   ni mage ni archer n'a pas leur allonge : -50% de dégâts au-delà de 3 cases
   (atténuation appliquée dans playerMelee). Les sorts ne sont pas concernés. */
function atkRange(p){
  let r=baseRange(p);
  if(G.team && G.team.some(m=>m.hp>0 && (m.cls==='mage' || m.cls==='archer'))) r=Math.max(r,5);
  return r;
}
/* rayon de vision : le 🎯 Sniper voit plus loin (12 cases au lieu de 9) */
function visRadius(p){ return (p && p.evo==='sniper')? 12 : VISR; }
function skillSpec(sk){
  const d=sk.def, cap=baseRange(G.player);
  if((d.range||1)>=cap)                        return `🏹 Longue portée (max ${cap} cases)`;
  if(d.effect==='execute')                     return '💥 Dégâts lourds (x2 si cible affaiblie)';
  if(d.effect==='damage')                      return '⚔ Frappe jusqu\'à 2 ennemis proches';
  if(d.effect==='aoe')                         return '⚔ Attaque de zone : 4 cibles max';
  if(['splash2','multi3'].includes(d.effect))  return '⚔ Attaque de zone';
  if(['slow','root','stun','burn'].includes(d.effect)) return '🕸 Effet de statut';
  if(['shield','rage','heal','cleanse','mana','dodge'].includes(d.effect)) return '💫 Buff / soin du héros';
  if(d.effect==='drain')                       return '🩸 Vol de vie';
  if(d.effect==='pierce')                      return '🎯 Perforante (ignore les résistances)';
  if(d.effect==='multi2')                      return '⚔ Frappe multiple';
  return '⚔ Dégâts ciblés';
}
