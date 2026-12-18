'use strict';
/* =========================================================================
   MODALES
   ========================================================================= */
const overlay=$('overlay'), modal=$('modal');
let modalOpen=false;
function showModal(html, buttons){
  modalOpen=true; G.state='modal';
  modal.innerHTML=html;
  const mkBtn=b=>{
    const el=document.createElement('button');
    el.className='btn'+(b.cls? ' '+b.cls:''); el.innerHTML=b.label;
    el.onclick=()=>{ overlay.style.display='none'; modalOpen=false; G.state='play'; b.cb&&b.cb(); updateHUD(); };
    return el;
  };
  /* la croix de fermeture (cls 'xclose') est rendue EN PREMIER : sticky en haut
     à droite, elle reste visible même quand la modale est défilée */
  buttons.filter(b=>b.cls==='xclose').forEach(b=>{
    modal.insertBefore(mkBtn(b), modal.firstChild);
  });
  buttons.filter(b=>b.cls!=='xclose').forEach(b=>{
    if(b.raw){ // bloc de contenu brut : permet d'intercaler du HTML et des boutons
      const d=document.createElement('div');
      d.innerHTML=b.raw;
      modal.appendChild(d);
      return;
    }
    modal.appendChild(mkBtn(b));
  });
  overlay.style.display='flex';
}

/* ---------- File de modales : niveau, recrue et évolution peuvent se déclencher
   en cascade (ex : sort de zone qui tue le Fragment) — elles s'enchaînent proprement ---------- */
function pumpModals(){
  if(modalOpen || !G.modalQueue.length) return;
  if(G.state==='dead' || G.state==='win'){ G.modalQueue.length=0; return; }
  const q=G.modalQueue.shift();
  if(q.tag==='level'){
    if(G.pendingLevels>0) openLevelUp();
  } else showModal(q.html, q.buttons);
}
function queueModal(html, buttons, tag){
  G.modalQueue.push({html, buttons, tag});
  pumpModals();
}
function queueLevelUp(){
  if(G.pendingLevels<=0) return;
  if(modalOpen || G.modalQueue.some(q=>q.tag==='level')) return; // sera relancée à la fermeture
  G.modalQueue.push({tag:'level'});
  pumpModals();
}

/* ---------- Tutoriel de début de partie (après le choix de la classe) ---------- */
const TUTO_PAGES=[
  { title:'⚔ Bienvenue, héros !',
    html:`<p>Vous allez descendre les <b>150 étages</b> des donjons pour affronter le
      <b style="color:#ba68c8">🌌 Dieu du Chaos</b>. Une épopée longue et dangereuse…</p>
    <p>📌 Chaque étage est hanté par une <b>bande de monstres</b> : vous devez les <b>tuer tous</b>
      pour ouvrir le <b style="color:#ce93d8">🌀 portail violet</b> et descendre.</p>
    <p>🔮 Tous les <b>10 étages</b>, un <b>Fragment du Dieu du Chaos</b> garde le passage : le
      portail reste <b>scellé 🔒</b> jusqu'à sa mort. Il laisse toujours un artéfact… et bien plus.</p>` },
  { title:'🎮 Comment jouer',
    html:`<p>⌨ <b>ZQSD / WASD / Flèches</b> : se déplacer. Marchez sur un ennemi adjacent pour le
      <b>frapper au corps à corps</b>.</p>
    <p><b>⏩ MAINTENEZ SHIFT + UNE DIRECTION</b> pour programmer une <b>avance différée</b> :
      elle s'exécute <b>à la fin du tour, après votre attaque</b> — frappez puis reculez d'une
      case dans le même tour ! Un badge en haut au milieu de l'écran vous la rappelle
      (Shift + même direction pour annuler).</p>
    <p>🖱 <b>Clic gauche sur un monstre</b> : attaque de base (<b>0 mana</b>) à la portée de votre
      classe — de loin pour un 🏹 archer, de près pour un 🛡️ tank.</p>
    <p>✦ <b>Touches 1 à 8</b> : compétences (elles coûtent du <b style="color:#4fc3f7">mana</b>,
      réservoir partagé par toute l'équipe). <b>Espace</b> : attendre un tour.</p>
    <p>👥 <b>T</b> : équipe • 🧪 <b>P</b> : labo &amp; potions • la <b>❓ aide</b> et le <b>📜 journal</b>
      (bas de l'écran) se replient d'un clic.</p>` },
  { title:'💪 Devenir plus fort',
    html:`<p>⭐ Chaque niveau gagné permet d'<b>améliorer une compétence</b> (+25 % de dégâts par rang).</p>
    <p>🗡 Une <b>arme</b> vous est offerte à chaque descente : équipez-la ou gardez-la dans le sac.
      Dans le 🧪 labo, <b>cliquez sur un objet</b> pour l'équiper, le retirer ou le <b>fusionner</b>
      (2 exemplaires identiques → rang supérieur, jusqu'à ★ 8).</p>
    <p>🔮 Vaincre un <b>Fragment</b> fait rejoindre une <b>recrue</b> à votre équipe (4 héros max —
      changez de héros actif via 👥 ou les icônes sous le labo) et, tous les <b>2 Fragments</b>,
      offre une <b>évolution</b> de classe avec 3 nouveaux sorts.</p>` },
  { title:'☠ Survivre',
    html:`<p>🎨 Le <b>contour de l'écran</b> vous informe : <b style="color:#ef5350">rouge</b> = dégât subi •
      <b style="color:#4fc3f7">bleu</b> = buff gagné • <b style="color:#9ccc65">vert</b> = soin •
      <b style="color:#ffd54f">jaune</b> = résurrection.</p>
    <p>🐉 Les monstres frappent à <b>3 cases</b> (le Dieu du Chaos : 5) et vous repèrent à
      <b>16 cases</b> — mais jamais à travers les <b>murs</b> : un couloir reste un abri.</p>
    <p>🧪 Butinez les <b>ingrédients</b> sur les monstres pour fabriquer des <b>potions</b> au labo
      (soin, mana, régénération…) — la 🕯️ <b>Potion de Résurrection</b> réanime un héros tombé.</p>
    <p>💾 La partie est <b>sauvegardée automatiquement</b> à chaque étage. Si <b>toute</b> l'équipe
      tombe, c'est fini… Bonne chance ! ⚔</p>` },
];
function showTutorial(page=0){
  const pg=TUTO_PAGES[page];
  const buttons=[];
  if(page>0)                    buttons.push({label:'◀ Précédent', cb:()=>showTutorial(page-1)});
  if(page<TUTO_PAGES.length-1)  buttons.push({label:'Suivant ▶ <span class="sub">page '+(page+2)+'/'+TUTO_PAGES.length+'</span>', cb:()=>showTutorial(page+1)});
  else                          buttons.push({label:'⚔ Commencer l\'aventure !', cb:()=>log('📜 Tutoriel terminé — bonne chance, héros !','#ffd54f')});
  buttons.push({label:'✖', cls:'xclose', cb:()=>{}});
  showModal(`<h1>${pg.title}</h1>${pg.html}
    <p style="color:#8d8d99;text-align:center">— tutoriel, page ${page+1}/${TUTO_PAGES.length} —</p>`, buttons);
}

function showClassSelect(){
  G.state='modal';
  let html=`<h1>⚔ ROYAUMES DU CHAOS ⚔</h1>
    <p>Descendez les 150 étages des donjons et affrontez le <b style="color:#ba68c8">Dieu du Chaos</b>.
    Chaque étage est hanté par une bande de monstres : <b>tuez-les tous</b> pour ouvrir le portail.
    Tous les 10 étages, un <b style="color:#ce93d8">Fragment du Dieu</b> garde le passage.
    Choisissez votre voie :</p><div class="classes">`;
  for(const id in CLASSES){
    const c=CLASSES[id], s0=SKILLS[id][0];
    html+=`<div class="ccard" data-cls="${id}">
      <div class="cemoji">${c.emoji}</div><h2>${c.name}</h2>
      <div class="cstats">PV ${c.hp} (+${c.hpG}/niv) • Mana ${c.mp} (+${c.mpG}/niv) • Att ${c.atk}</div>
      <p class="cdesc">${c.desc}</p>
      <p class="cdesc" style="color:#8d8d99">Compétence de départ : <b style="color:#ffd54f">${s0.name}</b> ${typeTag(s0.type)}</p>
    </div>`;
  }
  html+='</div>';
  modal.innerHTML=html;
  overlay.style.display='flex';
  modal.querySelectorAll('.ccard').forEach(el=>{
    el.onclick=()=>{
      overlay.style.display='none';
      startGame(el.dataset.cls);
      showTutorial();   // 📜 tutoriel de début de partie (4 pages, fermable à tout moment)
    };
  });

  /* --- zone sauvegarde : continuer / charger --- */
  const zone=document.createElement('div');
  zone.className='loadzone';
  const local=readLocalSave();
  const localOk=local && (
    ((local.v>=2 && local.v<=SAVE_V) && Array.isArray(local.team) && local.team.length && CLASSES[local.team[0].cls])
    || ((local.v===1 || local.v===2) && local.player && CLASSES[local.player.cls]));
  if(localOk){
    const first=local.v>=2? local.team[local.activeIdx||0] : local.player;
    const c=CLASSES[first.cls];
    const extra=local.v>=2 && Array.isArray(local.team) && local.team.length>1? ` + ${local.team.length-1} compagnon${local.team.length>2?'s':''}` : '';
    const b=document.createElement('button');
    b.className='btn';
    b.innerHTML=`📂 Continuer la partie <span class="sub">${c.emoji} ${c.name} niveau ${first.level}${extra} • étage ${local.floor} — sauvegarde du navigateur</span>`;
    b.onclick=()=>{
      try{ loadGame(local); }
      catch(e){ showSaveError(); }
    };
    zone.appendChild(b);
  }
  const bf=document.createElement('button');
  bf.className='btn';
  bf.innerHTML=`📁 Charger une partie depuis un fichier… <span class="sub">Sélectionnez un fichier .json précédemment téléchargé</span>`;
  bf.onclick=()=>{ try{ $('loadFile').click(); }catch(e){} };
  zone.appendChild(bf);
  modal.appendChild(zone);
}

/* ---------- Montée de niveau ---------- */
function gainXp(n){
  /* ⭐ Lot 27 : XP PARTAGÉE — chaque héros VIVANT de l'équipe gagne l'XP
     complète du monstre vaincu, même les réservistes qui n'ont pas porté
     le coup fatal. Le héros actif choisit sa récompense (compétence /
     amélioration) via la modale ; les réservistes appliquent
     automatiquement les gains de stats (un message résume la montée). */
  for(const h of G.team){
    if(h.hp<=0) continue;                    // 💀 KO : pas d'XP tant qu'il n'est pas ressuscité
    h.xp+=n;
    if(h===G.player){
      while(h.xp>=xpNext(h.level)){
        h.xp-=xpNext(h.level);
        h.level++;
        h.maxhp+=h.hpG; h.hp=Math.min(h.maxhp, h.hp+Math.round(h.maxhp*0.5));
        h.maxmp+=h.mpG; syncMana(); G.mana=Math.min(G.manaMax, G.mana+Math.round(h.maxmp*0.5));
        G.pendingLevels++;
        log(`🌟 NIVEAU ${h.level} ! +${h.hpG} PV max, +${h.mpG} mana max (réservoir de l'équipe).`, '#ffd54f');
      }
    } else {
      let gained=0;
      while(h.xp>=xpNext(h.level)){
        h.xp-=xpNext(h.level);
        h.level++;
        h.maxhp+=h.hpG; h.hp=Math.min(h.maxhp, h.hp+Math.round(h.maxhp*0.5));
        h.maxmp+=h.mpG; gained++;
      }
      if(gained){
        syncMana();
        log(`🌟 ${h.emoji} ${h.name} (réserve) atteint le niveau ${h.level} ! +${gained*h.hpG} PV max, +${gained*h.mpG} mana max de réservoir.`, '#ffd54f');
      }
    }
  }
  queueLevelUp();
}
function openLevelUp(){
  const p=G.player;
  G.pendingLevels--;
  const all=skillPool(p), known=p.skills.map(s=>s.def.id);
  const unlearned=all.filter(s=>!known.includes(s.id));
  let html=`<h1>🌟 Niveau ${p.level} atteint !</h1>
    <p>Gain automatique : <b>+${p.hpG} PV max</b> et <b>+${p.mpG} mana max</b> (déjà appliqués).</p>
    <p>Choisissez votre récompense${G.pendingLevels>0?` <i>(encore ${G.pendingLevels} après celle-ci)</i>:` : ':'}</p>
    <h3>📖 Apprendre une nouvelle compétence</h3>`;
  const buttons=[];
  if(unlearned.length){
    unlearned.slice(0,3).forEach(s=>{
      buttons.push({label:`✨ ${s.name} — ${s.mana} mana, dég ${s.dmg||'—'}<span class="sub">${s.desc}</span>`,
        cb:()=>{ p.skills.push({def:s,up:0,cool:0}); log(`📖 Appris : ${s.name} !`, '#ffd54f'); afterLevelChoice(); }});
    });
  } else {
    html+='<p style="color:#8d8d99"><i>Toutes les compétences de votre classe sont déjà acquises.</i></p>';
  }  html+='<h3>⚡ Améliorer une compétence (+25% dégâts)</h3>';
  const upgradable=p.skills.filter(sk=>sk.up<MAXUP);
  if(upgradable.length===0 && unlearned.length===0){
    html+='<p style="color:#8d8d99"><i>Toutes vos compétences sont au rang maximum.</i></p>';
  }
  upgradable.forEach(sk=>{
    buttons.push({label:`⬆ ${sk.def.name} ${sk.up>0?'(actuel +'+sk.up*25+'%)':''}<span class="sub">Dégâts actuels : ${sk.def.dmg? skillDmg(sk):'—'} → ${sk.def.dmg? Math.round(skillDmg(sk)*1.25):'—'} (max +${MAXUP*25}%)</span>`,
      cb:()=>{ sk.up++; log(`⚡ ${sk.def.name} améliorée ! (+25% dégâts)`, '#9ccc65'); afterLevelChoice(); }});
  });
  if(unlearned.length===0 && upgradable.length===0){
    buttons.push({label:`💪 Entraînement physique <span class="sub">+15 PV max et +5 mana max en permanence</span>`,
      cb:()=>{ p.maxhp+=15; p.hp+=15; p.maxmp+=5; syncMana(); G.mana=Math.min(G.manaMax, G.mana+5); log('💪 +15 PV max, +5 mana max (réservoir de l\'équipe).', '#9ccc65'); afterLevelChoice(); }});
  }
  showModal(html, buttons);
}
function afterLevelChoice(){
  queueLevelUp();
  updateHUD();
}

/* ---------- Arme de fin d'étage : part dans le sac, équipable/fusionnable au Labo ---------- */
function offerWeapon(){
  const p=G.player, w=genWeapon(G.floor, p.cls);
  G.bag.weapons.push(w);
  const ws=weaponSpecOf(w);
  showModal(`<h1>🗡 Butin de fin d'étage</h1>
    <p>En franchissant le portail, vous découvrez une arme digne de votre classe.
    Elle rejoint votre sac — à équiper maintenant, ou à équiper/fusionner plus tard dans le 🧪 Labo (touche P) :</p>
    <p style="font-size:16px;color:#ffd54f">${w.name} <i>(${CLASSES[p.cls].name})</i></p>
    <p>+${w.flat} attaque de base &nbsp;•&nbsp; +${w.pct}% dégâts des compétences</p>
    <p style="color:#ce93d8">Spécialité : ${ws.emoji} <b>${ws.name}</b> — ${weaponSpecDesc(w)}</p>`,
    [
      {label:'⚔ Équiper cette arme maintenant <span class="sub">votre arme actuelle part dans le sac</span>', cb:()=>{ equipWeapon(G.team.indexOf(p), w); }},
      {label:'🎒 Ranger dans le sac <span class="sub">à équiper ou fusionner plus tard via le 🧪 Labo</span>', cb:()=>{ log('🎒 '+w.name+' rangée dans le sac (🧪 Labo pour l\'équiper ou la fusionner).','#8d8d99'); }},
    ]);
}
