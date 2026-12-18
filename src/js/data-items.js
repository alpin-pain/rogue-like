'use strict';
/* ---------- Armes par classe ---------- */
const WEAPON_NAMES = {
  mage:   ['Bâton de Chêne','Bâton Runique','Bâton des Braises','Sceptre d\'Abyss','Bâton du Néant','Canne du Chaos'],
  tank:   ['Marteau Rouillé','Hache de Guerre','Marteau du Bastion','Fléau du Mont','Broie-Chaoses','Poing du Jugement'],
  epeiste:['Épée Usée','Lame d\'Acier','Épée du Crépuscule','Rapière du Vent','Lame du Vengeur','Mille-Lames'],
  archer: ['Arc de Chasse','Arc Long','Arc du Faucon','Arbalète de Guerre','Arc du Crépuscule','Arc du Chaos'],
};
function genWeapon(f, cls){
  const idx = clamp(Math.floor(f/27), 0, 5); // 6 paliers répartis sur 150 étages
  let name = WEAPON_NAMES[cls][idx];
  const avgHP = 25*(1+f*0.5);
  let flat = Math.min(Math.round(3 + f*0.42), Math.round(avgHP*0.45)); // jamais de one-shot
  let pct  = Math.min(Math.round(25 + f*0.85), 160);
  let epic = Math.random()<0.18;
  if (epic){ name = '✦ '+name; flat=Math.round(flat*1.25); pct=Math.round(pct*1.2); }
  const spec = choice(WEAPON_SPECS);
  return {name, flat, pct, epic, floor:f, spec:spec.id, cls, lvl:1};
}

/* ---------- FUSION : 2 exemplaires identiques (même niveau) → niveau +1 ----------
   MAXFUSE = niveau maximum d'un artefact ou d'une arme : effet ×8 au sommet.
   Armes : chaque niveau au-dessus de 1 augmente att et % sorts de +20% (×2,4 au niv 8). */
const MAXFUSE = 8;
function wLvlMult(w){ return w? 1 + 0.2*((w.lvl||1)-1) : 1; }
function lvlTag(l){ return `(niv ${l||1}/${MAXFUSE})`; }
/* rang d'une arme (1 à 8) : affichage étoilé */
function wRankTag(w){ const L=w? (w.lvl||1) : 1; return `rang ${L}/${MAXFUSE} ${'★'.repeat(L)}${'☆'.repeat(MAXFUSE-L)}`; }
/* ---------- Effets des spécialités : ÉVOLUTIFS avec le rang de l'arme ----------
   Comme l'attaque et le bonus sorts, l'effet monte de +20% par rang au-dessus
   du rang 1 (rang 8 = ×2,4). `weaponSpecDesc` affiche le pourcentage réel. */
function specVal(w, base){ return base*wLvlMult(w); }
function weaponSpecDesc(w){
  const ws=weaponSpecOf(w); if(!ws) return '';
  switch(ws.id){
    case 'vampirique':  return `vole ${Math.round(specVal(w,10))}% des dégâts infligés en PV`;
    case 'brulante':    return `enflamme la cible au corps à corps (${Math.round(specVal(w,2))} tours)`;
    case 'lourde':      return `+${Math.round(specVal(w,50))}% de bonus d'attaque de base supplémentaires`;
    case 'mystique':    return `+${Math.round(specVal(w,10))}% dégâts des compétences`;
    case 'protectrice': return `-${Math.round(specVal(w,10))}% dégâts subis`;
  }
  return ws.desc;
}
function weaponStatLine(w){
  const lm=wLvlMult(w), ws=weaponSpecOf(w);
  return `+${Math.round(w.flat*lm)} att • +${Math.round(w.pct*lm)}% sorts • RANG ${w.lvl||1}/${MAXFUSE} • ${ws? ws.emoji+' '+ws.name+' : '+weaponSpecDesc(w) : ''}`;
}

/* ---------- Spécialités d'armes (une par arme générée) ---------- */
const WEAPON_SPECS = [
  {id:'vampirique',  name:'Vampirique',   emoji:'🩸', desc:'vole 10% des dégâts infligés en PV'},
  {id:'brulante',    name:'Brûlante',     emoji:'🔥', desc:'enflamme la cible au corps à corps (2t)'},
  {id:'lourde',      name:'Lourde',       emoji:'⚖️', desc:'+50% de bonus d\'attaque de base supplémentaires'},
  {id:'mystique',    name:'Mystique',     emoji:'🔮', desc:'+10% dégâts des compétences'},
  {id:'protectrice', name:'Protectrice',  emoji:'🛡️', desc:'-10% dégâts subis'},
];
function weaponSpecOf(w){ return w? WEAPON_SPECS.find(s=>s.id===w.spec) : null; }

/* ---------- Artefacts (butin à équiper, 2 emplacements par héros) ----------
   Chaque artefact a un NIVEAU (1 à 8) : l'effet est multiplié par le niveau.
   Deux exemplaires identiques de même niveau, dans le sac → fusion niveau +1. */
const ARTIFACTS = [
  {id:'coeur',  name:'Cœur de Titan',       emoji:'❤️', desc:'+40 PV max par niveau'},
  {id:'larme',  name:'Larme de Sorcier',    emoji:'💙', desc:'+25 mana max par niveau'},
  {id:'griffe', name:'Griffe Affûtée',      emoji:'🐾', desc:'+8 attaque de base par niveau'},
  {id:'oeil',   name:'Œil du Chaos',        emoji:'👁️', desc:'+20% dégâts des compétences par niveau'},
  {id:'coupe',  name:'Coupe-Sang',          emoji:'🗡️', desc:'vole 12% des dégâts infligés en PV, par niveau'},
  {id:'pierre', name:'Pierre d\'Endurance', emoji:'🪨', desc:'-15% dégâts subis par niveau (max -70%)'},
  {id:'plume',  name:'Plume de Célérité',   emoji:'🪶', desc:'+1 mana par tour, par niveau'},
  {id:'etoile', name:'Étoile du Matin',     emoji:'⭐', desc:'+1 PV de régénération naturelle, par niveau'},
];
const ARTIFACT_SLOTS = 2;
function artifactEffect(a, lvl){
  switch(a.id){
    case 'coeur':  return `+${40*lvl} PV max`;
    case 'larme':  return `+${25*lvl} mana max`;
    case 'griffe': return `+${8*lvl} attaque de base`;
    case 'oeil':   return `+${20*lvl}% dégâts des compétences`;
    case 'coupe':  return `vole ${12*lvl}% des dégâts infligés en PV`;
    case 'pierre': return `-${Math.min(70,15*lvl)}% dégâts subis`;
    case 'plume':  return `+${lvl} mana par tour`;
    case 'etoile': return `+${lvl} PV de régénération naturelle`;
  }
  return a.desc;
}

/* ---------- Ingrédients de potion (butin des monstres) ---------- */
const INGREDIENTS = {
  herbe:   {name:'Herbe de Lumière',   emoji:'🌿'},
  champi:  {name:'Champignon des Ombres', emoji:'🍄'},
  larmeG:  {name:'Larme de Glace',     emoji:'❄️'},
  cendre:  {name:'Cendre Démoniaque',  emoji:'🔥'},
  os:      {name:'Os Millénaire',      emoji:'🦴'},
  essence: {name:'Essence d\'Étoile',  emoji:'✨'},
};
/* chances relatives de drop */
const ING_WEIGHTS = { herbe:30, champi:22, larmeG:18, cendre:15, os:10, essence:5 };

/* ---------- Recettes de potion ---------- */
const RECIPES = [
  {id:'soin',     name:'Potion de Soin',    emoji:'🧪', ing:{herbe:2},                desc:'restaure 35% des PV max du héros actif'},
  {id:'mana',     name:'Potion de Mana',    emoji:'💙', ing:{larmeG:2},               desc:'restaure 50% du mana max du héros actif'},
  {id:'purifie',  name:'Élixir Purifiant',  emoji:'✨', ing:{herbe:1, champi:1},      desc:'retire poison, brûlure et malédiction, soigne 10% des PV'},
  {id:'force',    name:'Philtre de Furie',  emoji:'💢', ing:{cendre:1, os:1},         desc:'+30% dégâts pendant 3 tours'},
  {id:'bouclier', name:'Breuvage du Bastion', emoji:'🛡️', ing:{os:1, essence:1},     desc:'-50% dégâts subis pendant 3 tours'},
  {id:'revive',   name:'Potion de Résurrection', emoji:'🕯️', ing:{herbe:1, champi:1, larmeG:1, cendre:1, os:1, essence:1},
    desc:'réanime un héros tombé (50% PV) — une utilisation tous les 5 étages (il faut 1 de CHAQUE ingrédient)'},
];
