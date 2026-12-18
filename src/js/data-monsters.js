'use strict';
/* ---------- Monstres ---------- */
const MONSTERS = {
  goblin:     {name:'Goblin',              emoji:'👺', hp:20,  atk:4,  xp:12,  nat:'terre',  melee:true,  ranged:false, ability:'Coup double (30%)'},
  orc:        {name:'Orc',                 emoji:'👹', hp:38,  atk:7,  xp:18,  nat:'terre',  melee:true,  ranged:false, ability:'Charge furieuse (x2 / 3t)'},
  squelette:  {name:'Squelette',           emoji:'💀', hp:32,  atk:6,  xp:20,  nat:'noire',  melee:true,  ranged:true, rtype:'normal', ability:'Réanimation (1x, 40% PV)'},
  dragon:     {name:'Dragon',              emoji:'🐉', hp:65,  atk:10, xp:35,  nat:'feu',    melee:true,  ranged:true, rtype:'feu',    ability:'Souffle brûlant'},
  liche:      {name:'Liche',               emoji:'☠️', hp:48,  atk:11, xp:40,  nat:'noire',  melee:false, ranged:true, rtype:'noire',  ability:'Drain de vie & invocation'},
  chevalier:  {name:'Chevalier Squelette', emoji:'🦴', hp:75,  atk:9,  xp:32,  nat:'noire',  melee:true,  ranged:false, ability:'Garde d\'os (bouclier)'},
  demon:      {name:'Démon',               emoji:'😈', hp:58,  atk:12, xp:45,  nat:'noire',  melee:true,  ranged:true, rtype:'noire',  ability:'Malédiction (-25% dégâts, 3t)'},
  granddemon: {name:'Grand Démon',         emoji:'👿', hp:115, atk:16, xp:75,  nat:'noire',  melee:true,  ranged:true, rtype:'noire',  ability:'Aura infernale (zone)'},
  roidemon:   {name:'Roi Démon',           emoji:'👑', hp:140, atk:20, xp:110, nat:'noire',  melee:true,  ranged:true, rtype:'noire',  ability:'Nova du chaos & soin'},
  fragment:   {name:'Fragment du Chaos',   emoji:'🔮', hp:130, atk:12, xp:220, nat:'noire',  melee:true,  ranged:true, rtype:'noire',  ability:'Éclat du chaos, régénération'},
  chaosgod:   {name:'Dieu du Chaos',       emoji:'🌌', hp:380, atk:13, xp:9999,nat:'esprit', melee:true,  ranged:true, rtype:'noire',  ability:'Toutes les capacités, portée 5'},
};

/* Quel type de monstre peut apparaître par étage (un seul type par étage)
   Progression compressée sur 150 étages (au lieu de 250) */
function floorPool(f){
  if (f<=0)   return [];
  if (f<6)    return ['goblin'];
  if (f<18)   return ['orc'];
  if (f<30)   return ['orc','goblin'];
  if (f<60)   return ['orc','goblin','dragon','squelette'];
  if (f<90)   return ['orc','goblin','dragon','squelette','liche','chevalier'];
  if (f<120)  return ['orc','goblin','dragon','squelette','liche','chevalier','demon'];
  if (f<144)  return ['orc','goblin','dragon','squelette','liche','chevalier','demon','granddemon'];
  if (f<150)  return ['roidemon'];
  return [];
}
