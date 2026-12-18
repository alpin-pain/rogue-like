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
  /* ---- Lot 22 : natures jusque-là absentes (eau, air, lumière) et nouveaux
     comportements. `atype` = type des coups au corps à corps (sinon règle historique
     de monsterMeleeAttack) ; `floors` = [premier, dernier] étage d'apparition. ---- */
  gelee:      {name:'Gelée des marais',    emoji:'🫧', hp:26,  atk:2,  xp:14,  nat:'eau',    melee:true,  ranged:false, atype:'eau',    floors:[6,30],    ability:'Division à la mort (2 petites gelées)'},
  diablotin:  {name:'Diablotin incendiaire',emoji:'🔥',hp:22,  atk:3,  xp:16,  nat:'feu',    melee:true,  ranged:false, atype:'feu',    floors:[12,60],   ability:'Explose à sa mort (feu + brûlure, 1 case)'},
  harpie:     {name:'Harpie',              emoji:'🦅', hp:30,  atk:3,  xp:20,  nat:'air',    melee:true,  ranged:true, rtype:'air',    atype:'air',    floors:[18,60],   ability:'Harcèlement : recule et tire de loin'},
  golem:      {name:'Golem de pierre',     emoji:'🗿', hp:95,  atk:4,  xp:34,  nat:'terre',  melee:true,  ranged:false, atype:'terre',  floors:[30,90],   ability:'Peau de pierre (-50% dégâts normaux), lent, coup étourdissant'},
  sirene:     {name:'Sirène des abysses',  emoji:'🧜', hp:50,  atk:5,  xp:38,  nat:'eau',    melee:true,  ranged:true, rtype:'eau',    atype:'eau',    floors:[45,120],  ability:'Chant : attire le héros de 2 cases'},
  spectre:    {name:'Spectre',             emoji:'👻', hp:40,  atk:5,  xp:40,  nat:'esprit', melee:true,  ranged:true, rtype:'esprit', atype:'esprit', floors:[60,120],  ability:'Siphon d\'âme (-20 mana), esquive 25% des coups normaux'},
  seraphin:   {name:'Séraphin déchu',      emoji:'😇', hp:85,  atk:7,  xp:60,  nat:'lumiere',melee:true,  ranged:true, rtype:'lumiere',atype:'lumiere',floors:[90,143],  ability:'Soigne les monstres proches (10% PV)'},
  hydre:      {name:'Hydre',               emoji:'🐍', hp:160, atk:8,  xp:100, nat:'eau',    melee:true,  ranged:false, atype:'eau',    floors:[120,149], ability:'Deux attaques par tour, régénère sauf si elle brûle'},
};
/* petite gelée issue d'une division : mêmes données que la gelée, nom et taille propres */
const GELEE_SPLIT_HP=0.4;

/* Quel type de monstre peut apparaître par étage (un seul type par étage)
   Progression compressée sur 150 étages (au lieu de 250) */
function basePool(f){
  if (f<=0)   return [];
  if (f<6)    return ['goblin'];
  if (f<18)   return ['orc'];
  if (f<30)   return ['orc','goblin'];
  if (f<50)   return ['orc','goblin','dragon','squelette'];                // 👺 les petits s'arrêtent à 49
  if (f<60)   return ['dragon','squelette'];
  if (f<90)   return ['dragon','squelette','liche','chevalier'];
  if (f<100)  return ['dragon','squelette','liche','chevalier','demon'];   // 🐉☠️🦴 disparaissent à 100
  if (f<120)  return ['squelette','demon'];
  if (f<144)  return ['squelette','demon','granddemon'];
  if (f<150)  return ['roidemon'];
  return [];
}
/* + les monstres à fenêtre d'étages (champ `floors`) */
function floorPool(f){
  const pool=basePool(f);
  for(const k in MONSTERS){
    const r=MONSTERS[k].floors;
    if(r && f>=r[0] && f<=r[1]) pool.push(k);
  }
  return pool;
}
