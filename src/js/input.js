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
  /* ⏩ Shift+direction (ZQSD/WASD/flèches) : avance différée (exécutée après l'action) */
  const dir=KEYMAP[e.key] || KEYMAP[(e.key||'').toLowerCase()];
  if(e.shiftKey && dir){ e.preventDefault(); queueMove(dir[0],dir[1]); return; }
  if(KEYMAP[e.key]){ e.preventDefault(); tryMove(KEYMAP[e.key][0],KEYMAP[e.key][1]); return; }
  const k=e.key.toLowerCase();
  if(k==='t'){ e.preventDefault(); showTeamModal(); return; }
  if(k==='p'){ e.preventDefault(); showLaboModal(); return; }
  if(k===' '){ e.preventDefault(); log('⏳ Vous attendez…'); endTurn(); return; }
  const n=parseInt(k);
  if(n>=1&&n<=8){ e.preventDefault(); castSkill(n-1); }
});
