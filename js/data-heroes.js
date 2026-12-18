'use strict';
/* ---------- Types de dégâts ---------- */
const TYPE_INFO = {
  normal :{name:'Normal',        color:'#cfcfcf'},
  feu    :{name:'Feu',           color:'#ff7043'},
  eau    :{name:'Eau',           color:'#4fc3f7'},
  terre  :{name:'Terre',         color:'#bcaaa4'},
  air    :{name:'Air',           color:'#a5d6a7'},
  noire  :{name:'Magie noire',   color:'#ba68c8'},
  lumiere:{name:'Lumière',       color:'#ffd54f'},
  esprit :{name:'Magie des esprits', color:'#80cbc4'},
};
/* Table d'efficacité : type d'ATTAQUE -> nature du DÉFENSEUR */
const CHART = {
  feu    :{ air:1.5, eau:0.6 },
  eau    :{ feu:1.5, terre:0.6 },
  air    :{ terre:1.5, eau:0.6 },
  terre  :{ eau:1.5, air:0.6 },
  noire  :{ lumiere:1.5, esprit:0.75 },
  lumiere:{ noire:1.5 },
  esprit :{ noire:1.5, lumiere:0.75 },
  normal :{},
};
const typeMult = (atk,nat) => (CHART[atk] && CHART[atk][nat]) || 1;

/* ---------- Affinités des évolutions élémentaires (cycle + maîtrise) ----------
   Lumière & Esprit → +25% contre les Ténèbres ; Vent → +25% contre la Terre
   (gobelins/orcs) ; Eau → +25% contre le Feu (dragons). Feu, Terre et Ténèbres,
   dont la « proie » n'existe pas dans le bestiaire, reçoivent la MAÎTRISE :
   +25% quand ils attaquent avec leur propre élément. */
const EVO_ELEM = {
  mfeu:'feu', mvent:'air', mterre:'terre', mlum:'lumiere', mtenebres:'noire', mesprit:'esprit',
  tfeu:'feu',  teau:'eau',  tvent:'air',   tlum:'lumiere', ttenebres:'noire', tesprit:'esprit',
  efeu:'feu',  eeau:'eau',  event:'air',   elum:'lumiere', etenebres:'noire', eesprit:'esprit',
  afeu:'feu',  aeau:'eau',  avent:'air',   aterre:'terre', alum:'lumiere',    atenebres:'noire', aesprit:'esprit',
};
const ELEM_PREY = { lumiere:'noire', esprit:'noire', air:'terre', eau:'feu' };
const ELEM_LABEL = { feu:'Feu', air:'Vent', terre:'Terre', eau:'Eau', lumiere:'Lumière', noire:'Ténèbres', esprit:'Esprits' };
const heroElem = p => (p && p.evo)? (EVO_ELEM[p.evo]||null) : null;
function elemBonus(p, nat, atkType){
  const el=heroElem(p); if(!el) return 1;
  if(ELEM_PREY[el]===nat) return 1.25;                    // avantage du cycle
  if(!ELEM_PREY[el] && atkType===el) return 1.25;         // maîtrise (feu, terre, ténèbres)
  return 1;
}

/* ---------- Classes ---------- */
const CLASSES = {
  mage:   { name:'Mage',    emoji:'🧙', hp:70,  mp:60, hpG:12, mpG:8, atk:6,
            desc:"Fragile mais dévastateur à distance. Vastes réserves de mana." },
  tank:   { name:'Tank',    emoji:'🛡️', hp:165, mp:25, hpG:20, mpG:4, atk:8,
            desc:"Muraille vivante. Frappes lourdes et sorts défensifs. Très peu de mana." },
  epeiste:{ name:'Épeiste', emoji:'⚔️', hp:100, mp:40, hpG:14, mpG:6, atk:10,
            desc:"Bretteur équilibré : dégâts rapides au corps à corps, esquive et lame de vent. Passif : vole 10% des dégâts, uniquement à la mise à mort de l'ennemi." },
  archer: { name:'Archer',  emoji:'🏹', hp:85,  mp:50, hpG:12, mpG:7, atk:8,
            desc:"Maître du combat à distance (flèches jusqu'à 6 cases) et de l'esquive. Passif : régénère 1 mana par tour supplémentaire." },
};

/* ---------- Compétences (la 1re est acquise dès le niveau 1) ---------- */
const SKILLS = {
  mage: [
    {id:'m1', name:'Boule de Feu',        type:'feu',     mana:8,  range:4, dmg:15, effect:'damage',     desc:'Projette une sphère ardente.'},
    {id:'m2', name:'Jet d\'Eau',          type:'eau',     mana:10, range:5, dmg:16, effect:'slow',      desc:'Longue portée : gèle partiellement la cible (lenteur 2t).'},
    {id:'m3', name:'Rafale Tranchante',   type:'air',     mana:12, range:3, dmg:13, effect:'splash2',   desc:'Frappe les 4 ennemis les plus proches (+50 % dégâts).'},
    {id:'m4', name:'Prison de Terre',     type:'terre',   mana:13, range:3, dmg:12, effect:'root',      desc:'Immobilise la cible 2t.'},
    {id:'m5', name:'Siphon d\'Âme',       type:'noire',   mana:16, range:3, dmg:22, effect:'drain',     desc:'Vole 50% des dégâts en PV.'},
    {id:'m6', name:'Lumière Sacrée',      type:'lumiere', mana:12, range:5, dmg:15, effect:'holy',      desc:'Longue portée. x2 contre les morts-vivants.'},
    {id:'m7', name:'Écho des Esprits',    type:'esprit',  mana:18, range:3, dmg:13, effect:'aoe',       desc:'Frappe tous les ennemis à ≤3 cases.'},
  ],
  tank: [
    {id:'t1', name:'Frappe de Bouclier',  type:'terre',   mana:6,  range:1, dmg:12, effect:'stun',      desc:'Étourdit la cible 1 tour.'},
    {id:'t2', name:'Mur de Pierre',       type:'terre',   mana:10, range:0, dmg:0,  effect:'shield',    desc:'-60% dégâts subis pendant 6t.'},
    {id:'t3', name:'Onde de Choc',        type:'air',     mana:12, range:2, dmg:13, effect:'aoe',       desc:'Longue portée du tank (2 cases) : frappe tous les ennemis à ≤2 cases.'},
    {id:'t4', name:'Vague Réconfortante', type:'eau',     mana:12, range:0, dmg:0,  effect:'heal',      desc:'Restaure 22% des PV max.'},
    {id:'t5', name:'Colère Tellurique',   type:'terre',   mana:16, range:1, dmg:24, effect:'damage',    desc:'Frappe tellurique dévastatrice.'},
    {id:'t6', name:'Sanctification',      type:'lumiere', mana:14, range:0, dmg:0,  effect:'cleanse',   desc:'Soigne 12% et purifie brûlure/malédiction.'},
    {id:'t7', name:'Cri de Guerre',       type:'esprit',  mana:8,  range:0, dmg:0,  effect:'rage',      desc:'+50% dégâts (6t) ; 🏹 +0,5 portée d\'attaque par niveau aux coéquipiers (6t).'},
    {id:'t8', name:'Gardien du Bastion',  type:'terre',   mana:14, range:0, dmg:0,  effect:'guard',     desc:'Pendant 3 tours, le tank encaisse les dégâts à la place des autres héros.'},
  ],
  epeiste: [
    {id:'e1', name:'Fente Rapide',        type:'normal',  mana:6,  range:1, dmg:9,  effect:'multi2',    desc:'Deux estocs fulgurents.'},
    {id:'e2', name:'Lame de Vent',        type:'air',     mana:8,  range:3, dmg:15, effect:'damage',    desc:'Longue portée (3 cases) pour un corps à corps.'},
    {id:'e3', name:'Danse des Lames',     type:'normal',  mana:14, range:1, dmg:9,  effect:'multi3',    desc:'Trois frappes en tourbillon.'},
    {id:'e4', name:'Lame Ardente',        type:'feu',     mana:12, range:1, dmg:18, effect:'burn',      desc:'Enflamme la cible (brûlure 3t).'},
    {id:'e5', name:'Riposte du Faucon',   type:'air',     mana:10, range:1, dmg:16, effect:'dodge',     cd:3, desc:'Frappe et esquive le prochain coup (recharge 3t).'},
    {id:'e6', name:'Frappe des Esprits',  type:'esprit',  mana:16, range:1, dmg:21, effect:'pierce',    desc:'Ignore les affinités élémentaires.'},
    {id:'e7', name:'Exécution',           type:'noire',   mana:20, range:1, dmg:24, effect:'execute',   desc:'x2 si la cible est sous 30% PV, vole 25% en PV.'},
  ],
  archer: [
    {id:'a1', name:'Tir à l\'Arc',        type:'normal',  mana:3,  range:4, dmg:12, effect:'damage',    desc:'Flèche rapide et peu coûteuse.'},
    {id:'a2', name:'Flèche Perforante',   type:'normal',  mana:10, range:4, dmg:16, effect:'pierce',    desc:'Ignore les résistances élémentaires.'},
    {id:'a3', name:'Volée',               type:'normal',  mana:16, range:3, dmg:11, effect:'aoe',       desc:'Pluie de flèches sur tous les ennemis à ≤3 cases.'},
    {id:'a4', name:'Jet Précis',          type:'air',     mana:10, range:5, dmg:18, effect:'damage',    desc:'Flèche longue portée (5 cases).'},
    {id:'a5', name:'Flèche Barbelée',     type:'normal',  mana:12, range:4, dmg:14, effect:'slow',      desc:'Entrave la cible (lenteur 2t).'},
    {id:'a6', name:'Esquive du Chasseur', type:'air',     mana:8,  range:3, dmg:12, effect:'dodge',     desc:'Tire et esquive le prochain coup.'},
    {id:'a7', name:'Tir Mortel',          type:'noire',   mana:18, range:4, dmg:22, effect:'execute',   desc:'x2 si la cible est sous 30% PV.'},
  ],
};

/* ---------- Évolutions de classe (1 par personnage, après 2 Fragments vaincus) ----------
   Chaque évolution AJOUTE ses compétences au pool apprenable du personnage et donne un
   bonus de stats (bhp/bmp/batk) appliqué une seule fois. */
const EVOLUTIONS = {
  mage: [
    {id:'necro',    name:'Nécromancien',       emoji:'☠️', bhp:15, bmp:10, batk:0, desc:'Maître des âmes volées.',
      skills:[
        {id:'mn1', name:'Drain d\'Essence',    type:'noire',   mana:14, range:3, dmg:20, effect:'drain',   desc:'Vole 50% des dégâts en PV.'},
        {id:'mn2', name:'Nova d\'Âmes',        type:'noire',   mana:20, range:3, dmg:15, effect:'aoe',     desc:'Explosion d\'âmes en zone.'},
        {id:'mn3', name:'Verdict du Tombeau',  type:'noire',   mana:22, range:3, dmg:26, effect:'execute', desc:'x2 si la cible est sous 30% PV.'},
        {id:'mn4', name:'Levée des Morts',     type:'noire',   mana:24, range:0, dmg:0,  effect:'raise',   cd:6, desc:'Ressuscite le dernier ennemi vaincu : il combat pour vous (2 sbires max, 15 tours).'}]},
    {id:'soigneur', name:'Soigneur',           emoji:'💛', bhp:20, bmp:15, batk:0, desc:'Garde-fou de l\'équipe.',
      skills:[
        {id:'ms1', name:'Source de Vie',       type:'lumiere', mana:14, range:0, dmg:35, effect:'heal',    desc:'Restaure 35% des PV max.'},
        {id:'ms2', name:'Purification',        type:'lumiere', mana:12, range:0, dmg:0,  effect:'cleanse', desc:'Soigne 12% et purifie brûlure/malédiction.'},
        {id:'ms3', name:'Bouclier de Lumière', type:'lumiere', mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'}]},
    {id:'buffer',   name:'Maître des Auras',   emoji:'🌟', bhp:10, bmp:20, batk:0, desc:'Buffeur : amplifie ses alliés… et lui-même.',
      skills:[
        {id:'mb1', name:'Hymne Guerrière',     type:'esprit',  mana:10, range:0, dmg:0,  effect:'rage',    desc:'+30% dégâts pendant 3t.'},
        {id:'mb2', name:'Bouclier Spirituel',  type:'esprit',  mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'},
        {id:'mb3', name:'Vague de Mana',       type:'esprit',  mana:6,  range:0, dmg:30, effect:'mana',    desc:'Restaure 30 points de mana.'}]},
    {id:'lourd',    name:'Mage Lourd',         emoji:'🗿', bhp:40, bmp:5,  batk:2, desc:'Artillerie tellurique et blindée.',
      skills:[
        {id:'ml1', name:'Météore',             type:'terre',   mana:26, range:3, dmg:34, effect:'aoe',     desc:'Chute de météore en zone.'},
        {id:'ml2', name:'Écrasement',          type:'terre',   mana:16, range:3, dmg:24, effect:'stun',    desc:'Étourdit la cible 1t.'},
        {id:'ml3', name:'Peau de Roche',       type:'terre',   mana:10, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'}]},
    {id:'mfeu',     name:'Mage de Feu',        emoji:'🔥', bhp:0,  bmp:10, batk:0, desc:'Spécialiste de la fournaise.',
      skills:[
        {id:'mf1', name:'Fournaise',           type:'feu',     mana:22, range:3, dmg:20, effect:'aoe',     desc:'Fournaise en zone.'},
        {id:'mf2', name:'Trait Incandescent',  type:'feu',     mana:12, range:4, dmg:22, effect:'burn',    desc:'Enflamme la cible (3t).'},
        {id:'mf3', name:'Immolation',          type:'feu',     mana:16, range:3, dmg:16, effect:'splash2', desc:'Frappe les 4 ennemis les plus proches (+50 % dégâts).'}]},
    {id:'mvent',    name:'Mage de Vent',       emoji:'🌪️', bhp:0,  bmp:10, batk:0, desc:'Tempête et foudre.',
      skills:[
        {id:'mv1', name:'Cyclone',             type:'air',     mana:20, range:3, dmg:17, effect:'aoe',     desc:'Cyclone en zone.'},
        {id:'mv2', name:'Foudre',              type:'air',     mana:18, range:5, dmg:30, effect:'pierce',  desc:'Longue portée. Fulgure, ignore les résistances.'},
        {id:'mv3', name:'Brise Létale',        type:'air',     mana:14, range:4, dmg:18, effect:'slow',    desc:'Lenteur 2t.'}]},
    {id:'mterre',   name:'Mage de Terre',      emoji:'🪨', bhp:15, bmp:0,  batk:0, desc:'Contrôle tellurique.',
      skills:[
        {id:'mt1', name:'Éruption',            type:'terre',   mana:20, range:3, dmg:18, effect:'aoe',     desc:'Éruption en zone.'},
        {id:'mt2', name:'Empalage',            type:'terre',   mana:14, range:3, dmg:22, effect:'root',    desc:'Immobilise 2t.'},
        {id:'mt3', name:'Fracture',            type:'terre',   mana:16, range:3, dmg:20, effect:'stun',    desc:'Étourdit 1t.'}]},
    {id:'mlum',     name:'Mage de Lumière',    emoji:'✨', bhp:0,  bmp:15, batk:0, desc:'Lumière sacrée et soins.',
      skills:[
        {id:'mli1',name:'Colonne Sacrée',      type:'lumiere', mana:16, range:5, dmg:24, effect:'holy',    desc:'Longue portée. x2 contre les morts-vivants.'},
        {id:'mli2',name:'Aube Guérisseuse',    type:'lumiere', mana:14, range:0, dmg:25, effect:'heal',    desc:'Restaure 22% des PV max.'},
        {id:'mli3',name:'Jugement Céleste',    type:'lumiere', mana:20, range:5, dmg:26, effect:'execute', desc:'Longue portée. x2 si la cible est sous 30% PV.'}]},
    {id:'mtenebres',name:'Mage des Ténèbres',  emoji:'🌑', bhp:0,  bmp:15, batk:0, desc:'Puissance interdite.',
      skills:[
        {id:'mte1',name:'Étreinte Noire',      type:'noire',   mana:14, range:3, dmg:20, effect:'drain',   desc:'Vole 50% des dégâts en PV.'},
        {id:'mte2',name:'Éclipse',             type:'noire',   mana:22, range:3, dmg:19, effect:'aoe',     desc:'Éclipse en zone.'},
        {id:'mte3',name:'Verdict Sombre',      type:'noire',   mana:20, range:3, dmg:25, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
    {id:'mesprit',  name:'Mage des Esprits',   emoji:'👁️', bhp:0,  bmp:15, batk:0, desc:'Communion avec les âmes.',
      skills:[
        {id:'mes1',name:'Communion',           type:'esprit',  mana:20, range:3, dmg:16, effect:'aoe',     desc:'Onde spirituelle en zone.'},
        {id:'mes2',name:'Blessure Fantôme',    type:'esprit',  mana:16, range:4, dmg:26, effect:'pierce',  desc:'Ignore les résistances.'},
        {id:'mes3',name:'Murmures Glacés',     type:'esprit',  mana:12, range:4, dmg:16, effect:'slow',    desc:'Lenteur 2t.'}]},
  ],
  tank: [
    {id:'tfeu',     name:'Tank de Feu',        emoji:'🔥', bhp:30, bmp:0,  batk:2, desc:'Bouclier en fusion.',
      skills:[
        {id:'tf1', name:'Explosion Pyrique',   type:'feu',     mana:16, range:1, dmg:16, effect:'aoe',     desc:'Explosion sur les ennemis adjacents.'},
        {id:'tf2', name:'Frappe Volcanique',   type:'feu',     mana:12, range:1, dmg:20, effect:'burn',    desc:'Enflamme la cible (3t).'},
        {id:'tf3', name:'Armure en Fusion',    type:'feu',     mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'}]},
    {id:'teau',     name:'Tank d\'Eau',        emoji:'💧', bhp:35, bmp:0,  batk:0, desc:'Marée infranchissable.',
      skills:[
        {id:'ta1', name:'Poing de Marée',      type:'eau',     mana:12, range:1, dmg:18, effect:'slow',    desc:'Lenteur 2t.'},
        {id:'ta2', name:'Marée Reposante',     type:'eau',     mana:14, range:0, dmg:30, effect:'heal',    desc:'Restaure 22% des PV max.'},
        {id:'ta3', name:'Carapace de Glace',   type:'eau',     mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'}]},
    {id:'tvent',    name:'Tank de Vent',       emoji:'🌪️', bhp:20, bmp:0,  batk:1, desc:'Rempart ouragan.',
      skills:[
        {id:'tv1', name:'Tornade',             type:'air',     mana:16, range:1, dmg:15, effect:'aoe',     desc:'Tornade sur les ennemis adjacents.'},
        {id:'tv2', name:'Coup de Tempête',     type:'air',     mana:14, range:1, dmg:19, effect:'stun',    desc:'Étourdit 1t.'},
        {id:'tv3', name:'Ouragan Défensif',    type:'air',     mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'}]},
    {id:'tlum',     name:'Tank de Lumière',    emoji:'✨', bhp:25, bmp:8,  batk:0, desc:'Bastion sacré.',
      skills:[
        {id:'tl1', name:'Bastion Sacré',       type:'lumiere', mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'},
        {id:'tl2', name:'Lumière Vengeresse',  type:'lumiere', mana:14, range:1, dmg:18, effect:'holy',    desc:'x2 contre les morts-vivants.'},
        {id:'tl3', name:'Onde Purificatrice',  type:'lumiere', mana:14, range:0, dmg:0,  effect:'cleanse', desc:'Soigne 12% et purifie.'}]},
    {id:'ttenebres',name:'Tank des Ténèbres',  emoji:'🌑', bhp:30, bmp:0,  batk:2, desc:'Gardien du vide.',
      skills:[
        {id:'tt1', name:'Drain du Gardien',    type:'noire',   mana:14, range:1, dmg:17, effect:'drain',   desc:'Vole 50% des dégâts en PV.'},
        {id:'tt2', name:'Murmure Obscur',      type:'noire',   mana:16, range:1, dmg:14, effect:'aoe',     desc:'Ombre sur les ennemis adjacents.'},
        {id:'tt3', name:'Caresse de l\'Ombre', type:'noire',   mana:18, range:1, dmg:22, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
    {id:'tesprit',  name:'Tank des Esprits',   emoji:'👁️', bhp:25, bmp:8,  batk:0, desc:'Ancre des âmes.',
      skills:[
        {id:'ts1', name:'Fracas Spectral',     type:'esprit',  mana:16, range:1, dmg:14, effect:'aoe',     desc:'Onde sur les ennemis adjacents.'},
        {id:'ts2', name:'Ancre Spirituelle',   type:'esprit',  mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'},
        {id:'ts3', name:'Vengeance des Âmes',  type:'esprit',  mana:16, range:1, dmg:18, effect:'drain',   desc:'Vole 50% des dégâts en PV.'}]},
  ],
  epeiste: [
    {id:'efeu',     name:'Épeiste de Feu',     emoji:'🔥', bhp:0,  bmp:0,  batk:3, desc:'Lames ardentes.',
      skills:[
        {id:'ef1', name:'Lance de Braise',     type:'feu',     mana:12, range:3, dmg:19, effect:'burn',    desc:'Longue portée (3). Enflamme la cible (3t).'},
        {id:'ef2', name:'Danse Infernale',     type:'feu',     mana:18, range:1, dmg:11, effect:'multi3',  desc:'Trois frappes ardentes.'},
        {id:'ef3', name:'Crochet Ardent',      type:'feu',     mana:14, range:1, dmg:22, effect:'burn',    desc:'Enflamme la cible (3t).'}]},
    {id:'eeau',     name:'Épeiste d\'Eau',     emoji:'💧', bhp:15, bmp:0,  batk:0, desc:'Fluide et insaisissable.',
      skills:[
        {id:'ee1', name:'Piqûre de Marée',     type:'eau',     mana:12, range:1, dmg:18, effect:'slow',    desc:'Lenteur 2t.'},
        {id:'ee2', name:'Parade Liquide',      type:'eau',     mana:10, range:2, dmg:14, effect:'dodge',   desc:'Frappe et esquive le prochain coup.'},
        {id:'ee3', name:'Torrent d\'Acier',    type:'eau',     mana:14, range:1, dmg:12, effect:'multi2',  desc:'Deux estocs liquides.'}]},
    {id:'event',    name:'Épeiste de Vent',    emoji:'🌪️', bhp:0,  bmp:0,  batk:2, desc:'Plus vite que le vent.',
      skills:[
        {id:'ev1', name:'Tornade de Lames',    type:'air',     mana:18, range:1, dmg:11, effect:'multi3',  desc:'Trois frappes en tourbillon.'},
        {id:'ev2', name:'Foulée du Vent',      type:'air',     mana:10, range:2, dmg:14, effect:'dodge',   desc:'Frappe et esquive le prochain coup.'},
        {id:'ev3', name:'Coupe-Cyclone',       type:'air',     mana:16, range:3, dmg:15, effect:'splash2', desc:'Longue portée (3). Frappe les 4 ennemis les plus proches (+50 % dégâts).'}]},
    {id:'elum',     name:'Épeiste de Lumière', emoji:'✨', bhp:10, bmp:8,  batk:0, desc:'Lame du pèlerin.',
      skills:[
        {id:'el1', name:'Frappe Radieuse',     type:'lumiere', mana:14, range:1, dmg:19, effect:'holy',    desc:'x2 contre les morts-vivants.'},
        {id:'el2', name:'Égide du Pèlerin',    type:'lumiere', mana:12, range:0, dmg:0,  effect:'shield',  desc:'-50% dégâts subis pendant 3t.'},
        {id:'el3', name:'Aube Tranchante',     type:'lumiere', mana:18, range:1, dmg:23, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
    {id:'etenebres',name:'Épeiste des Ténèbres', emoji:'🌑', bhp:0, bmp:0, batk:3, desc:'Faucheur du vide.',
      skills:[
        {id:'et1', name:'Fauchage Noir',       type:'noire',   mana:18, range:1, dmg:23, effect:'execute', desc:'x2 si la cible est sous 30% PV.'},
        {id:'et2', name:'Marque du Vide',      type:'noire',   mana:14, range:1, dmg:19, effect:'burn',    desc:'Ronge la cible (3t).'},
        {id:'et3', name:'Danse Macabre',       type:'noire',   mana:18, range:1, dmg:11, effect:'multi3',  desc:'Trois fauchages.'}]},
    {id:'eesprit',  name:'Épeiste des Esprits', emoji:'👁️', bhp:10, bmp:0, batk:2, desc:'Duelliste possédé.',
      skills:[
        {id:'es1', name:'Lame Spectrale',      type:'esprit',  mana:16, range:1, dmg:20, effect:'pierce',  desc:'Ignore les résistances.'},
        {id:'es2', name:'Écho du Duel',        type:'esprit',  mana:14, range:1, dmg:13, effect:'multi2',  desc:'Deux frappes spectrales.'},
        {id:'es3', name:'Souffle de l\'Aïeul', type:'esprit',  mana:16, range:1, dmg:17, effect:'drain', drainPct:0.25, desc:'Vole 25% des dégâts en PV.'}]},
  ],
  archer: [
    {id:'avent',    name:'Archer de Vent',     emoji:'🌪️', bhp:0,  bmp:10, batk:0, desc:'Flèches portées par la tempête.',
      skills:[
        {id:'av1', name:'Rafale de Flèches',   type:'air',     mana:18, range:3, dmg:11, effect:'multi3',  desc:'Trois flèches rapides.'},
        {id:'av2', name:'Trait Fantôme',       type:'air',     mana:16, range:5, dmg:22, effect:'pierce',  desc:'Ignore les résistances.'},
        {id:'av3', name:'Bourrasque',          type:'air',     mana:18, range:3, dmg:14, effect:'aoe',     desc:'Bourrasque en zone.'}]},
    {id:'afeu',     name:'Archer de Feu',      emoji:'🔥', bhp:0,  bmp:10, batk:0, desc:'Flèches enflammées.',
      skills:[
        {id:'af1', name:'Flèche Enflammée',    type:'feu',     mana:12, range:4, dmg:19, effect:'burn',    desc:'Enflamme la cible (3t).'},
        {id:'af2', name:'Pluie de Feu',        type:'feu',     mana:20, range:3, dmg:16, effect:'aoe',     desc:'Pluie de feu en zone.'},
        {id:'af3', name:'Boutefeu',            type:'feu',     mana:16, range:4, dmg:14, effect:'splash2', desc:'Frappe les 4 ennemis les plus proches (+50 % dégâts).'}]},
    {id:'aeau',     name:'Archer d\'Eau',      emoji:'💧', bhp:10, bmp:10, batk:0, desc:'Flèches de glace.',
      skills:[
        {id:'aa1', name:'Flèche de Glace',     type:'eau',     mana:12, range:4, dmg:17, effect:'slow',    desc:'Lenteur 2t.'},
        {id:'aa2', name:'Torrent',             type:'eau',     mana:20, range:3, dmg:15, effect:'aoe',     desc:'Torrent en zone.'},
        {id:'aa3', name:'Tir Noyeur',          type:'eau',     mana:16, range:5, dmg:20, effect:'pierce',  desc:'Ignore les résistances.'}]},
    {id:'aterre',   name:'Archer de Terre',    emoji:'🪨', bhp:15, bmp:0,  batk:0, desc:'Flèches de silex.',
      skills:[
        {id:'at1', name:'Flèche de Silex',     type:'terre',   mana:14, range:4, dmg:18, effect:'stun',    desc:'Étourdit 1t.'},
        {id:'at2', name:'Éboulement',          type:'terre',   mana:20, range:3, dmg:16, effect:'aoe',     desc:'Éboulement en zone.'},
        {id:'at3', name:'Flèche Racine',       type:'terre',   mana:12, range:4, dmg:14, effect:'root',    desc:'Immobilise 2t.'}]},
    {id:'alum',     name:'Archer de Lumière',  emoji:'✨', bhp:0,  bmp:15, batk:0, desc:'Flèches célestes.',
      skills:[
        {id:'al1', name:'Flèche Céleste',      type:'lumiere', mana:14, range:4, dmg:18, effect:'holy',    desc:'x2 contre les morts-vivants.'},
        {id:'al2', name:'Aube Purificatrice',  type:'lumiere', mana:12, range:0, dmg:20, effect:'cleanse', desc:'Soigne 12% et purifie.'},
        {id:'al3', name:'Verdict Céleste',     type:'lumiere', mana:20, range:4, dmg:24, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
    {id:'atenebres',name:'Archer des Ténèbres',emoji:'🌑', bhp:0,  bmp:15, batk:0, desc:'Flèches maudites.',
      skills:[
        {id:'an1', name:'Flèche Vampirique',   type:'noire',   mana:14, range:4, dmg:18, effect:'drain',   desc:'Vole 50% des dégâts en PV.'},
        {id:'an2', name:'Pluie Noire',         type:'noire',   mana:20, range:3, dmg:15, effect:'aoe',     desc:'Pluie noire en zone.'},
        {id:'an3', name:'Tir du Vide',         type:'noire',   mana:20, range:4, dmg:23, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
    {id:'aesprit',  name:'Archer des Esprits', emoji:'👁️', bhp:0,  bmp:15, batk:0, desc:'Flèches spectrales.',
      skills:[
        {id:'as1', name:'Flèche Spectrale',    type:'esprit',  mana:16, range:5, dmg:21, effect:'pierce',  desc:'Ignore les résistances.'},
        {id:'as2', name:'Murmure du Chasseur', type:'esprit',  mana:12, range:4, dmg:14, effect:'slow',    desc:'Lenteur 2t.'},
        {id:'as3', name:'Communion Sauvage',   type:'esprit',  mana:16, range:4, dmg:17, effect:'drain',   desc:'Vole 50% des dégâts en PV.'}]},
    {id:'mousq',    name:'Mousquetaire',       emoji:'🎺', bhp:10, bmp:0,  batk:1, desc:'Poudre et acier.',
      skills:[
        {id:'am1', name:'Tir de Mousquet',     type:'normal',  mana:14, range:5, dmg:24, effect:'pierce',  desc:'Balle de plomb, ignore les résistances.'},
        {id:'am2', name:'Baïonnette',          type:'normal',  mana:12, range:1, dmg:13, effect:'multi2',  desc:'Deux coups de baïonnette.'},
        {id:'am3', name:'Poudre Noire',        type:'feu',     mana:20, range:3, dmg:17, effect:'aoe',     desc:'Explosion de poudre en zone.'}]},
    {id:'sniper',   name:'Sniper',             emoji:'🎯', bhp:0,  bmp:0,  batk:3, desc:"Un tir, une mort. Portée d'élite (7 cases) et vision accrue.",
      skills:[
        {id:'asn1',name:'Tir Perforant',       type:'normal',  mana:22, range:7, dmg:32, effect:'pierce',  desc:'Portée d\'élite (7 cases), ignore les résistances — toute l\'équipe reste calée 1 tour.'},
        {id:'asn2',name:'Visée Parfaite',      type:'normal',  mana:20, range:7, dmg:24, effect:'execute', desc:'x2 si la cible est sous 30% PV (7 cases) — toute l\'équipe reste calée 1 tour.'},
        {id:'asn3',name:'Camouflage',          type:'air',     mana:10, range:5, dmg:12, effect:'dodge',   desc:'Tire et esquive le prochain coup — toute l\'équipe reste calée 1 tour.'}]},
    {id:'cowboy',   name:'Cowboy',             emoji:'🤠', bhp:10, bmp:0,  batk:2, desc:'Démons, j\'arrive.',
      skills:[
        {id:'ac1', name:'Tir Rapide',          type:'normal',  mana:18, range:2, dmg:12, effect:'multi3',  desc:'Trois balles en rafale, de près.'},
        {id:'ac2', name:'Lasso',               type:'terre',   mana:12, range:2, dmg:12, effect:'root',    desc:'Immobilise 2t (2 cases).'},
        {id:'ac3', name:'Coup de Revolver',    type:'noire',   mana:18, range:3, dmg:22, effect:'execute', desc:'x2 si la cible est sous 30% PV.'}]},
  ],
};
