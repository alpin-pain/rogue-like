'use strict';
/* =========================================================================
   ENTRÉES
   ========================================================================= */
const KEYMAP={
  ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0],
  w:[0,-1], s:[0,1], a:[-1,0], d:[1,0],
  z:[0,-1], q:[-1,0], // clavier AZERTY (zqsd)
};
document.addEventListener('keydown', e=>{
  if(G.state!=='play'){ return; }
  /* k = touche en minuscules : le déplacement est insensible à la casse
     (Caps Lock ou Shift enfoncé donne 'Z'/'D'… en majuscules — sans ce
     fallback, le déplacement normal resterait mort alors que Shift+direction,
     lui, fonctionnerait : héros apparemment « bloqué » après une avance) */
  const k=(e.key||'').toLowerCase();
  const dir=KEYMAP[e.key] || KEYMAP[k];
  /* ⏩ Shift+direction (ZQSD/WASD/flèches) : avance différée (exécutée après
     l'action) ; e.repeat ignoré : maintenir Shift+direction n'oscille pas
     entre armement et annulation de l'avance */
  if(e.shiftKey && dir){ if(!e.repeat){ e.preventDefault(); queueMove(dir[0],dir[1]); } return; }
  if(dir){ e.preventDefault(); tryMove(dir[0],dir[1]); return; }
  if(k==='t'){ e.preventDefault(); showTeamModal(); return; }
  if(k==='p'){ e.preventDefault(); showLaboModal(); return; }
  if(k===' '){ e.preventDefault(); log('⏳ Vous attendez…'); endTurn(); return; }
  const n=parseInt(k);
  if(n>=1&&n<=8){ e.preventDefault(); castSkill(n-1); }
});
