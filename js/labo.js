'use strict';
/* =========================================================================
   LABORATOIRE 🧪 : armes et artéfacts (équipement, retrait, FUSION) + potions
   ========================================================================= */
function showLaboModal(){
  if(G.state!=='play' || modalOpen || G.modalQueue.length) return;
  const p=G.player;
  const buttons=[];
  let html=`<h1>🧪 Laboratoire &amp; Sac</h1>
    <p style="color:#8d8d99">Cliquez sur un objet pour ouvrir son menu : équiper, fusionner, spécialité.</p>`;
  /* --- TOUT FUSIONNER : toutes les fusions possibles en un clic --- */
  const nf=countFusions();
  if(nf>0)
    buttons.push({label:`⚗ TOUT FUSIONNER (${nf} fusion${nf>1?'s':''} possible${nf>1?'s':''}) <span class="sub">fusionne en cascade tous les doublons du sac — armes et artéfacts — jusqu'au rang/niveau max</span>`,
      cb:()=>{ fuseAll(); showLaboModal(); }});
  /* --- arme du héros actif --- */
  html+=`<h3>🗡 Arme du héros actif — ${p.emoji} ${p.name}</h3>`;
  if(p.weapon){
    buttons.push({cls:'itembtn', label:`▸ 🗡 <b>${p.weapon.name}</b> ${wRankTag(p.weapon)}<span class="sub">${weaponStatLine(p.weapon)} — cliquez pour le menu de l'arme</span>`,
      cb:()=>showWeaponMenu(p.weapon, true)});
  } else html+=`<p style="color:#8d8d99"><i>Mains nues.</i></p>`;
  /* --- armes du sac (menu par arme) --- */
  const weapons=G.bag.weapons||[];
  if(weapons.length){
    html+=`<h3>Armes dans le sac (${weapons.length})</h3>`;
    weapons.forEach(w=>{
      buttons.push({cls:'itembtn', label:`▸ 🗡 <b>${w.name}</b> ${wRankTag(w)} <i>(${w.cls && CLASSES[w.cls]? CLASSES[w.cls].name : '?'})</i><span class="sub">${weaponStatLine(w)} — cliquez pour équiper / fusionner</span>`,
        cb:()=>showWeaponMenu(w)});
    });
  }
  /* --- artéfacts équipés sur le héros actif (menu par artéfact) --- */
  html+=`<h3>Artéfacts du héros actif — ${p.emoji} ${p.name} (${p.artifacts.length}/${ARTIFACT_SLOTS})</h3>`;
  if(!p.artifacts.length) html+=`<p style="color:#8d8d99"><i>Aucun artéfact équipé. Les monstres en lâchent rarement (~6%), les Fragments toujours.</i></p>`;
  p.artifacts.forEach(a=>{
    const def=ARTIFACTS.find(x=>x.id===a.id), L=a.lvl||1;
    buttons.push({cls:'itembtn', label:`▸ ${def.emoji} <b>${def.name}</b> ${lvlTag(L)}<span class="sub">${artifactEffect(def,L)} — cliquez pour le menu de l'artéfact</span>`,
      cb:()=>showArtifactMenu(a, true)});
  });
  /* --- 🔷 Lot 27/28 : ÉQUIPEMENT des AUTRES héros — arme ET artéfacts, on
     voit SUR QUI c'est équipé. Lecture seule (les menus ci-dessus opèrent sur
     le héros actif ou le sac) : pour échanger, activez le héros (onglet 👥 /
     touche T) ou passez par le sac --- */
  for(const h of G.team){
    if(h===p) continue;
    html+=`<h3>Équipement de ${h.emoji} ${h.name} — arme + artéfacts (${h.artifacts.length}/${ARTIFACT_SLOTS})</h3>`;
    if(!h.weapon && !h.artifacts.length)
      html+=`<p style="color:#8d8d99"><i>Mains nues, aucun artéfact équipé.</i></p>`;
    if(h.weapon)
      html+=`<p style="color:#cfc7b0">▸ 🗡 <b>${h.weapon.name}</b> ${wRankTag(h.weapon)} — <i>équipée sur ${h.emoji} ${h.name}</i><span class="sub">${weaponStatLine(h.weapon)}</span></p>`;
    h.artifacts.forEach(a=>{
      const def=ARTIFACTS.find(x=>x.id===a.id), L=a.lvl||1;
      html+=`<p style="color:#cfc7b0">▸ ${def.emoji} <b>${def.name}</b> ${lvlTag(L)} — <i>équipé sur ${h.emoji} ${h.name}</i><span class="sub">${artifactEffect(def,L)}</span></p>`;
    });
  }
  /* --- artéfacts du sac (menu par artéfact) --- */
  if(G.bag.artifacts.length){
    html+=`<h3>Artéfacts dans le sac (${G.bag.artifacts.length})</h3>`;
    G.bag.artifacts.forEach(a=>{
      const def=ARTIFACTS.find(x=>x.id===a.id), L=a.lvl||1;
      buttons.push({cls:'itembtn', label:`▸ ${def.emoji} <b>${def.name}</b> ${lvlTag(L)}<span class="sub">${artifactEffect(def,L)} — cliquez pour équiper / fusionner</span>`,
        cb:()=>showArtifactMenu(a)});
    });
  }
  /* --- recettes de potions : la recette et ses boutons sont côte à côte ---
     🧪 quota de 3 potions bues par étage (hors Résurrection) */
  const potLeft=Math.max(0, 3-G.potUsed);
  html+=`<h3>🧪 Potions — recettes</h3>
    <p style="color:#b0a890">Ingrédients : ${Object.keys(INGREDIENTS).map(k=>`${INGREDIENTS[k].emoji} ${G.bag.ing[k]||0}`).join(' • ')}
    <br>🧪 Quota de l'étage : <b style="color:${potLeft>0?'#9ccc65':'#ef5350'}">${potLeft} potion${potLeft>1?'s':''} restante${potLeft>1?'s':''}</b> sur 3 (🕯️ Résurrection hors quota)</p>`;
  RECIPES.forEach(r=>{
    const need=Object.keys(r.ing).map(k=>`${r.ing[k]}× ${INGREDIENTS[k].emoji} ${INGREDIENTS[k].name} (vous en avez ${G.bag.ing[k]||0})`).join(', ');
    const can=Object.keys(r.ing).every(k=>(G.bag.ing[k]||0)>=r.ing[k]);
    const owned=G.potions[r.id]||0;
    /* bloc brut : la recette reste collée à ses boutons Fabriquer / Boire */
    buttons.push({raw:`<p>${r.emoji} <b>${r.name}</b>${owned? ` — <span style="color:#9ccc65">en poche : ${owned}</span>`:''} — ${r.desc}<br>
      <span style="color:#8d8d99">Ingrédients : ${need}${can?'':' — ⚠ insuffisants'}</span></p>`});
    buttons.push({label:`⚗️ Fabriquer ${r.emoji} ${r.name}`, cb:()=>{ craftPotion(r.id); showLaboModal(); }});
    if(owned>0){
      const lock=(r.id==='revive' && G.floor<G.reviveReady);
      const quotaLock=(r.id!=='revive' && potLeft<=0);
      buttons.push({label:(lock? `🔒 ${r.emoji} ${r.name} — réutilisable à l'étage ${G.reviveReady}`
                       : quotaLock? `⛔ Boire ${r.emoji} ${r.name} — quota de l'étage atteint (3/3)`
                                : `Boire ${r.emoji} ${r.name} (${owned} en poche)`),
        cb:()=>{ if(!lock && !quotaLock) usePotion(r.id); }});
    }
  });
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  showModal(html, buttons);
}
/* ---------- menus d'objet (labo) : équipement / fusion / spécialité ---------- */
function showWeaponMenu(w, equipped){
  const L=w.lvl||1, ws=weaponSpecOf(w);
  const dup=(G.bag.weapons||[]).filter(x=>x.name===w.name && (x.lvl||1)===L).length;
  const canFuse=!equipped && dup>=2 && L<MAXFUSE;
  const buttons=[];
  if(equipped)
    buttons.push({label:`🎒 Ranger dans le sac <span class="sub">le héros combat à mains nues</span>`,
      cb:()=>{ unequipWeapon(G.team.indexOf(G.player)); showLaboModal(); }});
  else
    buttons.push({label:`⚔ Équiper cette arme… <span class="sub">choisir le héros — remplace son arme actuelle (retour au sac)</span>`,
      cb:()=>chooseWeaponHero(w)});
  if(canFuse)
    buttons.push({label:`⚗ Fusionner 2× (rang ${L} → ${L+1}) <span class="sub">att et % sorts ×${(1+0.2*(L-1)).toFixed(1)} → ×${(1+0.2*L).toFixed(1)}</span>`,
      cb:()=>{ fuseWeapons(w.name, L); showLaboModal(); }});
  buttons.push({label:'↩ Retour au laboratoire', cb:()=>showLaboModal()});
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  let hint='';
  if(L>=MAXFUSE) hint=' Rang maximum atteint (8/8).';
  else if(!equipped && !canFuse) hint=` Fusion : ${dup} exemplaire${dup>1?'s':''} de ce rang en sac — il en faut 2 identiques.`;
  showModal(`<h1>🗡 ${w.name}${equipped? ' <i>(équipée)</i>':''}</h1>
    <p><b>${wRankTag(w)}</b></p>
    <p>${weaponStatLine(w)}</p>
    ${ws? `<p style="color:#ce93d8">Spécialité : ${ws.emoji} <b>${ws.name}</b> — ${ws.desc}</p>`:''}
    <p style="color:#8d8d99">Chaque rang gagné (fusion de 2 exemplaires identiques) renforce
      l'attaque et les % sorts de +20 %.${hint}</p>`,
    buttons);
}
function showArtifactMenu(art, equipped){
  const def=ARTIFACTS.find(x=>x.id===art.id), L=art.lvl||1;
  const dup=(G.bag.artifacts||[]).filter(x=>x.id===art.id && (x.lvl||1)===L).length;
  const canFuse=!equipped && dup>=2 && L<MAXFUSE;
  const buttons=[];
  if(equipped)
    buttons.push({label:`Retirer ${def.emoji} ${def.name} ${lvlTag(L)} <span class="sub">retourne dans le sac</span>`,
      cb:()=>{ unequipArtifact(G.team.indexOf(G.player), art); showLaboModal(); }});
  else
    buttons.push({label:`Équiper ${def.emoji} ${def.name} ${lvlTag(L)}… <span class="sub">choisir le héros (${ARTIFACT_SLOTS} emplacements max)</span>`,
      cb:()=>chooseArtifactHero(art)});
  if(canFuse)
    buttons.push({label:`⚗ Fusionner 2× ${def.emoji} ${def.name} (niv ${L}) <span class="sub">→ niv ${L+1} : ${artifactEffect(def,L+1)}</span>`,
      cb:()=>{ fuseArtifacts(def.id, L); showLaboModal(); }});
  buttons.push({label:'↩ Retour au laboratoire', cb:()=>showLaboModal()});
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  let hint='';
  if(L>=MAXFUSE) hint=' Niveau maximum atteint (8/8).';
  else if(!equipped && !canFuse) hint=` Fusion : ${dup} exemplaire${dup>1?'s':''} de ce niveau en sac — il en faut 2 identiques.`;
  showModal(`<h1>${def.emoji} ${def.name}${equipped? ' <i>(équipé)</i>':''}</h1>
    <p><b>Niveau ${L}/${MAXFUSE}</b> — ${'★'.repeat(L)}${'☆'.repeat(MAXFUSE-L)}</p>
    <p style="color:#ce93d8">${artifactEffect(def,L)}</p>
    <p style="color:#8d8d99">${def.desc} — chaque niveau gagné (fusion de 2 exemplaires identiques)
      multiplie l'effet.${hint}</p>`,
    buttons);
}
/* ---------- armes : équipement / retrait / fusion ---------- */
function chooseWeaponHero(w){
  const cands=G.team.map((m,i)=>({m,i})).filter(x=>!w.cls || x.m.cls===w.cls);
  if(!cands.length){ log(`⚠ Aucun héros de classe ${w.cls && CLASSES[w.cls]? CLASSES[w.cls].name:'?'} dans l'équipe pour manier ${w.name}.`,'#ef5350'); return; }
  showModal(`<h1>Équiper ${w.name}</h1>
    <p>${weaponStatLine(w)} — sur quel héros ?</p>`,
    cands.map(x=>({label:`${x.m.emoji} ${x.m.name}<span class="sub">${CLASSES[x.m.cls].name}${x.m.evo?' évolué':''} • ${x.m.hp}/${x.m.maxhp} PV • niveau ${x.m.level}</span>`,
      cb:()=>{ equipWeapon(x.i, w); }}))
    .concat([{label:'↩ Annuler', cb:()=>{}}]));
}
function equipWeapon(i, w){
  const m=G.team[i]; if(!m || !w) return;
  const idx=(G.bag.weapons||[]).indexOf(w); if(idx<0) return;   // uniquement depuis le sac
  if(w.cls && w.cls!==m.cls){ log(`⚠ ${m.name} (${CLASSES[m.cls].name}) ne peut pas manier ${w.name} (${CLASSES[w.cls].name}).`,'#ef5350'); return; }
  G.bag.weapons.splice(idx,1);
  if(m.weapon) G.bag.weapons.push(m.weapon);
  m.weapon=w;
  log(`🗡 ${m.name} équipe ${w.name} — ${weaponStatLine(w)}.`,'#ffd54f');
  updateHUD();
}
function unequipWeapon(i){
  const m=G.team[i]; if(!m || !m.weapon) return;
  G.bag.weapons=G.bag.weapons||[];
  G.bag.weapons.push(m.weapon);
  log(`🗡 ${m.name} range ${m.weapon.name} dans le sac (mains nues).`,'#8d8d99');
  m.weapon=null;
  updateHUD();
}
function fuseWeapons(name, lvl){
  if(lvl>=MAXFUSE) return;
  const idxs=(G.bag.weapons||[]).map((w,i)=>w.name===name && (w.lvl||1)===lvl? i:-1).filter(i=>i>=0);
  if(idxs.length<2) return;
  const w1=G.bag.weapons[idxs[0]];
  G.bag.weapons.splice(idxs[1],1); G.bag.weapons.splice(idxs[0],1);
  const nw=Object.assign({}, w1, {lvl:lvl+1});
  G.bag.weapons.push(nw);
  log(`⚗ FUSION : deux ${w1.name} (niv ${lvl}) → une niv ${lvl+1} — ${weaponStatLine(nw)} !`,'#ffd54f');
}
/* ---------- artéfacts : équipement / retrait / fusion ---------- */
function chooseArtifactHero(art){
  const a=ARTIFACTS.find(x=>x.id===art.id), L=art.lvl||1;
  showModal(`<h1>Équiper ${a.emoji} ${a.name} ${lvlTag(L)}</h1>
    <p>${artifactEffect(a,L)} — sur quel héros ?</p>`,
    G.team.map((m,i)=>({label:`${m.emoji} ${m.name} (${m.artifacts.length}/${ARTIFACT_SLOTS})<span class="sub">${CLASSES[m.cls].name}${m.evo?' évolué':''} • ${m.hp}/${m.maxhp} PV • niveau ${m.level}</span>`,
      cb:()=>{ equipArtifact(i, art); }}))
    .concat([{label:'↩ Annuler', cb:()=>{}}]));
}
function equipArtifact(i, art){
  const m=G.team[i]; if(!m || !art) return;
  if(m.artifacts.length>=ARTIFACT_SLOTS){ log(`⚠ ${m.name} n'a plus d'emplacement d'artéfact libre (${ARTIFACT_SLOTS} max).`,'#ef5350'); return; }
  const idx=G.bag.artifacts.indexOf(art);
  if(idx<0) return;
  G.bag.artifacts.splice(idx,1);
  m.artifacts.push({id:art.id, lvl:art.lvl||1});
  const a=ARTIFACTS.find(x=>x.id===art.id), L=art.lvl||1;
  if(art.id==='coeur'){ m.maxhp+=40*L; m.hp+=40*L; }
  if(art.id==='larme'){ m.maxmp+=25*L; syncMana(); G.mana=Math.min(G.manaMax, G.mana+25*L); }
  log(`🔷 ${m.name} équipe ${a.emoji} ${a.name} ${lvlTag(L)} ! (${artifactEffect(a,L)})`,'#ffd54f');
  updateHUD();
}
function unequipArtifact(i, art){
  const m=G.team[i]; if(!m || !art) return;
  const idx=m.artifacts.indexOf(art);
  if(idx<0) return;
  m.artifacts.splice(idx,1);
  G.bag.artifacts.push({id:art.id, lvl:art.lvl||1});
  const L=art.lvl||1;
  if(art.id==='coeur'){ m.maxhp=Math.max(1,m.maxhp-40*L); m.hp=Math.min(m.hp,m.maxhp); }
  if(art.id==='larme'){ m.maxmp=Math.max(1,m.maxmp-25*L); syncMana(); }
  const a=ARTIFACTS.find(x=>x.id===art.id);
  log(`🔷 ${m.name} retire ${a.emoji} ${a.name} ${lvlTag(L)} (retour au sac).`,'#8d8d99');
  updateHUD();
}
function fuseArtifacts(id, lvl){
  if(lvl>=MAXFUSE) return;
  const idxs=G.bag.artifacts.map((a,i)=>a.id===id && (a.lvl||1)===lvl? i:-1).filter(i=>i>=0);
  if(idxs.length<2) return;
  G.bag.artifacts.splice(idxs[1],1); G.bag.artifacts.splice(idxs[0],1);
  G.bag.artifacts.push({id, lvl:lvl+1});
  const a=ARTIFACTS.find(x=>x.id===id);
  log(`⚗ FUSION : deux ${a.emoji} ${a.name} (niv ${lvl}) → un niv ${lvl+1} — ${artifactEffect(a,lvl+1)} !`,'#ffd54f');
}
/* ---------- TOUT FUSIONNER : fusionne en cascade TOUS les doublons du sac ---------- */
/* compte les fusions possibles (simulation, en cascade : 4× niv 1 → 1× niv 3 = 3 fusions) */
function countFusions(){
  const count=(items, keyOf)=>{
    const g={};
    items.forEach(it=>{ const k=keyOf(it); g[k]=(g[k]||0)+1; });
    let n=0, again=true;
    while(again){
      again=false;
      for(const k in g){
        const L=+k.split('|')[1];
        if(g[k]>=2 && L<MAXFUSE){
          g[k]-=2; n++;
          const nk=k.split('|')[0]+'|'+(L+1);
          g[nk]=(g[nk]||0)+1;
          again=true;
        }
      }
    }
    return n;
  };
  return count(G.bag.weapons||[], w=>w.name+'|'+(w.lvl||1))
       + count(G.bag.artifacts||[], a=>a.id+'|'+(a.lvl||1));
}
/* exécute toutes les fusions possibles (armes puis artéfacts, en cascade) */
function fuseAll(){
  let fw=0, fa=0, again=true;
  while(again){
    again=false;
    const wg={};
    (G.bag.weapons||[]).forEach(w=>{ const k=w.name+'|'+(w.lvl||1); wg[k]=(wg[k]||0)+1; });
    for(const k in wg){
      const parts=k.split('|');
      if(wg[k]>=2 && +parts[1]<MAXFUSE){ fuseWeapons(parts[0], +parts[1]); fw++; again=true; }
    }
    const ag={};
    (G.bag.artifacts||[]).forEach(a=>{ const k=a.id+'|'+(a.lvl||1); ag[k]=(ag[k]||0)+1; });
    for(const k in ag){
      const parts=k.split('|');
      if(ag[k]>=2 && +parts[1]<MAXFUSE){ fuseArtifacts(parts[0], +parts[1]); fa++; again=true; }
    }
  }
  const total=fw+fa;
  if(total>0)
    log(`⚗ TOUT FUSIONNER : ${total} fusion${total>1?'s':''} réussie${total>1?'s':''} — ${fw} arme${fw>1?'s':''} et ${fa} artéfact${fa>1?'s':''} du sac regroupés au maximum !`,'#ffd54f');
  else
    log('⚗ Rien à fusionner : aucun doublon d\'arme ou d\'artéfact dans le sac.','#8d8d99');
  updateHUD();
}
function craftPotion(id){
  const r=RECIPES.find(x=>x.id===id); if(!r) return;
  const can=Object.keys(r.ing).every(k=>(G.bag.ing[k]||0)>=r.ing[k]);
  if(!can){ log(`⚠ Ingrédients insuffisants pour la ${r.name}.`,'#ef5350'); return; }
  for(const k in r.ing) G.bag.ing[k]-=r.ing[k];
  G.potions[id]=(G.potions[id]||0)+1;
  log(`🧪 ${r.name} fabriquée ! (${r.desc})`,'#4fc3f7');
}
function usePotion(id){
  const r=RECIPES.find(x=>x.id===id); if(!r || (G.potions[id]||0)<=0) return;
  const p=G.player;
  /* 🕯️ Potion de Résurrection : validée AVANT consommation (délai 5 étages) */
  if(id==='revive'){
    if(G.floor<G.reviveReady){
      log(`🕯️ La Potion de Résurrection n'est pas prête : réutilisable à partir de l'étage ${G.reviveReady} (vous êtes à l'étage ${G.floor}).`,'#ef5350');
      return;
    }
    const kos=G.team.filter(m=>m.hp<=0);
    if(!kos.length){ log('🕯️ Aucun héros tombé à réanimer — toute l\'équipe est debout !','#8d8d99'); return; }
    chooseReviveHero(kos);
    return;
  }
  /* 🧪 limite : 3 potions max par étage (hors 🕯️ Résurrection, déjà limitée par son délai) */
  if(id!=='revive' && G.potUsed>=3){
    log(`⛔ Quota de potions atteint pour cet étage (3/3) — il sera remis à zéro à la descente suivante.`,'#ef5350');
    return;
  }
  G.potions[id]--;
  if(id!=='revive') G.potUsed++;
  switch(id){
    case 'soin':    healPlayer(Math.round(p.maxhp*0.35)); break;
    case 'mana':    { syncMana(); const g=Math.min(G.manaMax-G.mana, Math.round(G.manaMax*0.5)); G.mana+=g; log('💙 Potion de Mana : +'+g+' mana au réservoir de l\'équipe.','#4fc3f7'); break; }
    case 'purifie': p.statuses.poison=0; p.statuses.burn=0; p.statuses.curse=0; healPlayer(Math.round(p.maxhp*0.10)); log('✨ Élixir Purifiant : poison, brûlure et malédiction levés.','#ffd54f'); break;
    case 'force':   applyBuff(p,'rage',3,1.3); log('💢 Philtre de Furie : +30% dégâts (3t).','#ff8a65'); screenFlash('blue'); break;
    case 'bouclier':applyBuff(p,'def',3,0.5); log('🛡 Breuvage du Bastion : -50% dégâts subis (3t).','#90caf9'); screenFlash('blue'); break;
  }
  updateHUD();
}

/* ---------- 🕯️ Résurrection : choisir le héros tombé à réveiller ---------- */
function chooseReviveHero(kos){
  const buttons=[];
  kos.forEach(m=>{
    buttons.push({label:`🕯️ Réanimer ${m.emoji} ${m.name} <span class="sub">niveau ${m.level} • ${m.maxhp} PV max — se relève à 50% PV</span>`,
      cb:()=>{
        if((G.potions.revive||0)<=0) return;
        G.potions.revive--;
        G.reviveReady=G.floor+5;               // une utilisation tous les 5 étages
        m.hp=Math.round(m.maxhp*0.5);
        m.statuses={burn:0,curse:0,def:0,rage:0,dodge:0,poison:0,stun:0,slow:0,anchor:0};
        log(`🕯️ RÉSURRECTION : ${m.emoji} ${m.name} se relève avec ${m.hp}/${m.maxhp} PV ! Prochaine utilisation possible à l'étage ${G.reviveReady}.`,'#ffd54f');
        floatText(m.x,m.y,'RÉANIMÉ !','#ffd54f');
        screenFlash('yellow');
        updateHUD();
      }});
  });
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  showModal(`<h2>🕯️ Potion de Résurrection</h2>
    <p>Quel héros faut-il réveiller ? Il reviendra en réserve avec <b>50 % de ses PV max</b>,
    débarrassé de ses malus.</p>`, buttons);
}
