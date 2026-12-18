'use strict';
/* =========================================================================
   RENDU
   ========================================================================= */
function draw(now){
  ctx.fillStyle='#0b0b12';
  ctx.fillRect(0,0,cv.width,cv.height);
  if(!G.map){ requestAnimationFrame(draw); return; }
  const p=G.player;
  camX=clamp(p.x*T+T/2-cv.width/2, 0, SIZE*T-cv.width);
  camY=clamp(p.y*T+T/2-cv.height/2, 0, SIZE*T-cv.height);
  const x0=Math.floor(camX/T), y0=Math.floor(camY/T);
  const x1=Math.ceil((camX+cv.width)/T), y1=Math.ceil((camY+cv.height)/T);

  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    if(x<0||y<0||x>=SIZE||y>=SIZE) continue;
    const vis=G.vis[y][x], exp=G.explored[y][x];
    if(!vis&&!exp) continue;
    const px=x*T-camX, py=y*T-camY;
    if(G.map[y][x]===1){
      const wsp=SPRITES['tile:wall'];
      if(wsp){                                        // texture de mur AGRANDIE : l'image couvre
        const Z=WALL_ZOOM;                            // un bloc de Z×Z tuiles (continuité entre murs)
        const sw=wsp.width/Z, sh=wsp.height/Z;        // chaque tuile = son quart de l'image
        ctx.drawImage(wsp, (x%Z)*sw, (y%Z)*sh, sw, sh, px, py, T, T);
        if(!vis){ ctx.fillStyle='rgba(8,8,16,.55)'; ctx.fillRect(px,py,T,T); }   // exploré : terni
      } else {                                        // repli : deux tons
        ctx.fillStyle=vis?'#3a3450':'#232030';
        ctx.fillRect(px,py,T,T);
        ctx.fillStyle=vis?'#2c2740':'#1a1826';
        ctx.fillRect(px+2,py+2,T-4,T-4);
      }
    } else if(G.map[y][x]===2){
      /* 🌊 lac : infranchissable (sauf hydre / sirène / dragon) ; la ligne de
         vue passe au-dessus. Reflet animé + assombri hors du champ de vision */
      ctx.fillStyle=vis?'#1d5080':'#10304b';
      ctx.fillRect(px,py,T,T);
      if(vis){
        const ph=Math.sin(now/650 + x*0.9 + y*1.4);
        ctx.fillStyle='rgba(140,205,255,'+(0.10+0.10*ph).toFixed(3)+')';
        ctx.fillRect(px+2, py+3+Math.round(ph*T/10), T-4, Math.max(2,Math.round(T/5)));
        ctx.fillStyle='rgba(140,205,255,'+(0.05+0.05*(1-ph)).toFixed(3)+')';
        ctx.fillRect(px+Math.round(T*0.25), py+Math.round(T*0.6), Math.round(T*0.5), 2);
      }
    } else {
      ctx.fillStyle=vis?'#1e1c2a':'#14131d';
      ctx.fillRect(px,py,T,T);
      if(vis && (x+y)%2===0){ ctx.fillStyle='#22202e'; ctx.fillRect(px,py,T,T); }
    }
    /* portail de sortie */
    if(x===G.exit.x&&y===G.exit.y&&exp){
      const locked=G.exitLocked;
      const pulse=Math.sin(now/300)*0.5+0.5;
      ctx.beginPath();
      ctx.arc(px+T/2,py+T/2,T*0.38,0,Math.PI*2);
      ctx.fillStyle=locked?'rgba(120,120,120,'+(0.25+pulse*0.2)+')':'rgba(180,80,255,'+(0.3+pulse*0.35)+')';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px+T/2,py+T/2,T*0.22,0,Math.PI*2);
      ctx.fillStyle=locked?'#555':'#ce93d8';
      ctx.fill();
      ctx.font=(T*0.5)+'px serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      if(!locked){
        ctx.fillText('🌀',px+T/2,py+T/2+1);
      } else {
        ctx.fillText('🔒',px+T/2,py+T/2+1);
      }
    }
  }
  /* monstres */
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(const m of G.monsters){
    if(!G.vis[m.y][m.x]) continue;
    const px=m.x*T-camX+T/2, py=m.y*T-camY+T/2;
    const sc=MONSTER_SCALE[m.type]||1;               // taille proportionnée au sprite (en tuiles)
    const feet=py+T*0.42;                            // pieds légèrement sous le centre (profondeur)
    if(m.isBoss){ // halo de boss (dimensionné au monstre)
      ctx.beginPath(); ctx.arc(px,py,T*(0.25+0.32*sc),0,Math.PI*2);
      ctx.fillStyle='rgba(186,104,200,'+(Math.sin(now/250)*0.15+0.2)+')'; ctx.fill();
    }
    const sp=SPRITES['mon:'+m.type];
    let top=py-T*0.62;                               // haut du visuel (barre de vie au-dessus)
    if(sp){
      const hgt=T*sc, wid=hgt*sp.width/sp.height;    // hauteur en tuiles, largeur selon le ratio
      ctx.drawImage(sp, px-wid/2, feet-hgt, wid, hgt);
      top=feet-hgt;
    } else {                                         // repli : emoji
      ctx.font=(T*0.82)+'px "Segoe UI Emoji", serif';
      ctx.fillText(m.emoji,px,py+1);
    }
    /* barre de vie */
    const w=T*0.8, by=top-6;
    /* nom du monstre, en petit au-dessus de la barre (doré pour les bosses) ;
       les Fragments sont abrégés (« Fragment n°X ») pour rester lisibles */
    const label=/^Fragment du Dieu du Chaos/.test(m.name)? 'Fragment n°'+(m.name.split('n°')[1]||'') : m.name;
    ctx.font='bold '+Math.max(8,Math.round(T*0.34))+'px monospace';
    ctx.fillStyle='#000'; ctx.fillText(label, px+1, by-6);
    ctx.fillStyle=m.isBoss? '#ffd54f' : '#cfc7b0'; ctx.fillText(label, px, by-7);
    ctx.fillStyle='#000'; ctx.fillRect(px-w/2,by,w,4);
    ctx.fillStyle=m.hp/m.maxhp>0.5?'#e53935':(m.hp/m.maxhp>0.25?'#ff9800':'#ffeb3b');
    ctx.fillRect(px-w/2,by,w*clamp(m.hp/m.maxhp,0,1),4);
    if(m.statuses.burn>0){ ctx.font=(T*0.4)+'px serif'; ctx.fillText('🔥',px+T*0.4,top+T*0.3); }
    if(m.statuses.root>0){ ctx.font=(T*0.4)+'px serif'; ctx.fillText('⛓',px-T*0.4,top+T*0.3); }
  }
  /* sbires du Nécromancien : halo violet, barre de vie violette */
  for(const mi of (G.minions||[])){
    if(!G.vis[mi.y] || !G.vis[mi.y][mi.x]) continue;
    const px=mi.x*T-camX+T/2, py=mi.y*T-camY+T/2;
    ctx.beginPath(); ctx.arc(px,py,T*0.52,0,Math.PI*2);
    ctx.fillStyle='rgba(186,104,200,'+(Math.sin(now/300)*0.15+0.25)+')'; ctx.fill();
    ctx.font=(T*0.78)+'px "Segoe UI Emoji", serif';
    ctx.fillText(mi.emoji,px,py+1);
    const w=T*0.8;
    ctx.fillStyle='#000'; ctx.fillRect(px-w/2,py-T*0.62,w,4);
    ctx.fillStyle='#ba68c8';
    ctx.fillRect(px-w/2,py-T*0.62,w*clamp(mi.hp/mi.maxhp,0,1),4);
    ctx.font='bold '+(T*0.34)+'px monospace';
    ctx.fillStyle='#e1bee7'; ctx.fillText(mi.ttl+'t', px+T*0.42, py+T*0.38);
  }
  /* joueur */
  {
    const px=p.x*T-camX+T/2, py=p.y*T-camY+T/2;
    const hsp=heroSprite(p);
    if(hsp){
      /* héros en 1,5 × 3 TUILES (boîte ×1,5 : héros plus grand et plus gros),
         ratio du sprite préservé, ancré bas-centre sur sa tuile (la tête déborde
         de 2 tuiles vers le haut) — les passages de 2×2 tuiles (genFloor,
         pinceau 2×2) laissent la place au sprite */
      const k=Math.min(T*1.5/hsp.width, T*3/hsp.height);
      const w=hsp.width*k, h=hsp.height*k, feet=py+T*0.42;
      ctx.drawImage(hsp, px-w/2, feet-h, w, h);
    } else {                                          // repli : emoji
      ctx.font=(T*0.85)+'px "Segoe UI Emoji", serif';
      ctx.fillText(p.emoji,px,py+1);
    }
    if(p.statuses.def>0){ ctx.beginPath(); ctx.arc(px,py,T*0.55,0,Math.PI*2); ctx.strokeStyle='rgba(144,202,249,.7)'; ctx.lineWidth=2; ctx.stroke(); }
    if(p.statuses.rage>0){ ctx.beginPath(); ctx.arc(px,py,T*0.55,0,Math.PI*2); ctx.strokeStyle='rgba(255,138,101,.7)'; ctx.lineWidth=2; ctx.stroke(); }
    /* flèche-boussole vers le monstre le plus proche / la sortie */
    if(G.arrow && G.arrow.life>0){
      G.arrow.life-=0.006;
      const a=Math.atan2(G.arrow.dy,G.arrow.dx);
      const r=T*1.15;
      const ax=px+Math.cos(a)*r, ay=py+Math.sin(a)*r;
      ctx.save();
      ctx.globalAlpha=clamp(G.arrow.life,0,1);
      ctx.translate(ax,ay); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(-6,-7); ctx.lineTo(-6,7); ctx.closePath();
      ctx.fillStyle=G.arrow.color; ctx.fill();
      ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.stroke();
      ctx.restore();
      ctx.font='bold 11px monospace';
      ctx.fillStyle='#000'; ctx.fillText(G.arrow.dist+' case'+(G.arrow.dist>1?'s':''), px+Math.cos(a)*(r+22)+1, py+Math.sin(a)*(r+22)+1);
      ctx.fillStyle=G.arrow.color; ctx.fillText(G.arrow.dist+' case'+(G.arrow.dist>1?'s':''), px+Math.cos(a)*(r+22), py+Math.sin(a)*(r+22));
      ctx.globalAlpha=1;
    }
  }
  /* ⚡ animations d'attaque (bolt / slash / ring) */
  for(const a of (G.anims||[])){
    a.t+=a.speed;
    const t=clamp(a.t,0,1);
    const X=x=>x*T-camX+T/2, Y=y=>y*T-camY+T/2;
    ctx.save();
    if(a.kind==='bolt'){
      const e=t*t*(3-2*t);                                   // easing douce
      const ax=X(a.x0), ay=Y(a.y0), bx=ax+(X(a.x1)-ax)*e, by=ay+(Y(a.y1)-ay)*e;
      const e2=clamp(e-0.22,0,1);                            // traînée derrière l'orbe
      ctx.globalAlpha=(1-t)*0.5;
      ctx.strokeStyle=a.color; ctx.lineWidth=T*0.14; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(ax+(X(a.x1)-ax)*e2, ay+(Y(a.y1)-ay)*e2); ctx.lineTo(bx,by); ctx.stroke();
      ctx.globalAlpha=1-t*0.3;
      ctx.shadowColor=a.color; ctx.shadowBlur=14;
      ctx.fillStyle=a.color;
      ctx.beginPath(); ctx.arc(bx,by,T*0.17,0,Math.PI*2); ctx.fill();
      ctx.shadowBlur=0; ctx.fillStyle='#fff';
      ctx.beginPath(); ctx.arc(bx,by,T*0.08,0,Math.PI*2); ctx.fill();
    } else if(a.kind==='slash'){
      const ang=Math.atan2(a.y1-a.y0, a.x1-a.x0);
      ctx.translate(X(a.x1),Y(a.y1)); ctx.rotate(ang);
      const sweep=0.9+0.55*t;                                // l'arc s'ouvre en frappant
      for(let k=0;k<3;k++){
        ctx.globalAlpha=(1-t)*(0.9-0.25*k);
        ctx.strokeStyle=a.color; ctx.lineWidth=3-k; ctx.lineCap='round';
        ctx.beginPath(); ctx.arc(0,0,T*(0.45+0.15*k),-sweep,sweep); ctx.stroke();
      }
      ctx.globalAlpha=1-t;                                   // éclair blanc central
      ctx.strokeStyle='#fff'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(-T*0.12,-T*0.34); ctx.quadraticCurveTo(T*0.36,0,-T*0.06,T*0.34); ctx.stroke();
    } else if(a.kind==='ring'){
      const e=1-(1-t)*(1-t);                                 // détente rapide puis freinée
      const r=T*(0.3+1.35*e);
      ctx.globalAlpha=(1-t)*0.85;
      ctx.strokeStyle=a.color; ctx.lineWidth=3;
      ctx.beginPath(); ctx.arc(X(a.x1),Y(a.y1),r,0,Math.PI*2); ctx.stroke();
      ctx.globalAlpha=(1-t)*0.4; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(X(a.x1),Y(a.y1),r*0.72,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }
  G.anims=(G.anims||[]).filter(a=>a.t<1);
  /* textes flottants */
  for(const f of G.floats){
    f.life-=0.02;
    const px=f.x*T-camX+T/2, py=f.y*T-camY+T/2 - (1-f.life)*28;
    ctx.globalAlpha=clamp(f.life,0,1);
    ctx.font='bold 13px monospace';
    ctx.fillStyle='#000'; ctx.fillText(f.text,px+1,py+1);
    ctx.fillStyle=f.color; ctx.fillText(f.text,px,py);
    ctx.globalAlpha=1;
  }
  G.floats=G.floats.filter(f=>f.life>0);
  updateSkillbarAlpha();   // transparence si un monstre, le portail ou le héros est sous la barre
  updateHudAlpha();        // … et sous la carte du joueur (HUD, haut droite)
  requestAnimationFrame(draw);
}
