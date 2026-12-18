'use strict';
/* =========================================================================
   ÉTAT GLOBAL
   ========================================================================= */
const SIZE=50;
/* TAILLE DES TUILES ADAPTÉE À L'ÉCRAN (le jeu paraît plus gros) : ~24 lignes
   visibles, MINIMUM 40 px, plafonnée à 64 px (très grand écran). Recalculée
   à chaque redimensionnement de la fenêtre. Tout le rendu (sprites, murs,
   textes, barres) étant proportionnel à T, tout grossit d'un coup. */
const tileForScreen=()=>{
  const h=(typeof innerHeight==='number'&&innerHeight)||768;
  return clamp(Math.round(h/24), 40, 64);
};
let T=tileForScreen();
const G = {
  state:'menu', floor:0, turn:0,
  player:null, team:[], startCls:null,       // équipe (max 4) + classe de départ
  fragments:0, evoTokens:0,                  // Fragments vaincus / évolutions en attente
  mana:0, manaMax:0,                         // MANA PARTAGÉ : un seul réservoir pour toute l'équipe
  minions:[], lastSlain:null,                // sbires du Nécromancien + dernière dépouille animable
  modalQueue:[],                             // modales en attente (niveau, recrue, évolution…)
  bag:{artifacts:[], weapons:[], ing:{}},   // butin : artefacts + armes non équipés + ingrédients
  potions:{},                                // potions fabriquées (id → quantité)
  reviveReady:0,                             // 🕯️ étage à partir duquel la Potion de Résurrection est réutilisable
  guardian:null, guardTurns:0,               // 🛡 Gardien du Bastion (tank) : prend les dégâts à la place des héros
  pendingMove:null,                          // ⏩ avance différée : [dx,dy] exécuté à la FIN du tour, après l'action
  lastCast:null,                            // 🥾 {turn, cost} du dernier sort lancé → surcoût de déplacement combiné
  potUsed:0,                                 // 🧪 potions bues cet étage (max 3, hors Résurrection)
  monsters:[],
  map:null, explored:null, exit:null, exitLocked:false,
  pendingLevels:0, floats:[], keys:{}, anims:[],
};

/* ---------- Canvas ---------- */
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
function resize(){ cv.width=innerWidth; cv.height=innerHeight; T=tileForScreen(); }
addEventListener('resize', resize); resize();
