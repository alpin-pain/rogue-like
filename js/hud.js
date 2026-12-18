'use strict';
/* =========================================================================
   JOURNAL & HUD
   ========================================================================= */
const logEl=document.getElementById('logBody');   // lignes du journal (panneau repliable #log)
function log(msg, color){
  const d=document.createElement('div');
  d.textContent=msg; if(color) d.style.color=color;
  logEl.appendChild(d);
  while(logEl.children.length>30) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop=logEl.scrollHeight;
}
const $=id=>document.getElementById(id);
function updateHUD(){
  const p=G.player; if(!p) return;
  $('hudName').textContent=p.emoji+' '+p.name;
  $('hudLvl').textContent=p.level;
  $('floorLine').textContent='Étage '+G.floor+(G.floor===150?' — SOMMET':' / 150');
  const mtxt=$('monsterTxt');
  if(G.monsters.length>0){
    mtxt.textContent=G.monsters.length;
    mtxt.style.color=G.monsters.some(m=>m.isBoss)? '#ce93d8':'#ff8a80';
  } else {
    mtxt.textContent=G.floor===150? '—':'✓ aucun';
    mtxt.style.color='#9ccc65';
  }
  $('hpTxt').textContent=Math.max(0,p.hp)+'/'+p.maxhp;
  $('mpTxt').textContent=G.mana+'/'+G.manaMax;
  $('hudXpTxt').textContent='XP '+p.xp+'/'+xpNext(p.level);
  $('xpFill').style.width=Math.min(100,p.xp/xpNext(p.level)*100)+'%';
  $('hpFill').style.width=clamp(p.hp/p.maxhp*100,0,100)+'%';
  $('mpFill').style.width=clamp(G.manaMax>0? G.mana/G.manaMax*100:0,0,100)+'%';
  $('hpBarTxt').textContent='PV '+Math.max(0,p.hp)+'/'+p.maxhp;
  $('mpBarTxt').textContent='Mana (équipe) '+G.mana+'/'+G.manaMax;
  $('weaponLine').textContent=p.weapon
    ? '🗡 '+p.weapon.name+' ('+weaponStatLine(p.weapon)+')'
    : 'Mains nues';
  /* icônes d'équipe sous les boutons : cliquer sur un héros le rend actif
     (un héros KO apparaît grisé, sans clic) */
  const tl=$('teamLine'), ai=G.team.indexOf(p);
  tl.innerHTML='';
  G.team.forEach((m,i)=>{
    const ko=m.hp<=0;
    const s=document.createElement('span');
    s.textContent=m.emoji;
    s.title=m.name+(ko? ' — 💀 KO (Potion de Résurrection pour le ranimer)':(i===ai? ' (héros actif)':' — cliquez pour prendre la tête de l\'équipe'));
    s.style.cssText='font-size:24px; margin-right:8px; cursor:'+(i===ai||ko?'default':'pointer')+';'
      +' opacity:'+(ko?0.3:(i===ai?1:.55))+';'+(ko?' filter:grayscale(1);':'')+(i===ai? ' color:#ffd54f;':'');
    if(i!==ai && !ko) s.onclick=()=>{ if(G.state==='play') setActive(i); };
    tl.appendChild(s);
  });
  tl.style.color=G.evoTokens>0? '#ffd54f':'';
  renderSkillbar();
  updateBuffBar();
}
/* ---------- Panneau des BUFFS (haut gauche) : icônes du héros actif, durée en
   tours — au survol (title) : le bonus exact et la durée restante ---------- */
function updateBuffBar(){
  const el=$('buffs'); if(!el) return;
  if(G.state!=='play' || !G.player){ el.style.display='none'; el.innerHTML=''; return; }
  const p=G.player;
  p.bpow = p.bpow || {rage:1.3, def:0.5, rng:0};
  const chips=[];
  if(p.statuses.rage>0)
    chips.push({icon:'💢', name:'Rage', txt:'+'+Math.round((p.bpow.rage-1)*100)+'% dégâts', t:p.statuses.rage});
  if(p.statuses.def>0)
    chips.push({icon:'🛡', name:'Bouclier', txt:'-'+Math.round((1-p.bpow.def)*100)+'% dégâts subis', t:p.statuses.def});
  if(p.statuses.dodge>0)
    chips.push({icon:'💨', name:'Esquive', txt:'esquive le prochain coup', t:p.statuses.dodge});
  if(p.statuses.rng>0)
    chips.push({icon:'🏹', name:'Portée', txt:'+'+Math.floor(p.bpow.rng||0)+' case(s) de portée d\'attaque (bonus total +'+String(p.bpow.rng||0).replace('.',',')+')', t:p.statuses.rng});
  if(G.guardTurns>0 && G.guardian && G.guardian!==p)
    chips.push({icon:'🛡', name:'Gardien', txt:G.guardian.emoji+' '+G.guardian.name+' encaisse les dégâts à la place des héros', t:G.guardTurns});
  el.innerHTML = chips.map(c =>
    `<div class="bchip" title="${c.icon} ${c.name} — ${c.txt} — ${c.t} tour(s) restant(s)">${c.icon} <b>${c.name}</b> · ${c.t}t</div>`
  ).join('');
  el.style.display = chips.length ? 'flex' : 'none';
}
function typeTag(t){
  const i=TYPE_INFO[t];
  return `<span class="typeTag" style="background:${i.color}">${i.name}</span>`;
}
function renderSkillbar(){
  const p=G.player, bar=$('skillbar');
  bar.innerHTML='';
  p.skills.forEach((sk,i)=>{
    const s=document.createElement('div');
    const cost=manaCost(p, sk.def);
    const dis = (G.mana<cost || sk.cool>0) ? 'disabled':'';
    s.className='slot '+dis;
    s.innerHTML=`<span class="key">${i+1}</span> <span class="sname">${sk.def.name}</span>
      <div class="stype">${typeTag(sk.def.type)}</div>
      <div class="smana">${sk.cool>0? '⏳ recharge '+sk.cool+'t' : cost+' mana'+(p.cls!=='mage'? ' (×1,5)':'')} • dég ${sk.def.dmg? skillDmg(sk):'—'}${sk.def.range?' • portée '+sk.def.range:''}</div>
      <div class="srank">${sk.up>0? (sk.up>=MAXUP? '★ MAX (+'+sk.up*25+'% dégâts)' : '★'.repeat(sk.up)+' +'+(sk.up*25)+'% dégâts') : 'non améliorée'}</div>
      <div class="sspec">⚙ ${skillSpec(sk)}${sk.def.evoName? ' — voie '+sk.def.evoName:''}</div>`;
    s.onclick=()=>castSkill(i);
    bar.appendChild(s);
  });
}
