'use strict';
/* =========================================================================
   FIN DE PARTIE
   ========================================================================= */
/* ---------- Le héros actif tombe : s'il reste des vivants, l'un prend la tête ;
   l'écran de défaite n'apparaît que si TOUTE l'équipe est morte ---------- */
function heroFell(){
  const p=G.player;
  p.hp=0;
  floatText(p.x,p.y,'💀 KO','#ef5350');
  const alive=G.team.filter(m=>m.hp>0);
  if(!alive.length){ gameOver(); return; }
  const nu=alive[0];
  nu.x=p.x; nu.y=p.y; nu.face=p.face.slice();
  G.player=nu;
  log(`💀 ${p.emoji} ${p.name} s'effondre… ${nu.emoji} ${nu.name} prend la tête ! (${alive.length} héros debout — 🕯️ Potion de Résurrection pour ranimer les tombés.)`,'#ef5350');
  computeVisible();
  updateHUD();
}
function gameOver(){
  G.state='dead';
  showModal(`<h1>☠ VOUS ÊTES TOMBÉ</h1>
    <p>Le chaos vous a consumé à l'<b>étage ${G.floor}</b>, au niveau ${G.player.level}.</p>
    <p>${G.player.emoji} ${G.player.name} — ${G.turn} tours de combat.</p>
    <p style="color:#8d8d99">Toute l'équipe a péri. Une 🕯️ Potion de Résurrection aurait pu
    renverser le sort…</p>`,
    [{label:'🔄 Recommencer une partie', cb:()=>location.reload()}]);
}
function winGame(){
  G.state='win';
  showModal(`<h1>🏆 VICTOIRE !</h1>
    <p>Le <b style="color:#ba68c8">Dieu du Chaos</b> s'effondre en poussière d'étoiles.</p>
    <p>Les 150 étages sont conquis, ${G.player.name} niveau ${G.player.level}. Le royaume est sauvé !</p>`,
    [{label:'🔄 Jouer encore', cb:()=>location.reload()}]);
}
