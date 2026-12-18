#!/usr/bin/env node
/* =========================================================================
   TESTS HEADLESS — Royaumes du Chaos
   -------------------------------------------------------------------------
   Charge le moteur du jeu (fichiers de js/, dans l'ordre du chargeur
   loader.js) dans un DOM factice
   (Node + vm), puis :
     1. vérifie les mécaniques (tests unitaires, asserts) ;
     2. simule des parties complètes avec un bot par classe — JOUEUR MOYEN-FORT
        (kite, sorts choisis par dégâts estimés, zones sur les essaims, potions
        au bon moment, anti-blocage) — pour juger l'équilibre.

   Usage :
     node test.js            → tests unitaires + 1 simulation par classe
     node test.js --sim 3    → tests unitaires + 3 simulations par classe
     node test.js --unit     → tests unitaires seuls
   ========================================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* ---------- 1. Charger le moteur : fichiers listés par loader.js ----------
   Chaque fichier est exécuté SÉPARÉMENT, dans l'ordre, comme le fait le
   navigateur : une fonction appelée au chargement d'un fichier doit donc être
   définie dans un fichier précédent. */
const loaderSrc = fs.readFileSync(path.join(__dirname, 'loader.js'), 'utf8');
const listMatch = loaderSrc.match(/const FILES = \[([\s\S]*?)\];/);
if (!listMatch) { console.error('✖ Liste FILES introuvable dans loader.js'); process.exit(1); }
const files = [...listMatch[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const orphans = fs.readdirSync(path.join(__dirname, 'js')).filter(f => f.endsWith('.js') && !files.includes(f));
if (orphans.length) { console.error('✖ Fichier(s) de js/ absent(s) de loader.js : ' + orphans.join(', ')); process.exit(1); }
const scripts = files.map(f => ({ name: 'js/' + f, src: fs.readFileSync(path.join(__dirname, 'js', f), 'utf8') }));

/* ---------- 2. DOM factice ---------- */
const ctxAny = new Proxy(function () {}, {
  get: (t, k) => {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'width' || k === 'height') return 100;
    return ctxAny;
  },
  set: () => true,
  apply: () => ctxAny,
});
function mkEl(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(), style: {}, dataset: {}, files: [],
    textContent: '', value: '', className: '', scrollTop: 0, scrollHeight: 0,
    onclick: null, onkeydown: null,
    _children: [], _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v); this._children = []; },
    get firstChild() { return this._children[0] || null; },
    get children() { return this._children; },
    appendChild(c) { this._children.push(c); return c; },
    insertBefore(c) { this._children.unshift(c); return c; },
    removeChild(c) { const i = this._children.indexOf(c); if (i >= 0) this._children.splice(i, 1); return c; },
    addEventListener() {}, removeEventListener() {}, focus() {}, click() {},
    getContext() { return ctxAny; },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  };
  return el;
}
const elems = new Map();
const docListeners = {};   // handlers document capturés (ex : keydown) → tests du vrai handler clavier
const documentStub = {
  getElementById: id => { if (!elems.has(id)) elems.set(id, mkEl()); return elems.get(id); },
  createElement: t => mkEl(t),
  addEventListener(t, f) { (docListeners[t] || (docListeners[t] = [])).push(f); },
  removeEventListener(t, f) { const a = docListeners[t]; if (a) { const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } },
  body: mkEl('body'),
};
const sandbox = {
  document: documentStub,
  addEventListener() {}, removeEventListener() {},
  innerWidth: 1024, innerHeight: 768,
  requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
  setTimeout() { return 0; }, clearTimeout() {},
  setInterval() { return 0; }, clearInterval() {},
  localStorage: {
    _s: {},
    getItem(k) { return (k in this._s) ? this._s[k] : null; },
    setItem(k, v) { this._s[k] = String(v); },
    removeItem(k) { delete this._s[k]; },
  },
  navigator: {}, performance: { now: () => Date.now() },
  console, Math, JSON, Date, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise,
};
vm.createContext(sandbox);

/* expose les symboles top-level du jeu pour les tests */
const expose = `
globalThis.__T = { G, CLASSES, MONSTERS, SKILLS, EVOLUTIONS, RANGE_CAP, TYPE_INFO,
  floorPool, makeMonster, manaCost, baseRange, damageMonster, startGame,
  castSkill, tryMove, endTurn, descend, monsterAt, spawnFloor, updateHUD,
  typeMult, elemBonus, cheb, healSilent, playerMelee, los, usePotion, craftPotion, setActive,
  showLaboModal, showWeaponMenu, showArtifactMenu, showTeamModal, wRankTag, fuseWeapons,
  countFusions, fuseAll, screenFlash, hurtPlayer, healPlayer, addAnim,
  monsterMeleeAttack, monsterRangedAttack, updateSkillbarAlpha, updateHudAlpha, showTutorial,
  HERO_SPRITES, EVO_SPRITES, EVO_ELEMENT, MONSTER_SPRITES, MONSTER_SCALE, SPRITES, heroSprite,
  SPRITE_DATA, WALL_SPRITE, applyBuff, updateBuffBar, queueMove,
  monsterAct, killMonster, meleeType, MONSTER_WEIGHT, stepToward, monCanEnter, gainXp, skillDmg,
  atkRange, sanitizeVitals, specVal, weaponStatLine, weaponSpecDesc, weaponFlat, weaponMult,
  get TILE(){ return T; },
  resetUI:()=>{ modalOpen=false; G.state='play'; G.modalQueue.length=0; G.afterModal=null; } };`;

try {
  for (const { name, src } of scripts) vm.runInContext(src, sandbox, { filename: name });
  vm.runInContext(expose, sandbox, { filename: 'test.js<expose>' });
} catch (e) {
  console.error('✖ Le moteur du jeu plante au chargement :', e);
  process.exit(1);
}
const T = sandbox.__T, G = T.G;

/* envoie un événement clavier au VRAI handler keydown du jeu (capturé par le stub) */
function key(e) { for (const f of docListeners.keydown || []) f({ key: e.key, shiftKey: !!e.shiftKey, repeat: !!e.repeat, preventDefault() {} }); }

/* ---------- 3. Mini framework d'asserts ---------- */
let passed = 0, failed = 0;
function ok(cond, label) {
  if (cond) { passed++; console.log('  ✓ ' + label); }
  else { failed++; console.log('  ✖ ' + label); }
}
function eq(a, b, label) { ok(Object.is(a, b), `${label} (${JSON.stringify(a)} ${Object.is(a, b) ? '==' : '!== ' + JSON.stringify(b)})`); }

/* ---------- 4. Tests unitaires ---------- */
function unitTests() {
  console.log('\n── Tests unitaires : progression des étages (150) ──');
  eq(T.floorPool(0).length, 0, 'floorPool(0) = aucun monstre (sanctuaire)');
  eq(T.floorPool(1).join(), 'goblin', 'étages 1-5 : goblins');
  eq(T.floorPool(5).join(), 'goblin', 'étage 5 : goblins');
  eq(T.floorPool(6).join(), 'orc,gelee', 'étage 6 : orcs + gelées');
  eq(T.floorPool(17).join(), 'orc,gelee,diablotin', 'étage 17 : orcs, gelées, diablotins');
  ok(T.floorPool(30).includes('dragon') && T.floorPool(30).includes('squelette'), 'étage 30 : dragons + squelettes');
  ok(T.floorPool(49).includes('goblin') && T.floorPool(49).includes('orc'), 'étage 49 : derniers goblins et orcs');
  ok(!T.floorPool(50).includes('goblin') && !T.floorPool(50).includes('orc'), 'étage 50 : plus de goblins ni orcs');
  ok(T.floorPool(60).includes('liche') && T.floorPool(60).includes('chevalier'), 'étage 60 : liches + chevaliers');
  ok(T.floorPool(90).includes('demon'), 'étage 90 : démons');
  ok(T.floorPool(99).includes('dragon') && T.floorPool(99).includes('liche') && T.floorPool(99).includes('chevalier'), 'étage 99 : derniers dragons, liches et chevaliers');
  ok(!T.floorPool(100).includes('dragon') && !T.floorPool(100).includes('liche') && !T.floorPool(100).includes('chevalier'), 'étage 100 : plus de dragons, liches ni chevaliers');
  ok(T.floorPool(100).includes('squelette') && T.floorPool(100).includes('demon'), 'étage 100 : squelettes + démons');
  ok(T.floorPool(120).includes('granddemon'), 'étage 120 : grands démons');
  eq(T.floorPool(144).join(), 'roidemon,hydre', 'étages 144-149 : gauntlet rois démons + hydres');
  eq(T.floorPool(149).join(), 'roidemon,hydre', 'étage 149 : rois démons + hydres');
  eq(T.floorPool(150).length, 0, 'floorPool(150) = vide (Dieu du Chaos géré à part)');

  console.log('\n── Tests unitaires : PV et dégâts des monstres (×1.3) ──');
  const g = T.makeMonster('goblin', 0, 0, 1);
  eq(g.maxhp, 26, 'goblin niv 1 : 26 PV (20 × 1.3)');
  eq(g.atk, 5, 'goblin niv 1 : 5 att (4 × 1.3)');
  const o = T.makeMonster('orc', 0, 0, 1);
  eq(o.maxhp, 49, 'orc niv 1 : 49 PV (38 × 1.3)');
  eq(o.atk, 7, 'orc niv 1 : 7 att (5 × 1.3 — Lot 29 : adouci)');
  const d = T.makeMonster('demon', 0, 0, 1);
  eq(d.maxhp, 75, 'démon niv 1 : 75 PV (58 × 1.3)');
  eq(d.atk, 16, 'démon niv 1 : 16 att (12 × 1.3)');
  const cg = T.makeMonster('chaosgod', 0, 0, 1);
  eq(cg.atk, 17, 'Dieu du Chaos niv 1 : 17 att (13 × 1.3)');
  const boss1 = T.makeMonster('fragment', 0, 0, 1, true, 1);
  eq(boss1.maxhp, Math.round(130 * 1.3 * 1.5), 'Fragment n°1 : PV = base × 1.3 × 1.5 (premiers bosses adoucis)');
  const boss5 = T.makeMonster('fragment', 0, 0, 1, true, 5);
  eq(boss5.maxhp, Math.round(130 * 1.3 * 2), 'Fragment n°5 : PV = base × 1.3 × 2 (boss standard)');

  console.log('\n── Tests unitaires : surcoût de mana non-mage (×1.5) ──');
  const mage = { cls: 'mage' }, tank = { cls: 'tank' }, epe = { cls: 'epeiste' }, arc = { cls: 'archer' };
  eq(T.manaCost(mage, { mana: 8 }), 8, 'mage : Boule de Feu 8 → 8 (tarif de base)');
  eq(T.manaCost(tank, { mana: 6 }), 9, 'tank : Frappe de Bouclier 6 → 9');
  eq(T.manaCost(epe, { mana: 8 }), 12, 'épeiste : Lame de Vent 8 → 12');
  eq(T.manaCost(arc, { mana: 3 }), 5, 'archer : Tir à l\'Arc 3 → 5');
  eq(T.manaCost(mage, { mana: 20 }), 20, 'mage : compétence chère 20 → 20');

  console.log('\n── Tests unitaires : vol de vie de l\'épeiste ──');
  /* mise en place : partie épeiste, monstres vidés, héros blessé */
  T.startGame('epeiste');
  const p = G.player;
  G.monsters = [];

  /* a) mise à mort sans menace → 10 % du coup fatal */
  p.hp = 10;
  let m1 = T.makeMonster('goblin', p.x + 1, p.y, 1);
  G.monsters.push(m1);
  let hpBefore = p.hp;
  let final = T.damageMonster(m1, m1.maxhp, 'normal');
  let expected = Math.min(p.maxhp - hpBefore, Math.round(final * 0.10));
  eq(p.hp - hpBefore, expected, `mise à mort isolée : +${p.hp - hpBefore} PV = 10 % du coup fatal (${final} dgts)`);
  ok(!G.monsters.includes(m1), 'le monstre tué est bien retiré du plateau');

  /* b) ennemi vivant à ≤ 3 cases → vol de vie réduit de moitié */
  p.hp = 10;
  let m2 = T.makeMonster('goblin', p.x + 1, p.y, 1);       // victime (adjacente)
  let menace = T.makeMonster('orc', p.x + 3, p.y, 1);      // menace vivante à 3 cases
  G.monsters.push(m2, menace);
  hpBefore = p.hp;
  final = T.damageMonster(m2, m2.maxhp, 'normal');
  expected = Math.min(p.maxhp - hpBefore, Math.round(final * 0.10 * 0.5));
  eq(p.hp - hpBefore, expected, `menace à 3 cases : +${p.hp - hpBefore} PV = vol de vie ÷ 2`);

  /* c) le squelette se relève → vol de vie ANNULÉ */
  p.hp = 10;
  let sq = T.makeMonster('squelette', p.x + 1, p.y, 1);
  G.monsters.push(sq);
  hpBefore = p.hp;
  T.damageMonster(sq, 999, 'normal');
  eq(p.hp, hpBefore, 'réanimation du squelette : aucun PV volé');
  ok(sq.hp > 0 && sq.revived, `le squelette s'est relevé (${sq.hp}/${sq.maxhp} PV)`);

  /* d) coup NON fatal → aucun vol de vie */
  p.hp = 10;
  let m3 = T.makeMonster('dragon', p.x + 1, p.y, 1);
  G.monsters.push(m3);
  hpBefore = p.hp;
  T.damageMonster(m3, 5, 'normal');
  eq(p.hp, hpBefore, 'coup non fatal : aucun PV volé');
  G.monsters = [];

  console.log('\n── Tests unitaires : portées et peuplement spécial ──');
  eq(T.baseRange({ cls: 'epeiste' }), 3, 'portée de base épeiste : 3');
  eq(T.baseRange({ cls: 'mage' }), 5, 'portée de base mage : 5');

  T.startGame('mage');
  G.floor = 10; G.monsters = []; G.exit = { x: 1, y: 1 };
  T.spawnFloor();
  ok(G.monsters.some(m => m.type === 'fragment' && m.isBoss), 'étage 10 : boss Fragment présent');
  const frag = G.monsters.find(m => m.type === 'fragment');
  eq(frag.mL, 2, 'Fragment n°1 : niveau fixe 2 (adouci, calé sur la progression)');
  ok(G.exitLocked, 'étage 10 : portail scellé par le boss');
  G.floor = 150; G.monsters = [];
  T.spawnFloor();
  ok(G.monsters.some(m => m.type === 'chaosgod'), 'étage 150 : le Dieu du Chaos est présent');
  G.floor = 1; G.monsters = [];
}

/* ---------- 4octo. Tests unitaires : génération 2×2 (sprites héros 1×2) ---------- */
function genTests() {
  console.log('\n── Tests unitaires : passages 2×2 minimum (génération d\'étage) ──');
  for (let run = 0; run < 5; run++) {
    T.startGame('mage');
    T.resetUI();
    /* 1. toute case praticable fait partie d'un carré 2×2 ouvert (sans mur —
       l'eau compte comme ouverte : un sprite qui déborde sur un lac rend bien,
       Lot 30) */
    const open2 = v => v === 0 || v === 2;
    let narrow = [];
    for (let y = 1; y < 49; y++) for (let x = 1; x < 49; x++) {
      if (G.map[y][x] !== 0) continue;
      const ok2 = (open2(G.map[y][x+1])&&open2(G.map[y+1][x])&&open2(G.map[y+1][x+1]))
                || (open2(G.map[y][x-1])&&open2(G.map[y+1][x])&&open2(G.map[y+1][x-1]))
                || (open2(G.map[y-1][x])&&open2(G.map[y][x+1])&&open2(G.map[y-1][x+1]))
                || (open2(G.map[y-1][x])&&open2(G.map[y][x-1])&&open2(G.map[y-1][x-1]));
      if (!ok2) narrow.push(x + ',' + y);
    }
    eq(narrow.length, 0, `run ${run + 1} : aucune case hors d'un carré 2×2 (étroites : ${narrow.slice(0, 4).join(' ') || 'aucune'})`);
    /* 2. la carte reste connexe : BFS depuis le héros atteint TOUTE case ouverte */
    const seen = Array.from({ length: 50 }, () => Array(50).fill(false));
    const q = [[G.player.x, G.player.y]];
    seen[G.player.y][G.player.x] = true;
    let reached = 0, total = 0;
    while (q.length) {
      const [cx, cy] = q.pop(); reached++;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx>=0&&ny>=0&&nx<50&&ny<50&&G.map[ny][nx]===0&&!seen[ny][nx]) { seen[ny][nx]=true; q.push([nx,ny]); }
      }
    }
    for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) if (G.map[y][x] === 0) total++;
    eq(reached, total, `run ${run + 1} : connexité préservée (${reached}/${total} cases atteignables)`);
    /* 3. le portail est atteignable */
    ok(seen[G.exit.y][G.exit.x], `run ${run + 1} : le portail est accessible depuis le départ`);
  }
  G.floor = 1; G.monsters = [];
  T.resetUI();
}

/* ---------- 4bis. Tests d'intégration : menus du labo (armes & artéfacts) ---------- */
function laboTests() {
  console.log('\n── Tests d\'intégration : menus d\'objets du labo ──');
  const modal = documentStub.getElementById('modal');
  const findBtn = re => modal._children.filter(c => typeof c.onclick === 'function')
    .find(c => re.test(String(c.innerHTML)));

  T.startGame('mage');
  T.resetUI();
  G.bag.weapons = [
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
  ];
  G.bag.artifacts = [{ id: 'coeur', lvl: 1 }, { id: 'coeur', lvl: 1 }];

  /* rangs d'arme 1-8 */
  eq(T.wRankTag({ lvl: 1 }), 'rang 1/8 ★☆☆☆☆☆☆☆', 'wRankTag : rang 1 sur 8 (étoiles)');
  eq(T.wRankTag({ lvl: 8 }), 'rang 8/8 ★★★★★★★★', 'wRankTag : rang MAX 8 sur 8');
  eq(T.wRankTag({}), 'rang 1/8 ★☆☆☆☆☆☆☆', 'wRankTag : arme sans niveau → rang 1');

  /* labo : entrées cliquables */
  T.showLaboModal();
  const wEntry = findBtn(/Lame Test/);
  ok(!!wEntry, 'labo : l\'arme du sac est une entrée cliquable');
  const aEntry = findBtn(/Cœur de Titan/);
  ok(!!aEntry, 'labo : l\'artéfact du sac est une entrée cliquable');

  /* menu de l'arme : équiper / fusionner / spécialité */
  wEntry.onclick();
  ok(/rang 1\/8/.test(modal._html), 'menu de l\'arme : rang 1/8 affiché');
  ok(/Spécialité/.test(modal._html) && /Vampirique/.test(modal._html), 'menu de l\'arme : spécialité affichée');
  ok(!!findBtn(/Équiper cette arme/), 'menu de l\'arme : bouton Équiper');
  const wFuse = findBtn(/Fusionner 2×/);
  ok(!!wFuse, 'menu de l\'arme : bouton Fusionner (2 exemplaires identiques)');
  wFuse.onclick();
  ok(G.bag.weapons.length === 1 && G.bag.weapons[0].lvl === 2, 'fusion depuis le menu : il reste 1 arme, rang 2');
  ok(/rang 2\/8/.test(T.wRankTag(G.bag.weapons[0])), 'l\'arme fusionnée est de rang 2/8');

  /* équipement de l'arme via le menu */
  T.showLaboModal();
  findBtn(/Lame Test/).onclick();
  findBtn(/Équiper cette arme/).onclick();
  const heroW = findBtn(/🧙|Mage/);
  ok(!!heroW, 'équipement de l\'arme : choix du héros proposé');
  heroW.onclick();
  ok(G.player.weapon && G.player.weapon.name === 'Lame Test' && G.player.weapon.lvl === 2, 'l\'arme de rang 2 est équipée sur le héros');

  /* menu de l'artéfact : équiper / fusionner / retirer */
  T.showLaboModal();
  findBtn(/Cœur de Titan/).onclick();
  ok(/Niveau 1\/8/.test(modal._html), 'menu de l\'artéfact : niveau 1/8 affiché');
  ok(!!findBtn(/Équiper/), 'menu de l\'artéfact : bouton Équiper');
  const aFuse = findBtn(/Fusionner 2×/);
  ok(!!aFuse, 'menu de l\'artéfact : bouton Fusionner');
  aFuse.onclick();
  ok(G.bag.artifacts.length === 1 && G.bag.artifacts[0].lvl === 2, 'fusion de l\'artéfact : il reste 1 artéfact, niveau 2');

  T.showLaboModal();
  findBtn(/Cœur de Titan/).onclick();
  findBtn(/Équiper/).onclick();
  const heroA = findBtn(/🧙|Mage/);
  ok(!!heroA, 'équipement de l\'artéfact : choix du héros proposé');
  const maxhpBefore = G.player.maxhp;
  heroA.onclick();
  ok(G.player.artifacts.some(a => a.id === 'coeur' && a.lvl === 2), 'l\'artéfact niveau 2 est équipé');
  eq(G.player.maxhp - maxhpBefore, 80, 'Cœur de Titan niv 2 : +80 PV max (40 × 2)');

  /* retrait de l'artéfact via le menu de l'artéfact équipé */
  T.showLaboModal();
  findBtn(/Cœur de Titan/).onclick();
  const retirer = findBtn(/Retirer/);
  ok(!!retirer, 'menu de l\'artéfact équipé : bouton Retirer');
  retirer.onclick();
  ok(!G.player.artifacts.length && G.bag.artifacts.some(a => a.id === 'coeur' && a.lvl === 2), 'l\'artéfact est retiré et retourne au sac');

  /* TOUT FUSIONNER : bouton + fusion en cascade (armes et artéfacts) */
  G.bag.weapons = [
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
    { name: 'Lame Test', flat: 5, pct: 30, epic: false, floor: 1, spec: 'vampirique', cls: 'mage', lvl: 1 },
  ];
  G.bag.artifacts = [{ id: 'coeur', lvl: 1 }, { id: 'coeur', lvl: 1 }];
  eq(T.countFusions(), 4, 'countFusions : 4× lame rang 1 + 2× cœur niv 1 = 4 fusions en cascade');
  T.resetUI();  // le clic « Retirer » avait rouvert le labo dans son callback
  T.showLaboModal();
  const allBtn = findBtn(/TOUT FUSIONNER/);
  ok(!!allBtn, 'labo : bouton TOUT FUSIONNER présent (compte les fusions possibles)');
  ok(/\(4 fusions possibles\)/.test(String(allBtn.innerHTML)), 'TOUT FUSIONNER : le bouton affiche le compte (4)');
  allBtn.onclick();
  ok(G.bag.weapons.length === 1 && G.bag.weapons[0].lvl === 3, 'TOUT FUSIONNER : 4 lames rang 1 → 1 lame rang 3 (cascade)');
  ok(G.bag.artifacts.length === 1 && G.bag.artifacts[0].lvl === 2, 'TOUT FUSIONNER : 2 cœurs niv 1 → 1 cœur niv 2');
  eq(T.countFusions(), 0, 'countFusions : plus rien à fusionner après TOUT FUSIONNER');
  T.showLaboModal();
  ok(!findBtn(/TOUT FUSIONNER/), 'labo : bouton TOUT FUSIONNER absent quand il n\'y a aucune fusion possible');
  T.fuseAll();  // sans doublons : ne fait rien, ne crashe pas
  ok(G.bag.weapons.length === 1 && G.bag.artifacts.length === 1, 'fuseAll sans doublon : le sac est inchangé');

  /* 🔷 Lot 27/28 : le labo montre SUR QUI chaque arme et artéfact est équipé (réservistes) */
  const h2 = JSON.parse(JSON.stringify(G.player));
  h2.name = 'Réserve Test'; h2.emoji = '🧙';
  h2.artifacts = [{ id: 'oeil', lvl: 2 }];
  h2.weapon = { name: 'Bâton Test', flat: 3, pct: 20, epic: false, floor: 2, spec: 'mystique', cls: 'mage', lvl: 2 };
  G.team.push(h2);
  T.resetUI();
  T.showLaboModal();
  ok(/Équipement de 🧙 Réserve Test — arme \+ artéfacts \(1\//.test(modal._html), 'labo : section « Équipement de X » propre à chaque héros réserviste');
  ok(/équipé sur 🧙 Réserve Test/.test(modal._html) && /Œil du Chaos/.test(modal._html),
    'labo : chaque artéfact de réserviste affiche son porteur à côté de lui');
  ok(/Bâton Test/.test(modal._html) && /équipée sur 🧙 Réserve Test/.test(modal._html),
    'labo : l\'arme d\'un réserviste affiche elle aussi son porteur (équipée sur X)');
  /* fenêtre Équipe : arme ET artéfacts visibles sur la ligne de chaque héros */
  T.resetUI();
  T.showTeamModal();
  ok(/Bâton Test/.test(modal._html) && /Œil du Chaos/.test(modal._html),
    'équipe : la ligne du héros montre son arme et ses artéfacts');
  G.team.length = 1;

  T.resetUI();
  G.bag.weapons = []; G.bag.artifacts = [];
}

/* ---------- 4ter. Tests d'intégration : contour d'écran (feedback couleur) ---------- */
function vignetteTests() {
  console.log('\n── Tests d\'intégration : contour d\'écran (feedback couleur) ──');
  const modal = documentStub.getElementById('modal');
  const vignette = documentStub.getElementById('vignette');
  const findBtn = re => modal._children.filter(c => typeof c.onclick === 'function')
    .find(c => re.test(String(c.innerHTML)));

  T.startGame('tank');
  T.resetUI();
  G.monsters = [];
  const p = G.player;

  /* rouge : dégât subi */
  const hpBefore = p.hp;
  T.hurtPlayer(10, 'normal', 'Gobelin Test');
  eq(p.hp, hpBefore - 10, 'hurtPlayer : 10 dégâts appliqués');
  eq(vignette.className, 'v-red', 'dégât subi : contour ROUGE déclenché');

  /* vert : soin reçu */
  T.healPlayer(20);
  ok(p.hp > hpBefore - 10, 'healPlayer : PV restaurés');
  eq(vignette.className, 'v-green', 'soin reçu : contour VERT déclenché');
  T.screenFlash('red');                     // flash rouge de référence
  p.hp = p.maxhp; T.healPlayer(20);         // soin à PV max : h=0, pas de flash
  eq(vignette.className, 'v-red', 'soin à PV max (h=0) : aucun flash vert déclenché');

  /* bleu : buff (Mur de Pierre, tank — effet self, aucune cible requise) */
  p.skills = T.SKILLS.tank.slice(0, 2).map(d => ({ def: d, up: 0, cool: 0 }));   // niveau 1 : 1 seul sort connu, on force les 2 premiers
  const t2 = p.skills.findIndex(s => s.def.id === 't2');
  ok(t2 >= 0, 'le tank connaît Mur de Pierre (t2)');
  G.mana = 100;
  T.castSkill(t2);
  ok(p.statuses.def > 0, 'Mur de Pierre : statut bouclier actif');
  eq(vignette.className, 'v-blue', 'buff gagné : contour BLEU déclenché');

  /* jaune : résurrection d'un héros KO */
  G.floor = 5; G.reviveReady = 0;
  G.potions.revive = 1;
  const ko = { name:'Recrue Test', emoji:'🧙', cls:'mage', level:2, maxhp:100, hp:0,
    x:p.x, y:p.y, face:[0,1], statuses:{}, skills:[], artifacts:[], weapon:null };
  G.team.push(ko);
  T.usePotion('revive');
  const reviveBtn = findBtn(/Réanimer/);
  ok(!!reviveBtn, 'potion de Résurrection : choix du héros KO proposé');
  reviveBtn.onclick();
  ok(ko.hp > 0, 'le héros KO est réanimé (50% PV)');
  eq(G.potions.revive, 0, 'la potion de Résurrection est consommée');
  eq(vignette.className, 'v-yellow', 'résurrection : contour JAUNE déclenché');
  G.team.pop();

  T.resetUI();
}

/* ---------- 4quater. Tests d'intégration : animations d'attaque ---------- */
function animTests() {
  console.log('\n── Tests d\'intégration : animations d\'attaque (bolt / slash / ring) ──');
  const flat = () => Array.from({ length: 50 }, () => Array(50).fill(0));
  const seen = () => Array.from({ length: 50 }, () => Array(50).fill(true));
  const mkMon = (x, y, type = 'goblin') => ({ type, def: T.MONSTERS[type], name: T.MONSTERS[type].name,
    emoji: T.MONSTERS[type].emoji, x, y, hp: 500, maxhp: 500, atk: 4, range: 3, mL: 1,
    statuses: { burn: 0, slow: 0, root: 0, stun: 0, shield: 0 }, revived: false, cd: 0,
    summons: 0, active: false, isBoss: false });

  /* slash : attaque de base au corps à corps */
  T.startGame('mage');
  T.resetUI();
  G.map = flat(); G.vis = seen(); G.monsters = []; G.anims = [];
  const p = G.player;
  const near = mkMon(p.x + 1, p.y);
  G.monsters.push(near);
  T.playerMelee(near);
  ok(G.anims.some(a => a.kind === 'slash' && a.x1 === near.x && a.y1 === near.y && a.x0 === p.x),
    'attaque de base melee : animation slash du héros vers la cible');

  /* bolt : sort de dégât (Boule de Feu, portée 4 < cap 5 du mage) — frappe les
     2 ennemis les plus proches (compétences de dégât = mini-zone), AUCUNE
     animation ni dégât sur les suivants */
  const far = mkMon(p.x + 3, p.y);
  const beyond = mkMon(p.x + 4, p.y);       // 3e ennemi : ni touché ni animé
  G.monsters.push(far, beyond);
  const farHpBefore = far.hp, beyondHpBefore = beyond.hp;
  const nearX = near.x, nearY = near.y, farX = far.x, farY = far.y;
  const beyondX = beyond.x, beyondY = beyond.y;   // positions AU MOMENT DU LANCER
  G.anims = []; G.mana = 100;
  const m1 = p.skills.findIndex(s => s.def.id === 'm1');
  ok(m1 >= 0, 'le mage connaît Boule de Feu (m1)');
  T.castSkill(m1);
  const myBolts = () => G.anims.filter(a => a.kind === 'bolt' && a.x0 === p.x && a.y0 === p.y);
  eq(myBolts().length, 2, 'sort de dégât : projectiles vers les 2 ennemis les plus proches');
  ok(myBolts().some(a => a.x1 === nearX && a.y1 === nearY) && myBolts().some(a => a.x1 === farX && a.y1 === farY),
    'les projectiles visent les 2 cibles effectivement touchées (les plus proches)');
  ok(far.hp < farHpBefore, 'compétence de dégât : le 2e ennemi le plus proche est bien touché');
  ok(beyond.hp === beyondHpBefore && !G.anims.some(a => a.x1 === beyondX && a.y1 === beyondY),
    'aucune animation ni dégât sur le 3e ennemi (hors des 2 plus proches)');

  /* attaque de base À DISTANCE : trait bolt (et non un slash posé au loin) */
  G.anims = [];
  T.playerMelee(far);
  const pa = G.anims.find(a => a.x1 === far.x && a.y1 === far.y);
  ok(!!pa && pa.kind === 'bolt', 'attaque de base à distance : animation bolt (trait) vers la cible cliquée');

  /* splash2 (Rafale Tranchante, Lot 27) : animations sur les 4 plus proches
     SEULEMENT, dégâts ×1,5 — un 5e ennemi à portée reste intouché */
  G.monsters = []; G.anims = [];
  const e1 = mkMon(p.x + 1, p.y), e2 = mkMon(p.x + 2, p.y), e3 = mkMon(p.x + 3, p.y);
  const e4 = mkMon(p.x - 1, p.y), e5 = mkMon(p.x, p.y + 1);
  G.monsters.push(e1, e2, e3, e4, e5);
  p.skills = T.SKILLS.mage.slice(0, 3).map(d => ({ def: d, up: 0, cool: 0 }));
  G.mana = 100;
  const m3 = p.skills.findIndex(s => s.def.id === 'm3');
  const e1X = e1.x, e2X = e2.x, e3X = e3.x;
  const hpS = [e1, e2, e3, e4, e5].map(m => m.hp);
  T.castSkill(m3);
  eq(myBolts().length, 4, 'splash2 : exactement 4 projectiles (les 4 cibles frappées)');
  ok(G.anims.some(a => a.kind === 'bolt' && a.x1 === e1X) && G.anims.some(a => a.kind === 'bolt' && a.x1 === e2X),
    'splash2 : les projectiles visent les ennemis les plus proches');
  ok(!G.anims.some(a => a.x1 === e3X && a.y1 === e3.y), 'splash2 : aucune animation sur le 5e ennemi (le plus lointain)');
  ok(hpS[2] === e3.hp, 'splash2 : le 5e ennemi (le plus lointain) ne perd aucun PV');
  ok(hpS[0] - e1.hp > 0 && hpS[3] - e4.hp === hpS[0] - e1.hp, 'splash2 : dégâts identiques sur chaque cible (zone ×1,5)');

  /* ⚔ Lot 27 — TOUTES les attaques de zone (aoe + splash2, classes de base ET
     évolutions) : 4 cibles maximum, dégâts ×1,5, refus sans cible à portée */
  {
    const zoneDefs = [];
    for (const arr of Object.values(T.SKILLS)) arr.forEach(d => { if (d.effect === 'aoe' || d.effect === 'splash2') zoneDefs.push(d); });
    for (const evos of Object.values(T.EVOLUTIONS)) evos.forEach(e => e.skills.forEach(d => { if (d.effect === 'aoe' || d.effect === 'splash2') zoneDefs.push(d); }));
    ok(zoneDefs.length >= 20, `attaques de zone recensées : ${zoneDefs.length} (classes de base + évolutions)`);
    for (const d of zoneDefs) {
      T.startGame('mage'); T.resetUI();
      G.map = flat(); G.vis = seen(); G.explored = seen(); G.monsters = []; G.anims = [];
      const pz = G.player; pz.x = 25; pz.y = 25;
      pz.skills = [{ def: d, up: 0, cool: 0 }];
      G.mana = 1000;
      const r = Math.max(1, d.range || 3);
      const fifth = r === 1 ? [1, 1] : [r, 0];          // le plus lointain : jamais ciblé
      const offs = [[1, 0], [-1, 0], [0, 1], [0, -1], fifth];
      const mons = offs.map(o => mkMon(pz.x + o[0], pz.y + o[1]));
      G.monsters.push(...mons);
      const hpB = mons.map(m => m.hp);
      T.castSkill(0);
      eq(mons.filter((m, i) => m.hp < hpB[i]).length, 4, `${d.id} ${d.name} (${d.effect}) : exactement 4 cibles touchées`);
      ok(mons[4].hp === hpB[4], `${d.id} : la 5e cible (la plus lointaine) reste intacte`);
      const expD = Math.max(1, Math.round(Math.round(T.skillDmg(pz.skills[0]) * 1.5)
        * T.typeMult(d.type, 'terre') * T.elemBonus(pz, 'terre', d.type)));
      eq(hpB[0] - mons[0].hp, expD, `${d.id} : dégâts de zone ×1,5 (${hpB[0] - mons[0].hp} attendus ${expD})`);
      /* zone lancée sans cible à portée : refusée, aucun mana gaspillé */
      G.monsters = []; G.mana = 1000; pz.skills[0].cool = 0;
      const t0 = G.turn;
      T.castSkill(0);
      ok(G.mana === 1000 && G.turn === t0, `${d.id} : zone sans cible refusée (mana intact, tour non consommé)`);
    }
  }

  /* ring : buff self (Mur de Pierre, tank) */
  T.startGame('tank');
  T.resetUI();
  G.map = flat(); G.vis = seen(); G.monsters = []; G.anims = [];
  G.player.skills = T.SKILLS.tank.slice(0, 2).map(d => ({ def: d, up: 0, cool: 0 }));
  G.mana = 100;
  T.castSkill(1);   // t2 Mur de Pierre
  ok(G.anims.some(a => a.kind === 'ring' && a.x1 === G.player.x && a.y1 === G.player.y),
    'buff self (Mur de Pierre) : animation ring sur le lanceur');

  /* attaques des monstres : bolt (distance) et slash (melee) vers le joueur */
  G.anims = [];
  const li = mkMon(G.player.x + 4, G.player.y, 'liche');
  T.monsterRangedAttack(li);
  ok(G.anims.some(a => a.kind === 'bolt' && a.x0 === li.x && a.x1 === G.player.x),
    'attaque à distance du monstre : animation bolt vers le joueur');
  G.anims = [];
  const gob = mkMon(G.player.x + 1, G.player.y);
  T.monsterMeleeAttack(gob);
  ok(G.anims.some(a => a.kind === 'slash' && a.x0 === gob.x && a.x1 === G.player.x),
    'attaque melee du monstre : animation slash vers le joueur');

  /* garde-fou : maximum 80 animations en file */
  G.anims = [];
  for (let i = 0; i < 100; i++) T.addAnim({ kind: 'ring', x1: 0, y1: 0 });
  eq(G.anims.length, 80, 'addAnim : file plafonnée à 80 animations simultanées');

  /* barre de sorts semi-transparente quand le JOUEUR passe dessous (comme les monstres) */
  const cvEl = documentStub.getElementById('game');
  cvEl.width = 1000; cvEl.height = 800;          // barre : byTop = 800-10-90 = 710
  const bar = documentStub.getElementById('skillbar');
  const TT = T.TILE;                             // tuile adaptée à l'écran (≥ 40, 26 impossible)
  ok(TT >= 40, `tuile adaptée à l'écran : minimum 40 px (actuellement ${TT})`);
  G.monsters = [];
  /* camX/camY restent 0 en headless (draw ne tourne pas) : place le héros DANS le
     rectangle de la barre — position calculée depuis TT, valable pour toute taille */
  G.player.x = Math.round((cvEl.width / 2 - TT / 2) / TT);                // px ≈ centre écran
  G.player.y = Math.round((cvEl.height - 10 - 90 + 20 - TT / 2) / TT);    // py dans la barre
  T.updateSkillbarAlpha();
  eq(bar.style.opacity, '0.4', 'joueur sous la barre de sorts : semi-transparence (0.4)');
  G.player.y = 5;                                // py en haut de l'écran : loin de la barre
  T.updateSkillbarAlpha();
  eq(bar.style.opacity, '1', 'joueur loin de la barre : opacité normale (1)');

  /* CARTE DU JOUEUR (HUD, haut droite) : même principe — monstre, héros ou portail dessous */
  const hud = documentStub.getElementById('hud');
  const TT2 = T.TILE;
  const hx = cvEl.width - 12 - 250, hy = 12, hh = 240;        // hud : fixed top:12 right:12
  const inHud = (x, y) => { const px = x * TT2 + TT2 / 2, py = y * TT2 + TT2 / 2;
    return px > hx - TT2 && px < hx + 250 + TT2 && py > hy - TT2 && py < hy + hh + TT2; };
  const hudX = Math.round((hx + 125 - TT2 / 2) / TT2);        // centre horizontal du HUD
  G.map = flat(); G.vis = seen(); G.explored = seen(); G.monsters = [];
  const hm = mkMon(hudX, Math.round((hy + 100 - TT2 / 2) / TT2));   // monstre sous le HUD
  G.monsters.push(hm);
  ok(inHud(hm.x, hm.y), 'garde-fou : le monstre de test est bien sous le HUD');
  T.updateHudAlpha();
  eq(hud.style.opacity, '0.4', 'monstre visible sous la carte du joueur : semi-transparence (0.4)');
  G.monsters = [];                                            // le héros passe sous le HUD
  G.player.x = hudX; G.player.y = Math.round((hy + 100 - TT2 / 2) / TT2);
  T.updateHudAlpha();
  eq(hud.style.opacity, '0.4', 'héros sous la carte du joueur : semi-transparence (0.4)');
  G.exit = { x: hudX, y: Math.round((hy + 100 - TT2 / 2) / TT2) };   // portail exploré dessous
  G.player.x = 5; G.player.y = 5;
  T.updateHudAlpha();
  eq(hud.style.opacity, '0.4', 'portail exploré sous la carte du joueur : semi-transparence (0.4)');
  G.exit = { x: 5, y: 5 };                                    // rien dessous
  T.updateHudAlpha();
  eq(hud.style.opacity, '1', 'rien sous la carte du joueur : opacité normale (1)');

  T.resetUI();
  G.monsters = []; G.map = null; G.vis = null;
}

/* ---------- 4quinquies. Tests d'intégration : tutoriel de début de partie ---------- */
function tutoTests() {
  console.log('\n── Tests d\'intégration : tutoriel de début de partie ──');
  const modal = documentStub.getElementById('modal');
  const findBtn = re => modal._children.filter(c => typeof c.onclick === 'function')
    .find(c => re.test(String(c.innerHTML)));

  /* startGame seul n'ouvre PAS le tuto (c'est le clic sur une classe qui le déclenche) */
  T.startGame('mage');
  ok(G.state === 'play' && !/tutoriel/.test(modal._html), 'startGame seul : pas de tutoriel (réservé au choix de classe)');

  /* page 1 : accueil et objectif */
  T.resetUI();
  T.showTutorial();
  ok(G.state === 'modal', 'showTutorial : ouvre une modale');
  ok(/Bienvenue/.test(modal._html) && /150 étages/.test(modal._html), 'page 1 : accueil + objectif (150 étages, Dieu du Chaos)');
  ok(/page 1\/4/.test(modal._html), 'page 1 : pagination affichée (1/4)');
  ok(!!findBtn(/Suivant/), 'page 1 : bouton Suivant');
  ok(!findBtn(/Précédent/), 'page 1 : pas de bouton Précédent');

  /* navigation */
  findBtn(/Suivant/).onclick();
  ok(/Comment jouer/.test(modal._html) && /ZQSD/.test(modal._html), 'page 2 : contrôles (ZQSD, clic, touches 1-7)');
  findBtn(/Précédent/).onclick();
  ok(/Bienvenue/.test(modal._html), 'Précédent : retour à la page 1');
  findBtn(/Suivant/).onclick();
  findBtn(/Suivant/).onclick();
  ok(/Devenir plus fort/.test(modal._html) && /Fragment/.test(modal._html), 'page 3 : progression (armes, recrues, évolutions)');

  /* dernière page : Commencer l'aventure */
  T.showTutorial(3);
  ok(/Survivre/.test(modal._html) && /contour de l'écran/.test(modal._html), 'page 4 : survie (feedback couleurs, potions, sauvegarde)');
  const go = findBtn(/Commencer l'aventure/);
  ok(!!go, 'page 4 : bouton Commencer l\'aventure');
  go.onclick();
  ok(G.state === 'play', 'Commencer l\'aventure : la partie démarre (état play)');

  /* le bot du harnais : fallback autoModals doit traverser le tuto (dernier bouton) */
  T.showTutorial();
  let guard = 0;
  while ((G.state === 'modal') && guard++ < 20) {
    const btns = modal._children.filter(c => typeof c.onclick === 'function');
    const norm = b => String(b.innerHTML || '').toLowerCase();
    const bad = b => /renvoyer|ranger|✖/.test(norm(b));
    const btn = btns.reverse().find(b => !bad(b)) || btns[0];
    btn.onclick();
  }
  ok(G.state === 'play', 'bot : le tutoriel est franchissable par le fallback autoModals');

  T.resetUI();
}

/* ---------- 4nono. Tests : buffs du tank (durée, puissance, portée, non-cumul, panneau) ---------- */
function buffTests() {
  console.log('\n── Tests : buffs du tank (Cri de Guerre / Mur de Pierre, non-cumulables) ──');

  /* applyBuff : non-cumul — durée la plus longue, puissance la meilleure, jamais additionnée */
  const bp = { statuses: { rage: 0, def: 0, rng: 0 }, bpow: { rage: 1.3, def: 0.5, rng: 0 } };
  T.applyBuff(bp, 'rage', 6, 1.5);
  eq(bp.statuses.rage, 6, 'applyBuff rage : durée 6t');
  eq(bp.bpow.rage, 1.5, 'applyBuff rage : puissance ×1,5');
  T.applyBuff(bp, 'rage', 3, 1.3);                    // potion de Furie par-dessus
  eq(bp.statuses.rage, 6, 'non-cumul : la durée reste la plus longue (6t, pas 9t ni 3t)');
  eq(bp.bpow.rage, 1.5, 'non-cumul : la puissance reste la meilleure (×1,5, pas ×2,8)');
  T.applyBuff(bp, 'def', 6, 0.4);
  T.applyBuff(bp, 'def', 3, 0.5);
  eq(bp.statuses.def, 6, 'non-cumul bouclier : durée max conservée');
  eq(bp.bpow.def, 0.4, 'non-cumul bouclier : la meilleure réduction (40% subis) gagne');

  /* Cri de Guerre du tank : ×1,5 / 6t + portée aux AUTRES héros (+0,5/niveau) */
  T.startGame('tank');
  T.resetUI();
  const p = G.player;
  p.skills = T.SKILLS.tank.map(d => ({ def: d, up: 0, cool: 0 }));
  const mate = { cls: 'mage', name: 'Mate', emoji: '🧙', hp: 100, statuses: {}, bpow: { rage: 1.3, def: 0.5, rng: 0 } };
  G.team = [p, mate];
  G.mana = 100; G.monsters = [];
  const t7 = p.skills.findIndex(s => s.def.id === 't7');
  T.castSkill(t7);
  ok(p.statuses.rage >= 5, 'Cri de Guerre (tank) : rage active ~6t (5 après le tic de fin de tour)');
  eq(p.bpow.rage, 1.5, 'Cri de Guerre (tank) : dégâts ×1,5');
  ok(mate.statuses.rng >= 5, 'Cri de Guerre : le coéquipier gagne le buff de portée (~6t)');
  eq(mate.bpow.rng, 0.5, 'portée du coéquipier : +0,5 au niveau 1 de la compétence');
  ok(!p.statuses.rng, 'le lanceur ne reçoit pas le buff de portée (réservé aux autres héros)');

  /* niveau de compétence : +0,5 par niveau → up 3 (rang 4) = +2 */
  p.skills[t7].up = 3;
  p.skills[t7].cool = 0; G.mana = 100;
  T.castSkill(t7);
  eq(mate.bpow.rng, 2, 'portée : +0,5 × 4 niveaux = +2 (meilleure valeur, non cumulée)');
  /* 1 case réelle tous les 2 niveaux (arrondi bas) */
  eq(T.baseRange({ cls: 'mage', statuses: { rng: 1 }, bpow: { rng: 2 } }), 7, 'baseRange : mage 5 + 2 cases de buff = 7');
  eq(T.baseRange({ cls: 'mage', statuses: { rng: 1 }, bpow: { rng: 0.5 } }), 5, 'baseRange : bonus 0,5 → pas de case entière gagnée (arrondi bas)');
  eq(T.baseRange({ cls: 'mage', statuses: { rng: 0 }, bpow: { rng: 2 } }), 5, 'baseRange sans le buff actif : portée normale');

  /* relancer ne cumule pas : durée et puissance plafonnées */
  p.skills[t7].cool = 0; G.mana = 100;
  T.castSkill(t7);
  ok(mate.statuses.rng <= 6, 'non-cumul portée : la durée reste ≤ 6t');
  eq(mate.bpow.rng, 2, 'non-cumul portée : la puissance ne s\'additionne pas (reste +2)');

  /* Mur de Pierre du tank : 6t, -60% subis */
  p.skills = T.SKILLS.tank.map(d => ({ def: d, up: 0, cool: 0 }));
  const t2 = p.skills.findIndex(s => s.def.id === 't2');
  p.statuses.rage = 0; G.mana = 100;
  T.castSkill(t2);
  ok(p.statuses.def >= 5, 'Mur de Pierre (tank) : bouclier ~6t');
  eq(p.bpow.def, 0.4, 'Mur de Pierre (tank) : -60% dégâts subis');
  const hpBefore = p.hp;
  T.hurtPlayer(100, 'normal', 'Test');
  eq(hpBefore - p.hp, 40, 'hurtPlayer sous bouclier du tank : 100 dgts → 40 subis (-60%)');

  /* panneau des buffs (haut gauche) : entrées + info-bulle (bonus + durée restante) */
  p.statuses.rage = 4; p.bpow.rage = 1.5; p.statuses.def = 0;   // seule la Rage reste active
  T.updateBuffBar();
  const buffsEl = documentStub.getElementById('buffs');
  ok(/Rage/.test(buffsEl._html), 'panneau des buffs : la Rage est affichée');
  ok(/4t/.test(buffsEl._html), 'panneau des buffs : durée visible (4t)');
  ok(/\+50% dégâts/.test(buffsEl._html) && /4 tour\(s\) restant\(s\)/.test(buffsEl._html),
    'info-bulle au survol : bonus exact (+50% dégâts) et durée restante');
  p.statuses.rage = 0;
  T.updateBuffBar();
  ok(!/Rage/.test(buffsEl._html) && buffsEl.style.display === 'none', 'panneau des buffs : vide et caché sans buff actif');

  T.resetUI();
  G.monsters = [];
}

/* ---------- 4deci. Tests : gardien, caps de cibles, espacement & densité des monstres ---------- */
function balanceTests() {
  console.log('\n── Tests : Gardien du Bastion, caps de cibles, espacement/densité, écran de fin ──');
  const flat = () => Array.from({ length: 50 }, () => Array(50).fill(0));
  const seen = () => Array.from({ length: 50 }, () => Array(50).fill(true));
  const mkMon = (x, y, type = 'goblin') => ({ type, def: T.MONSTERS[type], name: T.MONSTERS[type].name,
    emoji: T.MONSTERS[type].emoji, x, y, hp: 500, maxhp: 500, atk: 1, range: 1, mL: 1,
    statuses: { burn: 0, slow: 0, root: 0, stun: 0, shield: 0 }, revived: false, cd: 0,
    summons: 0, active: false, isBoss: false });

  /* ---- 🛡 Gardien du Bastion (t8, tank) : redirige les dégâts 3 tours ---- */
  T.startGame('tank');
  T.resetUI();
  const p = G.player;
  p.skills = T.SKILLS.tank.map(d => ({ def: d, up: 0, cool: 0 }));
  const mkMate = (cls, name, emoji, hp) => ({ cls, name, emoji, level: 3, xp: 0, evo: null,
    hp, maxhp: hp, mp: 20, maxmp: 20, skills: [], weapon: null, artifacts: [],
    statuses: { burn: 0, curse: 0, def: 0, rage: 0, dodge: 0, poison: 0, stun: 0, slow: 0, anchor: 0, rng: 0 },
    bpow: { rage: 1.3, def: 0.5, rng: 0 } });
  const mate = mkMate('mage', 'Mate', '🧙', 100);
  G.team = [p, mate];
  G.map = flat(); G.vis = seen(); G.monsters = [];
  const t8 = p.skills.findIndex(s => s.def.id === 't8');
  ok(t8 >= 0, 'le tank possède Gardien du Bastion (t8)');
  G.mana = 100;
  T.castSkill(t8);
  ok(G.guardian === p, 'Gardien du Bastion : le tank devient le gardien');
  eq(G.guardTurns, 3, 'Gardien du Bastion : 3 tours de protection après le sien');
  /* redirection : c'est le MATE (actif) qui se fait frapper, le tank encaisse */
  G.player = mate;
  p.hp = 100; mate.hp = 100;
  T.hurtPlayer(30, 'normal', 'Test');
  eq(p.hp, 70, 'gardien : le tank encaisse les dégâts à la place du héros actif');
  eq(mate.hp, 100, 'gardien : le héros actif ne perd aucun PV');
  /* le gardien tombe → la protection cesse immédiatement */
  p.hp = 5;
  T.hurtPlayer(30, 'normal', 'Test');
  eq(p.hp, 0, 'gardien KO : il tombe en protégeant');
  eq(G.guardian, null, 'gardien KO : plus personne ne protège');
  mate.hp = 100;
  T.hurtPlayer(30, 'normal', 'Test');
  eq(mate.hp, 70, 'après la chute du gardien : les dégâts reviennent au héros actif');
  /* puce dans le panneau des buffs (gardien ≠ héros actif) */
  G.player = mate; G.guardian = p; G.guardTurns = 2;
  T.updateBuffBar();
  ok(/Gardien/.test(documentStub.getElementById('buffs')._html), 'panneau des buffs : la protection du gardien est affichée');
  G.guardian = null; G.guardTurns = 0;

  /* ---- ⚔ caps de cibles : dégât (non longue portée) = 2, zone = 4 ---- */
  T.startGame('tank');
  T.resetUI();
  const p2 = G.player;
  p2.skills = T.SKILLS.tank.map(d => ({ def: d, up: 0, cool: 0 }));
  G.map = flat(); G.vis = seen(); G.monsters = []; G.mana = 100;
  /* Onde de Choc (t3, aoe, portée 2) face à 5 ennemis à ≤2 cases → 4 touchés maximum */
  const offs = [[1,0],[2,0],[-1,0],[-2,0],[0,1]];
  const aoeMons = offs.map(o => mkMon(p2.x + o[0], p2.y + o[1]));
  G.monsters.push(...aoeMons);
  const hpB = aoeMons.map(m => m.hp);
  const t3 = p2.skills.findIndex(s => s.def.id === 't3');
  T.castSkill(t3);
  eq(aoeMons.filter((m, i) => m.hp < hpB[i]).length, 4, 'compétence de zone : 4 cibles touchées maximum');
  /* Colère Tellurique (t5, damage, portée 1 < cap 2 du tank) face à 3 ennemis → 2 touchés */
  G.monsters = []; G.mana = 100;
  const dmgMons = [mkMon(p2.x + 1, p2.y), mkMon(p2.x - 1, p2.y), mkMon(p2.x, p2.y + 1)];
  G.monsters.push(...dmgMons);
  const hpB2 = dmgMons.map(m => m.hp);
  p2.skills.forEach(s => s.cool = 0);
  const t5 = p2.skills.findIndex(s => s.def.id === 't5');
  T.castSkill(t5);
  eq(dmgMons.filter((m, i) => m.hp < hpB2[i]).length, 2, 'compétence de dégât (proximité) : 2 cibles touchées maximum');

  /* ---- 📏 espacement & densité proportionnelle ---- */
  for (const f of [5, 25, 70, 130, 150]) {
    G.floor = f;
    T.spawnFloor();
    ok(G.monsters.length >= 1, `étage ${f} : des monstres spawnent`);
    for (const m of G.monsters) {
      const crowd = G.monsters.filter(o => o !== m && T.cheb(o, m) <= 10).length;
      ok(crowd <= 2, `étage ${f} : au plus 3 monstres par zone de 10 cases (${crowd} voisins)`);
    }
  }
  /* densité proportionnelle : roi démon (lourd) → bande réduite malgré l'étage 148 */
  G.floor = 148;
  T.spawnFloor();
  ok(G.monsters.filter(m => m.type === 'roidemon').length <= 3,
    `étage 148 (rois démons ×3,5) : bande principale réduite (${G.monsters.filter(m => m.type === 'roidemon').length} rois)`);
  /* 2e bande de petits : présente sous l'étage 50, absente au-delà */
  G.floor = 40;
  T.spawnFloor();
  ok(G.monsters.some(m => m.type === 'goblin' || m.type === 'orc'),
    'étage 40 : la 2e bande de petits ennemis (goblin/orc) est présente');
  G.floor = 148;
  T.spawnFloor();
  ok(!G.monsters.some(m => m.type === 'goblin' || m.type === 'orc'),
    'étage 148 : plus de petite bande goblin/orc (les petits ne hantent pas les profondeurs)');

  /* ---- 💀 non-régression : UN héros mort ≠ écran de fin ---- */
  T.startGame('mage');
  T.resetUI();
  const p3 = G.player;
  const mate3 = mkMate('tank', 'Mate3', '🛡️', 200);
  G.team = [p3, mate3];
  G.monsters = [];
  T.hurtPlayer(99999, 'normal', 'Repro');
  eq(G.state, 'play', 'un seul héros mort : PAS d\'écran de fin (le coéquipier prend la tête)');
  eq(G.player, mate3, 'un seul héros mort : le coéquipier devient le héros actif');
  T.resetUI();
  T.hurtPlayer(99999, 'normal', 'Repro');
  ok(G.state === 'modal' || G.state === 'dead', 'toute l\'équipe morte : l\'écran de fin s\'affiche');

  T.resetUI();
  G.monsters = [];
}

/* ---------- 4undeci. Tests : avance différée, quota de potions, drain 25%, spawn ≥15 cases ---------- */
function turnTests() {
  console.log('\n── Tests : avance différée (Shift+direction), quota 3 potions/étage, drain, spawn ≥15 ──');
  const flat = () => Array.from({ length: 50 }, () => Array(50).fill(0));
  const seen = () => Array.from({ length: 50 }, () => Array(50).fill(true));
  const mkMon = (x, y, type = 'goblin') => ({ type, def: T.MONSTERS[type], name: T.MONSTERS[type].name,
    emoji: T.MONSTERS[type].emoji, x, y, hp: 500, maxhp: 500, atk: 1, range: 1, mL: 1,
    statuses: { burn: 0, slow: 0, root: 0, stun: 0, shield: 0 }, revived: false, cd: 0,
    summons: 0, active: false, isBoss: false });

  /* ---- ⏩ avance différée : Shift+direction, exécutée après l'action ---- */
  T.startGame('mage');
  T.resetUI();
  const p = G.player;
  G.map = flat(); G.vis = seen(); G.monsters = [];
  G.exit = { x: 1, y: 1 }; G.exitLocked = false;
  const sx = p.x, sy = p.y;
  T.queueMove(1, 0);
  ok(G.pendingMove && G.pendingMove[0] === 1 && G.pendingMove[1] === 0, 'avance différée : direction mise en file');
  const badge = documentStub.getElementById('pmBadge');
  ok(/→/.test(badge._html) && badge.style.display === 'block', 'badge haut au milieu : flèche de l\'avance affichée');
  T.queueMove(1, 0);                                   // Shift+même direction → annulation
  ok(!G.pendingMove && badge.style.display === 'none', 'Shift+même direction : avance annulée, badge caché');
  /* attaque PUIS avance : le déplacement s'exécute à la fin du tour */
  T.queueMove(1, 0);
  const foe = mkMon(sx - 1, sy); foe.statuses.stun = 2;   // passif pendant le test
  G.monsters.push(foe);
  const foeHp = foe.hp;
  T.playerMelee(foe);
  ok(foe.hp < foeHp, 'le héros attaque bien (dégâts infligés)');
  T.endTurn();
  eq(p.x, sx + 1, 'avance différée : le déplacement s\'exécute après l\'attaque, dans le MÊME tour');
  ok(p.y === sy && !G.pendingMove, 'avance différée : file vidée après exécution');
  ok(badge.style.display === 'none', 'badge effacé après exécution');
  /* bloquée par un mur : pas de déplacement, message, tour consommé normalement */
  G.monsters = [];
  G.map[sy + 1][sx + 2] = 1;                            // mur sur la case visée par l'avance (après le pas vers le bas)
  T.queueMove(1, 0);
  T.tryMove(0, 1);                                      // déplacement normal (bas) → fin de tour
  ok(p.x === sx + 1 && p.y === sy + 1, 'avance bloquée par un mur : le héros ne traverse pas');
  /* avance qui mène au portail : la descente prend le relais */
  G.map = flat();
  p.x = sx; p.y = sy;
  G.exit = { x: sx + 1, y: sy + 1 }; G.exitLocked = false;
  T.queueMove(1, 0);
  T.tryMove(0, 1);                                      // (bas) puis avance différée (droite) → portail
  ok(G.state === 'modal', 'avance différée sur le portail ouvert : la descente se déclenche');
  T.resetUI();

  /* ---- 🧪 quota : 3 potions max par étage (hors Résurrection) ---- */
  T.startGame('mage');
  T.resetUI();
  const p2 = G.player;
  G.potions = { soin: 5 }; G.potUsed = 0;
  p2.hp = 10;
  T.usePotion('soin'); T.usePotion('soin'); T.usePotion('soin');
  eq(G.potUsed, 3, 'quota potions : 3 utilisations comptées');
  eq(G.potions.soin, 2, '3 potions consommées du sac');
  T.usePotion('soin');
  ok(G.potUsed === 3 && G.potions.soin === 2, '4e potion bloquée : quota de 3 par étage atteint');
  G.floor = 5;
  T.spawnFloor();
  eq(G.potUsed, 0, 'quota remis à zéro au nouvel étage');
  T.usePotion('soin');
  ok(G.potUsed === 1 && G.potions.soin === 1, 'potion à nouveau buvable à l\'étage suivant');
  /* la 🕯️ Résurrection est hors quota */
  G.potions.revive = 1; G.reviveReady = 0; G.potUsed = 3;
  T.usePotion('revive');                                // aucun KO → refusée, sans toucher au quota
  ok(G.potUsed === 3 && G.potions.revive === 1, 'Résurrection : hors quota (non consommée sans KO)');

  /* ---- 🩸 Souffle de l'Aïeul : vole 25% des dégâts (et non 50%) ---- */
  T.startGame('epeiste');
  T.resetUI();
  const p3 = G.player;
  const evoEs = T.EVOLUTIONS.epeiste.find(e => e.skills.some(s => s.id === 'es3'));
  ok(!!evoEs, 'l\'évolution épeiste possède le Souffle de l\'Aïeul (es3)');
  const es3 = evoEs.skills.find(s => s.id === 'es3');
  p3.skills = [{ def: es3, up: 0, cool: 0 }];
  G.map = flat(); G.vis = seen(); G.mana = 100; G.monsters = [];
  const tgt = mkMon(p3.x + 1, p3.y); tgt.hp = 1000; tgt.maxhp = 1000; tgt.statuses.stun = 2;
  G.monsters.push(tgt);
  p3.hp = 1;
  T.castSkill(0);
  const dealt = 1000 - tgt.hp;
  ok(dealt > 0, 'le Souffle de l\'Aïeul inflige des dégâts');
  eq(p3.hp - 1, Math.round(dealt * 0.25), 'Souffle de l\'Aïeul : vole exactement 25% des dégâts (pas 50%)');

  /* ---- 📏 spawn : tous les monstres de bande à ≥ 15 cases (BFS) du joueur ---- */
  const bfs = (map, from) => {
    const dist = Array.from({ length: 50 }, () => Array(50).fill(-1));
    dist[from.y][from.x] = 0;
    const q = [from];
    while (q.length) {
      const c = q.shift();
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx >= 0 && ny >= 0 && nx < 50 && ny < 50 && map[ny][nx] === 0 && dist[ny][nx] < 0) {
          dist[ny][nx] = dist[c.y][c.x] + 1; q.push({ x: nx, y: ny });
        }
      }
    }
    return dist;
  };
  for (const f of [5, 25, 70, 130, 148]) {
    G.floor = f;
    T.spawnFloor();
    const dist = bfs(G.map, { x: G.player.x, y: G.player.y });
    const tooClose = G.monsters.filter(m => !m.isBoss && dist[m.y][m.x] >= 0 && dist[m.y][m.x] < 15);
    eq(tooClose.length, 0, `étage ${f} : aucun monstre de bande à moins de 15 cases du joueur`);
  }

  T.resetUI();
  G.monsters = [];
}

/* ---------- 4septimo. Tests : sprites (héros, monstres, Dieu du Chaos) ---------- */function spriteTests() {
  console.log('\n── Tests : sprites (images, tailles, teintes élémentaires, Dieu du Chaos) ──');
  const fs = require('fs');

  /* tous les fichiers référencés existent dans images/ */
  for (const [cls, file] of Object.entries(T.HERO_SPRITES))
    ok(fs.existsSync('images/' + file), `sprite héros ${cls} : le fichier existe (${file})`);
  for (const [evo, file] of Object.entries(T.EVO_SPRITES))
    ok(fs.existsSync('images/' + file), `sprite évolution ${evo} : le fichier existe (${file})`);
  for (const [mt, file] of Object.entries(T.MONSTER_SPRITES))
    ok(fs.existsSync('images/' + file), `sprite monstre ${mt} : le fichier existe (${file})`);

  /* chaque évolution a un sprite dédié OU une teinte élémentaire (jamais rien) */
  let orphans = [];
  for (const cls in T.EVOLUTIONS) for (const evo of T.EVOLUTIONS[cls])
    if (!T.EVO_SPRITES[evo.id] && !T.EVO_ELEMENT[evo.id]) orphans.push(evo.id);
  eq(orphans.length, 0, `couverture des évolutions : dédiée ou teintée (orphelins : ${orphans.join(', ') || 'aucun'})`);

  /* chaque monstre a une taille (en tuiles), y compris le Dieu du Chaos */
  let missing = Object.keys(T.MONSTERS).filter(mt => !T.MONSTER_SCALE[mt]);
  eq(missing.length, 0, `taille définie pour chaque monstre (manquants : ${missing.join(', ') || 'aucun'})`);
  ok(T.MONSTER_SCALE.chaosgod >= 3, 'Dieu du Chaos : sprite sur-dimensionné (≥ 3 tuiles)');

  /* la teinte élémentaire d'une évolution correspond à une couleur d'élément connue */
  for (const [evo, elem] of Object.entries(T.EVO_ELEMENT))
    ok(!!T.TYPE_INFO[elem], `évolution ${evo} : élément « ${elem} » valide pour la teinte`);

  /* le sprite procédural du Dieu du Chaos est créé au chargement (aucun fichier requis) */
  ok(!!T.SPRITES['mon:chaosgod'], 'Dieu du Chaos : sprite procédural généré (makeChaosGodSprite)');

  /* repli headless : pas d\'Image → le loader ne remplit pas les clés fichier (emoji en jeu réel tant que non chargé) */
  ok(T.heroSprite({ cls: 'mage', evo: null }) === T.SPRITES['hero:mage'], 'heroSprite : clé classe de base');
  ok(T.heroSprite({ cls: 'tank', evo: 'tfeu' }) === T.SPRITES['hero:tfeu'], 'heroSprite : clé évolution (teinte feu sur le tank)');

  /* nom affiché au-dessus de chaque monstre : défini, copié dans l'instance, numéroté pour les Fragments */
  for (const [mt, def] of Object.entries(T.MONSTERS))
    ok(typeof def.name === 'string' && def.name.length > 0, `nom du monstre ${mt} défini (${def.name})`);
  let mon = T.makeMonster('goblin', 5, 5, 1);
  ok(mon.name === 'Goblin', 'makeMonster : le nom est copié dans l\'instance (Goblin)');
  mon = T.makeMonster('fragment', 5, 5, 3, true, 7);
  ok(/^Fragment du Dieu du Chaos n°7$/.test(mon.name), 'Fragment boss : nom numéroté (n°7)');
  ok(mon.name.length <= 34, 'Fragment boss : nom raisonnable pour le label abrégé « Fragment n°X »');

  /* images EMBARQUÉES en data URI : chaque sprite référencé est dans SPRITE_DATA
     (le jeu marche en double-clic file://, canvas non « tainted ») */
  const refd = { ...T.HERO_SPRITES, ...T.EVO_SPRITES, ...T.MONSTER_SPRITES, wall: T.WALL_SPRITE };
  let notEmbedded = Object.entries(refd).filter(([, f]) => !T.SPRITE_DATA[f]);
  eq(notEmbedded.length, 0, `tous les sprites référencés sont embarqués en data URI (manquants : ${notEmbedded.map(([, f]) => f).join(', ') || 'aucun'})`);
  for (const f of Object.values(refd))
    ok(/^data:image\/(png|jpeg|webp|avif|gif);base64,/.test(T.SPRITE_DATA[f] || ''), `data URI valide pour « ${f} »`);
}

/* ---------- 5. Bot de simulation : JOUEUR MOYEN-FORT ----------
   Ce que le bot sait faire (dans l'ordre d'évaluation de chaque tour) :
   - potions : urgence sous 50 % PV, top-up hors combat (65 %), mana si < 14 ;
   - soin par compétence dès 55 % PV, Vague de Mana si le réservoir est à sec ;
   - KITE : un héros à distance (portée ≥ 3) au contact d'un monstre de mêlée
     RECULE avant d'attaquer (un monstre qui se déplace n'attaque pas) ; après
     6 reculs consécutifs il assume un échange de coups ; encerclé (3 au
     contact) ou blessé, il décroche en cherchant un goulot d'étranglement ;
   - sorts : le plus dévastateur en dégâts ESTIMÉS (affinités élémentaires,
     multi-cibles des zones × nombre d'ennemis, exécution sur cibles affaiblies) ;
     pas de zone gaspillée sans cible, pas de sort si l'attaque de base achève,
     Levée des Morts dès qu'un slot de sbire est libre ;
   - cibles : le séraphin (soigneur) en priorité, le diablotin adjacent en
     dernier (explosion) ; mêlée diagonale légale même sans ligne de vue ;
   - approche : un héros à distance LAISSE VENIR les monstres (aggro 16 cases)
     et les abat pendant leur approche au lieu de courir au milieu de la horde ;
   - MODE CHASSE : si aucun monstre n'a pris de dégâts pendant 60 tours
     (danse de coin de mur, kite stérile), 15 tours sans recul ni attente ;
   - rotation d'équipe, repli si toute l'équipe est blessée, errance
     anti-blocage résiduelle. `node test.js --debug` ajoute le suivi tour par
     tour, la composition des étages et le journal avant la mort. */

/* ferme automatiquement les modales en cliquant le bouton le plus utile */
function autoModals() {
  let guard = 0;
  while ((G.state === 'modal' || sandbox.__modalWaiting) && guard++ < 50) {
    const modal = documentStub.getElementById('modal');
    const btns = modal._children.filter(c => typeof c.onclick === 'function');
    if (!btns.length) { if (G.state === 'modal') G.state = 'play'; break; }
    const norm = b => String(b.innerHTML || '').toLowerCase();
    const bad = b => /renvoyer|ranger|✖/.test(norm(b));
    const prefs = [
      /réanimer/, /recruter/, /équiper/, /activer/, /entraînement/, /⬆/, /✨/,
    ];
    let btn = null;
    for (const re of prefs) { btn = btns.find(b => re.test(norm(b)) && !bad(b)); if (btn) break; }
    if (!btn) btn = btns.reverse().find(b => !bad(b)) || btns[0];
    try { btn.onclick(); } catch (e) { /* les cb de modales ne doivent jamais casser le bot */ }
  }
}

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/* pathfinding BFS sur la grille du jeu : renvoie le premier pas (dx,dy)
   du plus court chemin de (sx,sy) vers (tx,ty), ou null si injoignable */
function bfsStep(sx, sy, tx, ty) {
  const S = G.map.length;
  if (sx === tx && sy === ty) return null;
  const start = sy * S + sx, target = ty * S + tx;
  if (G.map[ty][tx] !== 0) return null;   // cible dans un mur ou un lac 🌊 (le bot ne nage pas)
  const prev = new Int32Array(S * S).fill(-1);
  const q = [start]; prev[start] = start;
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    if (cur === target) break;
    const cx = cur % S, cy = (cur / S) | 0;
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
      if (G.map[ny][nx] !== 0) continue;   // murs ET lacs : le bot contourne
      const ni = ny * S + nx;
      if (prev[ni] !== -1) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (prev[target] === -1) return null;
  let cur = target;
  while (prev[cur] !== start) cur = prev[cur];
  return [cur % S - sx, ((cur / S) | 0) - sy];
}

/* diagnostics --debug : dernières lignes du journal de jeu avant la mort du bot */
function dumpDeathCause() {
  const lines = documentStub.getElementById('logBody')._children.map(c => c.textContent);
  console.log('    [dbg] ── journal avant la mort ──');
  lines.slice(-24).forEach(l => console.log('    [dbg] ' + l));
  if (G.__botActs) console.log('    [dbg] actions depuis le début : ' + JSON.stringify(G.__botActs));
}

function playBot(clsId, maxFloor = 150, turnCap = 3000) {
  T.startGame(clsId);
  autoModals();
  let floorStartTurn = 0, lastFloor = 0, stuck = 0, kiteStuck = 0, sinceDmg = 0, hunt = 0;
  const acts = { cast: 0, base: 0, retreat: 0, wait: 0, engage: 0, heal: 0, potion: 0 };
  G.__botActs = acts;
  const p0 = G.player;
  while (true) {
    if (G.state === 'win') return { result: 'win', floor: G.floor, level: G.player.level, hp: Math.round(100 * G.player.hp / G.player.maxhp), team: G.team.length };
    if (G.state === 'dead') { if (DEBUG) dumpDeathCause(); return { result: 'dead', floor: G.floor, level: G.player.level, hp: 0, team: G.team.length }; }
    if (G.state === 'modal') { autoModals(); continue; }
    if (G.state !== 'play') return { result: 'state:' + G.state, floor: G.floor, level: G.player.level, hp: 0, team: G.team.length };

    if (G.floor !== lastFloor) {
      if (DEBUG && G.floor > 0) {
        const comp = {};
        G.monsters.forEach(m => { comp[m.type] = (comp[m.type] || 0) + 1; });
        console.log(`    [dbg] ══ ÉTAGE ${G.floor} ══ monstres=${G.monsters.length} (${Object.entries(comp).map(([k, v]) => k + '×' + v).join(', ')}) équipe=${G.team.length} héros actif niv ${G.player.level} PV ${Math.round(G.player.hp)}/${G.player.maxhp}`);
      }
      lastFloor = G.floor; floorStartTurn = G.turn; stuck = 0;
    }
    if (G.turn - floorStartTurn > turnCap) return { result: 'stuck', floor: G.floor, level: G.player.level, hp: Math.round(100 * G.player.hp / G.player.maxhp), team: G.team.length };
    if (DEBUG && G.turn % 500 === 0 && G.turn > 0) {
      const pdbg = G.player;
      console.log(`    [dbg] étage ${G.floor} tour ${G.turn} pos=${pdbg.x},${pdbg.y} sortie=${G.exit ? G.exit.x + ',' + G.exit.y : '-'} dSortie=${G.exit ? T.cheb(G.exit, pdbg) : '-'} monstres=${G.monsters.length} PV=${Math.round(pdbg.hp)}/${pdbg.maxhp} mana=${G.mana} état=${G.state}`);
    }

    let p = G.player;
    if (p.hp <= 0) { if (DEBUG) dumpDeathCause(); return { result: 'dead', floor: G.floor, level: p.level, hp: 0, team: G.team.length }; }

    /* 0a) rotation d'équipe : un héros blessé cède la tête à un coéquipier frais */
    if (G.team.length > 1 && p.hp < p.maxhp * 0.35) {
      const fresh = G.team.map((m, i) => ({ m, i }))
        .filter(x => x.m !== p && x.m.hp > x.m.maxhp * 0.6)
        .sort((a, b) => (b.m.hp / b.m.maxhp) - (a.m.hp / a.m.maxhp))[0];
      if (fresh) { T.setActive(fresh.i); p = G.player; }
    }

    const turnBefore = G.turn;
    const monHp0 = G.monsters.reduce((s, m) => s + Math.max(0, m.hp), 0), monCount0 = G.monsters.length;
    const aliveMons = () => G.monsters.filter(m => m.hp > 0);
    const near = d => aliveMons().filter(m => T.cheb(m, p) <= d);

    /* 0) potions : urgence en combat, top-up hors combat (joueur moyen-fort) */
    if (p.hp < p.maxhp * 0.5 || (near(8).length === 0 && p.hp < p.maxhp * 0.65)) {
      if ((G.potions.soin || 0) <= 0 && (G.bag.ing.herbe || 0) >= 2) T.craftPotion('soin');
      if ((G.potions.soin || 0) > 0) { T.usePotion('soin'); acts.potion++; }
    }
    if (G.mana < 14 && near(12).length) {
      if ((G.potions.mana || 0) <= 0 && (G.bag.ing.larmeG || 0) >= 2) T.craftPotion('mana');
      if ((G.potions.mana || 0) > 0) T.usePotion('mana');
    }

    /* 1) soin par compétence dès 55 % (au lieu de 35) + Vague de Mana si à sec */
    if (p.hp < p.maxhp * 0.55) {
      for (let i = 0; i < p.skills.length; i++) {
        const sk = p.skills[i];
        if (sk && sk.def.effect === 'heal' && sk.cool <= 0 && G.mana >= T.manaCost(p, sk.def)) {
          T.castSkill(i);
          if (G.turn !== turnBefore) break;
        }
      }
    }
    if (G.turn === turnBefore && G.mana < 10 && near(10).length) {
      for (let i = 0; i < p.skills.length; i++) {
        const sk = p.skills[i];
        if (sk && sk.def.effect === 'mana' && sk.cool <= 0 && G.mana >= T.manaCost(p, sk.def)) {
          T.castSkill(i);
          if (G.turn !== turnBefore) break;
        }
      }
    }

    /* 1.5) KITE / DÉCROCHAGE : AVANT d'attaquer — un héros à distance au contact
       d'un monstre de mêlée recule (un monstre qui se déplace n'attaque pas :
       le recul le neutralise). Décroche aussi si encerclé (3 au contact) ou
       blessé au contact, en cherchant un goulot d'étranglement (peu de cases
       libres autour). Anti-blocage : après 6 reculs consécutifs, on assume
       un échange de coups plutôt que de reculer indéfiniment ;
       MODE CHASSE : si aucun monstre n'a pris de dégâts depuis 60 tours
       (danse de coin de mur, kite stérile), plus de recul ni d'attente
       pendant 15 tours — on fonce et on tape */
    let fled = false;
    if (G.turn === turnBefore) {
      const al = aliveMons();
      const adj = al.filter(m => T.cheb(m, p) <= 1);
      const teamWounded = G.team.every(m => m.hp <= m.maxhp * 0.3);
      const rangedHero = T.baseRange(p) >= 3;
      const flee = hunt <= 0 && al.length && kiteStuck < 6 && (adj.length >= 3
        || (adj.length >= 2 && p.hp < p.maxhp * 0.75)
        || (adj.length >= 1 && (p.hp < p.maxhp * 0.35 || teamWounded))
        || (rangedHero && adj.length >= 1
            && adj.some(m => m.def.melee && !m.def.ranged)));
      if (flee) {
        const threats = al.slice().sort((a, b) => T.cheb(a, p) - T.cheb(b, p)).slice(0, 3);
        const S = G.map.length;
        const freeN = (x, y) => DIRS4.filter(d => x + d[0] >= 0 && y + d[1] >= 0
          && x + d[0] < S && y + d[1] < S && G.map[y + d[1]][x + d[0]] === 0).length;
        const score = (x, y) => Math.min(...threats.map(m => T.cheb({ x, y }, m))) - 0.25 * freeN(x, y);
        const steps = DIRS4
          .map(d => ({ d, nx: p.x + d[0], ny: p.y + d[1] }))
          .filter(s => s.nx >= 0 && s.ny >= 0 && s.nx < S && s.ny < S
            && G.map[s.ny][s.nx] === 0 && !T.monsterAt(s.nx, s.ny))
          .sort((a, b) => score(b.nx, b.ny) - score(a.nx, a.ny));
        /* même à score égal (encerclé), on continue de courir : la ligne
           indienne qui en résulte draine l'essaim vers un couloir */
        if (steps.length && score(steps[0].nx, steps[0].ny) >= score(p.x, p.y)) {
          T.tryMove(steps[0].d[0], steps[0].d[1]);
          fled = true; acts.retreat++;
        }
      }
    }

    /* 2) attaque : le sort le plus DÉVASTATEUR (dégâts estimés × affinités
       élémentaires — un mage lance Boule de Feu ×2 sur un orc, pas le sort
       le plus cher), zone en priorité sur un essaim ; pas de gaspillage :
       zone sans cible interdite, sort inutile si l'attaque de base achève,
       Levée des Morts dès qu'un slot de sbire est libre */
    if (G.turn === turnBefore) {
      const NEED_TGT = ['damage', 'slow', 'root', 'drain', 'holy', 'burn', 'execute',
        'multi2', 'multi3', 'dodge', 'splash2', 'pierce', 'stun'];
      const ZONE = ['aoe', 'splash2', 'multi2', 'multi3'];
      const seen = m => G.vis[m.y] && G.vis[m.y][m.x] && T.los(p.x, p.y, m.x, m.y);
      const canHit = d => NEED_TGT.includes(d.effect)
        ? near(Math.max(1, d.range || 1)).some(seen)
        : d.effect === 'aoe' ? near(Math.max(1, d.range || 1)).length >= 1
        : d.effect === 'guard' ? near(4).length >= 1
        : true;
      const tgt0 = near(12).slice().sort((a, b) => T.cheb(a, p) - T.cheb(b, p))[0];
      const est = d => {
        let v = (d.dmg + p.level * 1.6) * T.typeMult(d.type, tgt0 ? tgt0.def.nat : 'noire');
        if (d.effect === 'multi2') v *= 2;
        if (d.effect === 'multi3') v *= 3;
        if (d.effect === 'execute' && tgt0 && tgt0.hp < tgt0.maxhp * 0.3) v *= 2;
        /* zones : la valeur d'un sort de zone = ses dégâts × le nombre de cibles */
        if (d.effect === 'aoe') v *= Math.max(1, Math.min(4, near(Math.max(1, d.range || 1)).length));
        if (d.effect === 'splash2') v *= Math.max(1, Math.min(2, near(Math.max(1, d.range || 1)).length));
        return v;
      };
      const atk = p.skills.map((sk, i) => ({ sk, i })).filter(x => x.sk && x.sk.cool <= 0
        && G.mana >= T.manaCost(p, x.sk.def)
        && !['heal', 'shield', 'cleanse', 'rage', 'mana'].includes(x.sk.def.effect));
      const playable = atk.filter(x => canHit(x.sk.def));
      const swarm = near(3).length >= 2;
      const order = [];
      if (swarm) order.push(...playable.filter(x => ZONE.includes(x.sk.def.effect))
        .sort((a, b) => est(b.sk.def) - est(a.sk.def)));
      order.push(...playable.filter(x => x.sk.def.effect === 'raise' && (G.minions || []).length < 2));
      order.push(...playable.filter(x => !ZONE.includes(x.sk.def.effect) && x.sk.def.effect !== 'raise')
        .sort((a, b) => est(b.sk.def) - est(a.sk.def) || T.manaCost(p, a.sk.def) - T.manaCost(p, b.sk.def)));
      if (!swarm) order.push(...playable.filter(x => ZONE.includes(x.sk.def.effect)));
      /* pas de sort si l'attaque de base achève la cible (économie de mana) */
      const bestBase = tgt0 ? (p.atk + p.level + T.weaponFlat()) * T.typeMult('normal', tgt0.def.nat) : 0;
      if (!(tgt0 && !swarm && tgt0.hp <= bestBase)) {
        for (const { sk, i } of order) {
          if (!sk || sk.cool > 0 || G.mana < T.manaCost(p, sk.def)) continue;
          T.castSkill(i);
          if (G.turn !== turnBefore) { acts.cast++; break; }   // lancée (sinon : pas de cible à portée)
        }
      }
    }

    /* 3) attaque de base (0 mana) : le soigneur ennemi (séraphin) en premier,
       le diablotin au contact en dernier (il explose à sa mort). Un monstre
       ADJACENT (chebyshev ≤ 1) est attaqué même sans ligne de vue : la mêlée
       diagonale est légale — sinon un monstre coinçant derrière un pilier
       crée une boucle de recul infinie */
    if (G.turn === turnBefore) {
      const range = T.baseRange(p);
      const attackable = G.monsters.filter(m => m.hp > 0
        && (T.cheb(m, p) <= 1
            || (T.cheb(m, p) <= range && G.vis[m.y] && G.vis[m.y][m.x] && T.los(p.x, p.y, m.x, m.y))));
      if (attackable.length) {
        const prio = m => (m.type === 'seraphin' ? 0 : 1) + (m.type === 'diablotin' && T.cheb(m, p) <= 1 ? 2 : 0);
        attackable.sort((a, b) => prio(a) - prio(b) || T.cheb(a, p) - T.cheb(b, p));
        T.playerMelee(attackable[0]);
        T.endTurn();
        acts.base++;
      }
    }

    /* 4) déplacement : engagement À DISTANCE de la cible (jamais au contact
       d'elle-même), portail quand l'étage est nettoyé. Héros à distance :
       LAISSER VENIR — un monstre visible aggro à 16 cases et marche vers
       nous ; on l'abat pendant son approche au lieu de courir au milieu
       de la horde (aggro de toute la bande d'un coup) */
    if (G.turn === turnBefore) {
      const range = T.baseRange(p);
      const al = aliveMons();
      let waiting = false;
      if (G.turn === turnBefore) {
        let target = null;
        if (al.length) {
          target = al.slice().sort((a, b) => T.cheb(a, p) - T.cheb(b, p))[0];
          const seen = G.vis[target.y] && G.vis[target.y][target.x] && T.los(p.x, p.y, target.x, target.y);
          if (T.cheb(target, p) <= range && seen) target = null;   // à portée et vu : on attaque au prochain tour
          else if (hunt <= 0 && range >= 3 && seen && T.cheb(target, p) <= range + 4) { target = null; waiting = true; }
        } else if (!G.exitLocked) target = G.exit;
        if (target) {
          const step = bfsStep(p.x, p.y, target.x, target.y);
          if (step) { T.tryMove(step[0], step[1]); acts.engage++; }
        }
      }
      /* attente délibérée : on passe le tour (les monstres approchent) */
      if (waiting && G.turn === turnBefore) { T.endTurn(); acts.wait++; }
      /* anti-blocage résiduel : errance aléatoire */
      if (G.turn === turnBefore) {
        const [rx, ry] = DIRS4[Math.floor(Math.random() * 4)];
        T.tryMove(rx, ry);
        if (++stuck > 400) T.endTurn();  // laisse passer le tour plutôt que de geler
      } else stuck = 0;
    }

    /* mise à jour du compteur de kite : un recul l'incrémente, tout autre tour
       (attaque, potion, attente…) le remet à zéro — seuls les reculs
       CONSÉCUTIFS finissent par forcer un échange de coups */
    if (G.turn !== turnBefore) kiteStuck = fled ? kiteStuck + 1 : 0;

    /* radar anti-blocage : si aucun monstre n'a pris de dégâts pendant 60
       tours (danse de coin de mur, kite stérile), 15 tours de MODE CHASSE :
       plus de recul ni d'attente — on engage et on tape */
    if (aliveMons().length) {
      const monHp1 = G.monsters.reduce((s, m) => s + Math.max(0, m.hp), 0);
      if (monHp1 < monHp0 || G.monsters.length < monCount0) sinceDmg = 0; else sinceDmg++;
      if (sinceDmg > 60) { hunt = 15; sinceDmg = 0; if (DEBUG) console.log('    [dbg] 🐺 MODE CHASSE activé (étage ' + G.floor + ')'); }
    }
    if (hunt > 0 && G.turn !== turnBefore) hunt--;

    /* garde-fou : aucun tour consommé → on force la fin du tour */
    if (G.turn === turnBefore && G.state === 'play') T.endTurn();
    if (DEBUG && (clsId === 'mage' || clsId === 'epeiste' || clsId === 'archer') && G.floor >= 1) {
      const ad = aliveMons().filter(m => T.cheb(m, p) <= 1).length;
      const nd = aliveMons().length ? Math.min(...aliveMons().map(m => T.cheb(m, p))) : -1;
      console.log(`      t${G.turn} f${G.floor} hp${Math.round(p.hp)}/${p.maxhp} mana${G.mana} adj${ad} dMin${nd} kS${kiteStuck} mons${aliveMons().length} @${p.x},${p.y} ` + aliveMons().map(m => `${m.type}@${m.x},${m.y}${m.active ? 'A' : 'z'}${G.map[m.y][m.x] === 2 ? 'EAU' : ''}`).join(' '));
    }
  }
}

/* ---------- Tests : vrai handler clavier (keydown capturé par le stub) ----------
   Régression du bug « héros bloqué après une avance différée bloquée par un mur » :
   le moteur était sain, la cause était la couche clavier —
   1) Caps Lock : e.key en MAJUSCULES n'était reconnu que par la branche
      Shift+direction (fallback minuscule), pas par le déplacement normal ;
   2) auto-repeat : maintenir Shift+direction oscillait armement/annulation. */
function keyboardTests() {
  console.log('\n── Tests : clavier réel — Caps Lock, auto-repeat, blocage mur ──');
  T.startGame('mage');
  T.resetUI();
  const p = G.player;
  G.monsters = []; G.minions = [];
  G.exit = { x: 1, y: 1 }; G.exitLocked = true;      // jamais adjacent au héros
  const sx = p.x, sy = p.y;
  G.map[sy][sx + 1] = 1;                              // mur à droite
  G.map[sy][sx - 1] = 0; G.map[sy + 1][sx] = 0; G.map[sy - 1][sx] = 0;

  /* rapport initial : Shift+direction vers un mur, tour passé (Espace), puis déplacement */
  key({ key: 'D', shiftKey: true });
  ok(G.pendingMove && G.pendingMove[0] === 1 && G.pendingMove[1] === 0, 'Shift+D (e.key majuscule) : avance différée armée');
  G.turn = 0;
  key({ key: ' ' });
  ok(!G.pendingMove, 'avance différée bloquée par le mur : file vidée à la fin du tour');
  ok(p.x === sx && p.y === sy, 'le héros reste sur place (mur)');
  key({ key: 's' });
  ok(p.x === sx && p.y === sy + 1, 'après le blocage mur : le héros peut toujours se déplacer');
  p.x = sx; p.y = sy;

  /* Caps Lock : touche MAJUSCULE sans Shift → le déplacement normal doit marcher */
  key({ key: 'S' });
  ok(p.x === sx && p.y === sy + 1, 'Caps Lock (e.key majuscule, sans Shift) : déplacement normal fonctionnel');
  p.x = sx; p.y = sy;
  key({ key: 'ArrowDown' });
  ok(p.y === sy + 1, 'flèches : déplacement normal intact');
  p.x = sx; p.y = sy;

  /* bump mur : silencieux, aucun tour consommé (design conservé) */
  const t0 = G.turn;
  key({ key: 'd' });
  ok(p.x === sx && p.y === sy && G.turn === t0, 'mur : ni déplacement ni tour consommé (silencieux, par design)');

  /* auto-repeat : maintenir Shift+direction n'oscille pas armement/annulation */
  key({ key: 'z', shiftKey: true });
  key({ key: 'z', shiftKey: true, repeat: true });
  ok(G.pendingMove && G.pendingMove[1] === -1, 'auto-repeat de Shift+direction : l\'avance reste armée');
  key({ key: 'z', shiftKey: true });
  ok(!G.pendingMove, 'Shift+direction (frappe nette) : l\'annulation par re-frappe fonctionne toujours');
  key({ key: 'ArrowUp', shiftKey: true });
  ok(G.pendingMove && G.pendingMove[1] === -1, 'Shift+flèche : avance différée armée');
  G.pendingMove = null;
  T.resetUI();
}

/* ---------- Tests : Lot 22 — Liche à 5 cases, spécialités d'armes évolutives,
   surcoût de mana sort+déplacement, réparation de sauvegarde, portée partagée ---------- */
function featureTests() {
  console.log('\n── Tests : Liche, spécialités évolutives, surcoût mana, sauvegarde, portée partagée ──');
  const flat = () => Array.from({ length: 50 }, () => Array(50).fill(0));
  const seen = () => Array.from({ length: 50 }, () => Array(50).fill(true));
  const mkMon = (x, y, type = 'goblin') => ({ type, def: T.MONSTERS[type], name: T.MONSTERS[type].name,
    emoji: T.MONSTERS[type].emoji, x, y, hp: 500, maxhp: 500, atk: 1, range: 1, mL: 1,
    statuses: { burn: 0, slow: 0, root: 0, stun: 99, shield: 0 }, revived: false, cd: 0,
    summons: 0, active: false, isBoss: false });

  /* ---- Liche : attaque de plus loin (5 cases, comme le mage/archer) ---- */
  eq(T.makeMonster('liche', 5, 5, 1).range, 5, 'Liche : portée d\'attaque à distance 5 (au lieu de 3)');
  eq(T.makeMonster('goblin', 5, 5, 1).range, 3, 'Goblin : portée inchangée (3)');
  eq(T.makeMonster('chaosgod', 5, 5, 30).range, 5, 'Dieu du Chaos : portée inchangée (5)');

  /* ---- spécialités d'armes : effets ÉVOLUTIFS avec le rang + % affiché ---- */
  const wVamp1 = { name: 'Lame Test', flat: 10, pct: 20, lvl: 1, spec: 'vampirique' };
  const wVamp6 = { name: 'Lame Test', flat: 10, pct: 20, lvl: 6, spec: 'vampirique' };
  ok(/vole 10%/.test(T.weaponSpecDesc(wVamp1)), 'vampirique rang 1 : « vole 10% des dégâts » affiché');
  ok(/vole 20%/.test(T.weaponSpecDesc(wVamp6)), 'vampirique rang 6 (x2,0) : « vole 20% des dégâts » affiché');
  ok(T.specVal(wVamp6, 10) === 20, 'specVal : mise à l\'échelle par le rang (10 -> 20 au rang 6)');
  ok(/Vampirique : vole/.test(T.weaponStatLine(wVamp1)), 'weaponStatLine : effet + pourcentage visibles sous l\'arme');
  T.startGame('epeiste'); T.resetUI();
  const ep = G.player;
  ep.weapon = { name: 'Lourde Test', flat: 10, pct: 0, lvl: 6, spec: 'lourde' };
  eq(T.weaponFlat(), 40, 'arme Lourde rang 6 : flat 10 -> 40 (x2 puis x(1+50%x2))');
  ep.weapon = { name: 'Mystique Test', flat: 0, pct: 0, lvl: 6, spec: 'mystique' };
  eq(T.weaponMult(), 1.2, 'arme Mystique rang 6 : +20% dégâts sorts (au lieu de +10%)');
  /* Protectrice rang 6 : -20% dégâts subis */
  T.startGame('tank'); T.resetUI();
  const tk = G.player;
  tk.weapon = { name: 'Bouclier Test', flat: 0, pct: 0, lvl: 6, spec: 'protectrice' };
  tk.hp = tk.maxhp;
  T.hurtPlayer(40);
  eq(tk.maxhp - tk.hp, 32, 'arme Protectrice rang 6 : 40 dgts -> 32 subis (-20% évolutif)');
  /* Brûlante rang 6 : brûlure 4 tours au contact (au lieu de 2) */
  T.startGame('epeiste'); T.resetUI();
  const ep2 = G.player;
  G.map = flat(); G.vis = seen(); G.monsters = [];
  G.exit = { x: 1, y: 1 }; G.exitLocked = true;
  ep2.weapon = { name: 'Ardente Test', flat: 0, pct: 0, lvl: 6, spec: 'brulante' };
  const foe = mkMon(ep2.x + 1, ep2.y);
  G.monsters.push(foe);
  T.playerMelee(foe);
  eq(foe.statuses.burn, 4, 'arme Brûlante rang 6 : brûlure 4 tours au contact (au lieu de 2)');

  /* ---- surcoût de mana : sort + avance différée dans le même tour ---- */
  T.startGame('mage'); T.resetUI();
  const mg = G.player;
  G.map = flat(); G.vis = seen(); G.exit = { x: 1, y: 1 }; G.exitLocked = true;
  const sx = mg.x, sy = mg.y;
  G.monsters = [mkMon(sx + 2, sy)];
  G.mana = 60; G.turn = 0;                 // tour 0 -> endTurn au tour 1 (impair) : pas de régén de mana
  T.queueMove(0, 1);                       // avance différée armée vers le bas
  T.castSkill(0);                          // Boule de Feu (8 mana) -> endTurn -> avance + surcoût
  ok(mg.x === sx && mg.y === sy + 1, 'surcoût payé : le héros se déplace bien après le sort');
  eq(G.mana, 48, 'sort 8 mana + surcoût 4 (50%) : 60 -> 48');
  ok(G.lastCast && G.lastCast.cost === 8, 'G.lastCast trace le sort du tour (coût 8)');
  /* mana insuffisant pour le surcoût -> avance ANNULÉE */
  G.monsters = [mkMon(sx + 2, sy)];
  mg.x = sx; mg.y = sy;
  G.mana = 8; G.turn = 2;                  // tour pair -> endTurn au tour 3 (impair) : pas de régén
  T.queueMove(0, 1);
  T.castSkill(0);                          // les 8 mana partent dans le sort...
  ok(mg.x === sx && mg.y === sy, 'surcoût insuffisant : l\'avance est annulée (héros immobile)');
  eq(G.mana, 0, 'le sort a bien été payé (8), le surcoût de 4 n\'a pu l\'être');
  ok(!G.pendingMove, 'avance annulée : file vidée');

  /* ---- réparation de sauvegarde : valeurs théoriques (70% des maxima) ---- */
  const team = [
    { cls: 'mage', level: 3, maxhp: NaN, hp: 9999, artifacts: [] },   // maxhp cassé + PV > max
    { cls: 'tank', level: 2, maxhp: 100, hp: -5, artifacts: [] },     // PV négatifs
    { cls: 'epeiste', level: 2, maxhp: 100, hp: 50, artifacts: [] },  // cohérent -> intact
  ];
  const rep = T.sanitizeVitals(team, 99999, 100);
  eq(team[0].maxhp, 94, 'maxhp cassé : recalculé (mage niv 3 = 70+12x2)');
  eq(team[0].hp, 66, 'PV > max : réparés à 70% du max théorique (66)');
  eq(team[1].hp, 70, 'PV négatifs : réparés à 70% (70)');
  eq(team[2].hp, 50, 'héros cohérent : PV intacts');
  eq(rep.mana, 70, 'mana > max : réparé à 70% du réservoir (70)');
  eq(rep.repaired, 3, '3 valeurs réparées (2 PV + 1 mana)');
  const okRep = T.sanitizeVitals([{ cls: 'mage', level: 1, maxhp: 70, hp: 70, artifacts: [] }], 30, 60);
  eq(okRep.repaired, 0, 'sauvegarde saine : aucune réparation');

  /* ---- portée d'attaque de base partagée + atténuation -50% ---- */
  T.startGame('tank'); T.resetUI();
  const tk2 = G.player;
  G.map = flat(); G.vis = seen(); G.exit = { x: 1, y: 1 }; G.exitLocked = true;
  G.team = [tk2];
  eq(T.atkRange(tk2), 2, 'tank seul : portée d\'attaque de base 2');
  G.team = [tk2, { cls: 'mage', hp: 10 }];
  eq(T.atkRange(tk2), 5, 'un mage VIT dans l\'équipe : le tank frappe à 5 cases');
  G.team = [tk2, { cls: 'mage', hp: 0 }];
  eq(T.atkRange(tk2), 2, 'le mage est KO : le partage ne s\'applique plus');
  /* atténuation : tank (non-mage) à 4 cases -> -50% ; à 1 case -> dégâts pleins */
  G.team = [tk2, { cls: 'mage', hp: 10 }];
  G.monsters = [];
  const loin = mkMon(tk2.x + 4, tk2.y), pres = mkMon(tk2.x + 1, tk2.y);
  G.monsters.push(loin, pres);
  T.playerMelee(loin);
  const dLoin = 500 - loin.hp;
  T.playerMelee(pres);
  const dPres = 500 - pres.hp;
  eq(dLoin, Math.round(dPres / 2), 'tank à 4 cases : dégâts moitié (même attaque, -50% portée)');
  ok(dPres > dLoin, 'au contact, le même tank frappe deux fois plus fort');
  /* le mage, lui, ne subit pas d'atténuation à distance */
  T.startGame('mage'); T.resetUI();
  const mg2 = G.player;
  G.map = flat(); G.vis = seen(); G.exit = { x: 1, y: 1 }; G.exitLocked = true;
  G.team = [mg2]; G.monsters = [];
  const loinM = mkMon(mg2.x + 4, mg2.y), presM = mkMon(mg2.x + 1, mg2.y);
  G.monsters.push(loinM, presM);
  T.playerMelee(loinM);
  const dLoinM = 500 - loinM.hp;
  T.playerMelee(presM);
  const dPresM = 500 - presM.hp;
  eq(dLoinM, dPresM, 'mage à 4 cases : aucune atténuation (dégâts pleins)');

  /* ---- 🛡 buff PV du Tank (Lot 23) : 165 de base, +20/niveau ---- */
  eq(T.CLASSES.tank.hp, 165, 'Tank : 165 PV de base (au lieu de 135)');
  eq(T.CLASSES.tank.hpG, 20, 'Tank : +20 PV par niveau (au lieu de 18)');
  T.startGame('tank'); T.resetUI();
  eq(G.player.maxhp, 165, 'Tank niveau 1 : 165 PV effectifs');
  T.resetUI();
}

function simTests(runs) {
  console.log(`\n── Simulation : ${runs} partie(s) par classe, bot JOUEUR MOYEN-FORT (150 étages max) ──`);
  const classes = ['mage', 'tank', 'epeiste', 'archer'];
  const summary = {};
  for (const cls of classes) {
    const results = [];
    for (let r = 0; r < runs; r++) {
      const t0 = Date.now();
      const res = playBot(cls);
      res.ms = Date.now() - t0;
      res.turns = G.turn;
      results.push(res);
      const tag = res.result === 'win' ? '🏆 VICTOIRE' : res.result === 'dead' ? '☠ mort' : '⚠ ' + res.result;
      console.log(`  ${T.CLASSES[cls].emoji} ${T.CLASSES[cls].name.padEnd(7)} run ${r + 1} : ${tag} à l'étage ${res.floor}, niveau ${res.level}, équipe ${res.team}, ${res.hp} % PV — ${res.turns} tours, ${res.ms} ms`);
    }
    summary[cls] = results;
  }
  console.log("\n── Résumé d'équilibrage ──");
  for (const cls of classes) {
    const rs = summary[cls];
    const wins = rs.filter(r => r.result === 'win').length;
    const floors = rs.map(r => r.floor);
    const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
    console.log(`  ${T.CLASSES[cls].emoji} ${T.CLASSES[cls].name.padEnd(7)} : ${wins}/${rs.length} victoires — étage moyen atteint ${avg(floors)} (min ${Math.min(...floors)}, max ${Math.max(...floors)})`);
  }
}

/* ---------- 6. Lancement ---------- */
const args = process.argv.slice(2);
const unitOnly = args.includes('--unit');
const DEBUG = args.includes('--debug');
/* ---------- Tests : nouveaux monstres (Lot 22) ---------- */
function monsterTests() {
  console.log('\n── Tests : nouveaux monstres (gelée, diablotin, harpie, golem, sirène, spectre, séraphin, hydre) ──');
  const NEW = ['gelee', 'diablotin', 'harpie', 'golem', 'sirene', 'spectre', 'seraphin', 'hydre'];
  const flat = () => Array.from({ length: 50 }, () => Array(50).fill(0));
  const seen = () => Array.from({ length: 50 }, () => Array(50).fill(true));
  const setup = () => {
    T.startGame('tank'); T.resetUI();
    G.map = flat(); G.vis = seen(); G.explored = seen(); G.monsters = []; G.minions = [];
    G.exit = { x: 1, y: 1 }; G.exitLocked = true;
    const p = G.player; p.x = 25; p.y = 25; p.statuses.dodge = 0;
    p.hp = p.maxhp = 100000;
    return p;
  };
  const spawn = (type, x, y) => { const m = T.makeMonster(type, x, y, 1, false); m.active = true; G.monsters.push(m); return m; };

  /* données */
  for (const k of NEW) {
    const d = T.MONSTERS[k];
    ok(d && d.floors && d.floors[0] <= d.floors[1], `${k} : fenêtre d'étages définie (${d.floors})`);
    ok(!!T.TYPE_INFO[d.nat] && !!T.TYPE_INFO[d.atype], `${k} : nature et type d'attaque valides (${d.nat}/${d.atype})`);
    ok(!d.ranged || !!T.TYPE_INFO[d.rtype], `${k} : type du tir valide`);
    ok(T.MONSTER_WEIGHT[k] > 0, `${k} : poids de bande défini`);
  }
  for (const nat of ['eau', 'air', 'lumiere'])
    ok(Object.values(T.MONSTERS).some(d => d.nat === nat), `nature « ${nat} » présente dans le bestiaire`);
  ok(T.floorPool(25).includes('harpie') && T.floorPool(25).includes('gelee'), 'étage 25 : harpies et gelées');
  ok(!T.floorPool(31).includes('gelee'), 'étage 31 : plus de gelées');
  ok(!T.floorPool(144).includes('seraphin'), 'étage 144 : séraphins exclus du gauntlet final');
  let p = setup();
  eq(T.meleeType(spawn('harpie', 1, 1)), 'air', 'harpie : coups de type air');
  eq(T.meleeType(spawn('orc', 2, 2)), 'normal', 'orc : règle historique conservée (normal)');
  eq(T.meleeType(spawn('dragon', 3, 3)), 'feu', 'dragon : règle historique conservée (feu)');

  /* 🫧 gelée : division, portail scellé, XP réduite, pas de seconde division */
  p = setup();
  let g = spawn('gelee', 30, 30);
  T.killMonster(g);
  let kids = G.monsters.filter(m => m.type === 'gelee');
  eq(kids.length, 2, 'gelée : se divise en 2 petites gelées à sa mort');
  ok(kids.every(k => k.split && k.maxhp === Math.round(g.maxhp * 0.4)), 'petites gelées : 40 % des PV, marquées divisées');
  ok(G.exitLocked, 'gelée divisée : le portail reste scellé');
  T.killMonster(kids[0]);
  eq(G.monsters.filter(m => m.type === 'gelee').length, 1, 'petite gelée : ne se divise pas à nouveau');

  /* 🔥 diablotin : explosion à 1 case */
  p = setup();
  let hp0 = p.hp;
  T.killMonster(spawn('diablotin', 26, 25));
  ok(p.hp < hp0 && p.statuses.burn > 0, 'diablotin adjacent : l\'explosion blesse et brûle');
  p = setup(); p.statuses.burn = 0; hp0 = p.hp;
  T.killMonster(spawn('diablotin', 29, 25));
  ok(p.hp === hp0 && !p.statuses.burn, 'diablotin à distance : explosion sans effet');

  /* 🦅 harpie : recule quand on s'approche */
  p = setup();
  let h = spawn('harpie', 27, 25);
  T.monsterAct(h);
  ok(Math.max(Math.abs(h.x - p.x), Math.abs(h.y - p.y)) > 2, 'harpie à 2 cases : recule');

  /* 🗿 golem : peau de pierre */
  p = setup();
  let gol = spawn('golem', 30, 30), gob = spawn('goblin', 32, 32);
  gol.hp = gol.maxhp = gob.hp = gob.maxhp = 1000;
  T.damageMonster(gol, 100, 'normal'); T.damageMonster(gob, 100, 'normal');
  eq(1000 - gol.hp, 50, 'golem : dégâts normaux divisés par 2');
  gol.hp = 1000; T.damageMonster(gol, 100, 'air');
  ok(1000 - gol.hp > 100, 'golem : le vent reste super efficace (pas de réduction)');

  /* 🧜 sirène : attire le héros */
  p = setup();
  let sir = spawn('sirene', 30, 25); sir.cd = 4;            // cd → 5 : chant
  T.monsterAct(sir);
  eq(p.x, 27, 'sirène : le chant attire le héros de 2 cases');
  p = setup();
  G.map[25][26] = 1; G.map[24][26] = 1; G.map[26][26] = 1;  // mur entre les deux
  sir = spawn('sirene', 29, 25); sir.cd = 4;
  T.monsterAct(sir);
  eq(p.x, 25, 'sirène : le chant n\'attire jamais à travers un mur');

  /* 👻 spectre : siphon du mana partagé */
  p = setup();
  G.mana = 50;
  let sp = spawn('spectre', 28, 25); sp.cd = 3;             // cd → 4 : siphon
  T.monsterAct(sp);
  eq(G.mana, 30, 'spectre : le siphon retire 20 mana au réservoir partagé');

  /* 😇 séraphin : soigne les monstres proches */
  p = setup();
  let ser = spawn('seraphin', 35, 35), ally = spawn('orc', 36, 36);
  ally.hp = 1; ser.cd = 4;
  T.monsterAct(ser);
  ok(ally.hp > 1, 'séraphin : soigne un monstre proche');

  /* 🐍 hydre : régénère, sauf si elle brûle */
  p = setup();
  let hy = spawn('hydre', 40, 40);
  hy.hp = 100; T.monsterAct(hy);
  ok(hy.hp > 100, 'hydre : régénère');
  hy.hp = 100; hy.statuses.burn = 2; T.monsterAct(hy);
  eq(hy.hp, 100, 'hydre brûlée : pas de régénération');

  /* ⚔ Lot 27/29 : attaque des 8 nouveaux monstres — divisée de moitié à leur
     introduction, puis réajustée (Lot 29 : diablotin/golem/sirène/spectre remontent) */
  const ATK27 = { gelee: 2, diablotin: 5, harpie: 3, golem: 6, sirene: 7, spectre: 8, seraphin: 7, hydre: 8 };
  for (const k of NEW) eq(T.MONSTERS[k].atk, ATK27[k], `${k} : attaque de base ${ATK27[k]} (en jeu ×1,3)`);

  /* 🌊 Lot 27 : LACS — infranchissables pour les héros et les monstres
     terrestres, traversables par hydre / sirène / dragon */
  p = setup();
  G.map[25][26] = 2; G.map[26][25] = 2;   // deux tuiles d'eau autour du héros
  const t0 = G.turn;
  T.tryMove(1, 0);
  ok(p.x === 25 && p.y === 25 && G.turn === t0, 'héros : le lac bloque comme un mur (aucun tour consommé)');
  const orc = spawn('orc', 27, 27), gob2 = spawn('goblin', 40, 40);
  const hyd = spawn('hydre', 27, 25), sir2 = spawn('sirene', 30, 30), dra = spawn('dragon', 35, 35);
  ok(T.monCanEnter(hyd, 26, 25) && T.monCanEnter(sir2, 26, 25) && T.monCanEnter(dra, 26, 25),
    'hydre, sirène des abysses et dragon : autorisés dans l\'eau');
  ok(!T.monCanEnter(orc, 26, 25) && !T.monCanEnter(gob2, 26, 25),
    'orc et goblin : l\'eau leur est interdite');
  T.stepToward(hyd, 26, 25);
  ok(hyd.x === 26 && hyd.y === 25, 'hydre : nage jusqu\'à la case d\'eau ciblée');
  T.stepToward(orc, 26, 25);
  ok(!(orc.x === 26 && orc.y === 25), 'orc : contourne le lac (jamais dans l\'eau)');
  /* le chant de la sirène n'attire jamais le héros dans un lac */
  p = setup();
  const sir3 = spawn('sirene', 30, 25); sir3.cd = 4;          // même géométrie que le test de chant
  G.map[25][26] = 2; G.map[25][27] = 2; G.map[25][28] = 2;    // lac continu entre le héros et la sirène
  T.monsterAct(sir3);
  ok(p.x === 25 && G.map[p.y][p.x] !== 2, 'sirène : le chant ne tire jamais le héros dans l\'eau');

  /* génération : chaque étage a ses lacs, portail et départ sur la terre ferme.
     Lot 30 : l'eau est COMPACTE — le plus grand étang fait au moins 6 tuiles
     d'un seul tenant et concentre l'essentiel de l'eau (plus de flaques
     éparpillées par la croissance aléatoire d'avant) */
  const waterComponents = () => {
    const seenL = Array.from({ length: 50 }, () => Array(50).fill(false));
    const sizes = [];
    for (let yy = 0; yy < 50; yy++) for (let xx = 0; xx < 50; xx++) {
      if (G.map[yy][xx] !== 2 || seenL[yy][xx]) continue;
      let n = 0; const q = [[xx, yy]]; seenL[yy][xx] = true;
      while (q.length) {
        const [cx, cy] = q.pop(); n++;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < 50 && ny < 50 && G.map[ny][nx] === 2 && !seenL[ny][nx]) {
            seenL[ny][nx] = true; q.push([nx, ny]);
          }
        }
      }
      sizes.push(n);
    }
    return sizes;
  };
  for (let f = 1; f <= 4; f++) {
    T.spawnFloor(f);
    let n = 0; G.map.forEach(row => row.forEach(v => { if (v === 2) n++; }));
    ok(n >= 2, `étage ${f} : au moins 2 tuiles de lac générées (${n} trouvées)`);
    const sizes = waterComponents();
    const smallest = Math.min(...sizes);
    ok(smallest >= 7, `étage ${f} : aucun étang éparpillé — le plus petit fait ${smallest} tuiles d'un seul tenant`);
    ok(sizes.length <= 4, `étage ${f} : au plus 4 étangs (${sizes.length} trouvés, tailles ${sizes.join('/')})`);
    ok(G.map[G.exit.y][G.exit.x] === 0, `étage ${f} : le portail est sur la terre ferme`);
    ok(G.map[G.player.y][G.player.x] !== 2, `étage ${f} : le héros ne démarre pas dans un lac`);
  }

  /* ⭐ Lot 27 : XP PARTAGÉE — chaque héros vivant gagne l'XP complète */
  p = setup();
  const h2 = JSON.parse(JSON.stringify(p));
  h2.name = 'Réserve XP'; h2.xp = 0; h2.level = 1; h2.hp = h2.maxhp = 100; h2.maxmp = 20;
  const h3 = JSON.parse(JSON.stringify(p));
  h3.name = 'KO XP'; h3.hp = 0; h3.xp = 0;
  G.team.push(h2, h3);
  const xpActif0 = p.xp, mh0 = h2.maxhp;
  T.gainXp(500);
  ok(p.xp !== xpActif0 || p.level > 1, 'héros actif : gagne l\'XP du monstre vaincu');
  ok(h2.level > 1, 'réserviste vivant : monte de niveau avec l\'XP partagée (XP complète)');
  ok(h2.maxhp > mh0 && h2.hp > 0, 'réserviste vivant : gains de PV max et soin de montée appliqués');
  ok(h3.xp === 0, 'héros KO : ne gagne pas d\'XP tant qu\'il n\'est pas ressuscité');
  G.team.length = 1;
  G.pendingLevels = 0;
  T.resetUI();
}

const runs = (() => { const i = args.indexOf('--sim'); return i >= 0 ? Math.max(1, parseInt(args[i + 1], 10) || 1) : 1; })();

console.log('⚔ ROYAUMES DU CHAOS — tests headless (moteur chargé depuis js/, ordre de loader.js)');
unitTests();
genTests();
buffTests();
balanceTests();
turnTests();
laboTests();
vignetteTests();
animTests();
tutoTests();
keyboardTests();
featureTests();
spriteTests();
monsterTests();
if (!unitOnly) simTests(runs);

console.log(`\n════════════════════════════════════════
  ${passed} test(s) unitaire(s) réussi(s), ${failed} en échec
════════════════════════════════════════`);
process.exit(failed ? 1 : 0);
