'use strict';
/* =========================================================================
   ROYAUMES DU CHAOS — roguelike médiéval 2D (niveaux 0 → 150)
   ========================================================================= */

/* ---------- Utilitaires ---------- */
const rnd   = n => Math.floor(Math.random()*n);
const ri    = (a,b) => a + rnd(b-a+1);
const choice= a => a[rnd(a.length)];
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const cheb  = (a,b) => Math.max(Math.abs(a.x-b.x), Math.abs(a.y-b.y));

function los(x0,y0,x1,y1){ // ligne de vue (Bresenham), murs bloquent
  let dx=Math.abs(x1-x0), dy=Math.abs(y1-y0), sx=x0<x1?1:-1, sy=y0<y1?1:-1, err=dx-dy;
  let x=x0, y=y0;
  while(!(x===x1 && y===y1)){
    const e2=2*err;
    if(e2>-dy){ err-=dy; x+=sx; }
    if(e2< dx){ err+=dx; y+=sy; }
    if((x!==x1||y!==y1) && G.map[y][x]===1) return false;
  }
  return true;
}
