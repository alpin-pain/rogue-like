'use strict';
/* =========================================================================
   DÉMARRAGE
   ========================================================================= */
function startGame(clsId){
  const p=makePlayer(clsId);
  G.player=p; G.team=[p]; G.startCls=clsId;
  G.fragments=0; G.evoTokens=0; G.modalQueue=[];
  G.mana=p.mp; syncMana();               // réservoir de mana partagé
  G.reviveReady=0;                        // 🕯️ Potion de Résurrection utilisable dès le départ
  G.minions=[]; G.lastSlain=null;
  G.guardian=null; G.guardTurns=0;           // 🛡 Gardien du Bastion : reset à chaque nouvelle partie
  G.pendingMove=null;                        // ⏩ avance différée : reset à chaque nouvelle partie
  G.potUsed=0;                               // 🧪 compteur de potions de l'étage
  G.bag={artifacts:[], weapons:[], ing:{}}; G.potions={};
  G.floor=0; G.turn=0; G.pendingLevels=0;
  spawnFloor();
  G.state='play';
  $('hud').style.display='block';
  $('skillbar').style.display='flex';
  $('help').style.display='block';
  logEl.innerHTML='';
  log(`Bienvenue, ${G.player.name} ! Descendez jusqu'au niveau 150 pour affronter le Dieu du Chaos. Bonne chance.`, '#ffd54f');
  log('💡 Vainquez les Fragments pour recruter des héros (👥 équipe de 4 max, mana partagé) et débloquez une évolution tous les 2 Fragments (touche T).', '#8d8d99');
  updateHUD();
}

/* petit crochet : après fermeture d'une modale avec G.afterModal défini,
   on relance la file de modales en attente (niveaux, recrues, évolutions) */
const _origShowModal=showModal;
showModal=function(html, buttons){
  _origShowModal(html, buttons.map(b=>({label:b.label, cls:b.cls, raw:b.raw, cb:()=>{
    b.cb&&b.cb();
    if(G.afterModal){ const f=G.afterModal; G.afterModal=null; f(); }
    pumpModals();
    queueLevelUp();
  }})));
};

/* ---------- sauvegarde : bouton en jeu + chargement via fichier ---------- */
$('saveBtn').onclick=()=>{ saveToFile(); };
/* 👥 Lot 27 : plus de bouton Équipe dans le HUD — la fenêtre reste accessible
   via la touche T (et les icônes d'équipe sous le Labo) */
$('laboBtn').onclick=()=>{ showLaboModal(); };
cv.addEventListener('click', handleCanvasClick);   // attaque de base au clic gauche

/* ---------- Journal repliable (bas gauche) : même principe que l'aide ---------- */
let logOpen=false;
function toggleLog(){
  logOpen=!logOpen;
  const b=$('logBody');
  b.style.maxHeight = logOpen? '170px':'0';
  b.style.marginTop = logOpen? '6px':'0';
  b.style.overflowY = logOpen? 'auto':'hidden';   // défilement possible une fois ouvert
  $('logToggle').textContent = logOpen? '📜 Journal ▴' : '📜 Journal ▾';
  try{ localStorage.setItem('journal-ouvert', logOpen? '1':'0'); }catch(e){}
}
$('logToggle').onclick=toggleLog;
try{ if(localStorage.getItem('journal-ouvert')==='1') toggleLog(); }catch(e){} // préférence mémorisée

/* ---------- Aide repliable (bas droite) : le panneau se baisse et s'ouvre ---------- */
let helpOpen=false;
function toggleHelp(){
  helpOpen=!helpOpen;
  $('helpBody').style.maxHeight = helpOpen? '260px':'0';
  $('helpBody').style.marginTop = helpOpen? '6px':'0';
  $('helpToggle').textContent = helpOpen? '❓ Aide ▴' : '❓ Aide ▾';
  try{ localStorage.setItem('aide-ouverte', helpOpen? '1':'0'); }catch(e){}
}
$('helpToggle').onclick=toggleHelp;
try{ if(localStorage.getItem('aide-ouverte')==='1') toggleHelp(); }catch(e){} // préférence mémorisée
$('loadFile').addEventListener('change', e=>{
  const f=e.target.files && e.target.files[0];
  e.target.value='';
  if(!f) return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{ loadGame(JSON.parse(reader.result)); }
    catch(err){ showSaveError(); }
  };
  reader.onerror=()=>showSaveError();
  reader.readAsText(f);
});

requestAnimationFrame(draw);
showClassSelect();
