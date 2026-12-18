# SPECIFICATION — « Royaumes du Chaos » ⚔

> **Objet de ce document** : décrire le jeu de façon suffisamment précise (données, formules,
> algorithmes, interface, équilibrage, tests) pour qu'il puisse être **reconstruit à l'identique**
> à partir de cette seule spécification. Si vous (IA ou humain) recevez ce fichier, suivez le
> §26 « Guide de reconstruction pas à pas ».

---

## 1. Vue d'ensemble & contraintes

- **Roguelike médiéval 2D, tour par tour, tuiles**, jouable **dans le navigateur** depuis un
  fichier local (`file://`) — **aucun serveur, aucune dépendance, aucun build**.
- **Fichiers** : `index.html` (HTML) inclut `style.css` et `loader.js` ; le chargeur insère
  les scripts JavaScript vanilla de `js/` dans l'ordre de sa liste `FILES` (`async=false`,
  portée globale partagée, compatible `file://`). Les sections ci-dessous correspondent à ces
  fichiers (utilitaires → `util.js`, données → `data-*.js`, … démarrage → `main.js`).
  Un `README.md` (manuel joueur) et ce `SPECIFICATION.md` l'accompagnent.
- Canvas plein écran, rendu `requestAnimationFrame`, emoji comme sprites.
- But : descendre les **150 étages** et vaincre le **Dieu du Chaos** (étage 150).
- Machine d'états : `G.state ∈ {'menu','play','modal','dead','win'}`.

## 2. Structure du fichier `index.html` (ordre exact des sections)

```
<head> … <style> (CSS : HUD, skillbar, log, help, modales, cartes de classe, typeTag, .sspec)
<body>
  <canvas id="game">
  <div id="hud">        : hudName, floorLine, monsterTxt, hudLvl, hudXpTxt, xpFill,
                          hpTxt/hpFill/hpBarTxt, mpTxt/mpFill/mpBarTxt, weaponLine,
                          saveBtn (💾), laboBtn (🧪), teamLine
                          (Lot 27 : le bouton teamBtn 👥 a été retiré du HUD —
                          la fenêtre reste accessible via la touche T et les icônes d'équipe)
  <div id="skillbar">   : une div .slot par compétence du héros actif
  <div id="log">        : journal de combat REPLIABLE (bouton 📜 + panneau #logBody, 30 lignes max)
  <div id="help">       : aide bas-droite REPLIABLE (bouton ❓ Aide + panneau #helpBody)
  <div id="overlay"><div id="modal"> : modales
  <input type="file" id="loadFile">  : caché, chargement de sauvegarde
<script> (ordre des blocs) :
  1. Utilitaires (rnd, ri, choice, clamp, cheb, los)
  2. Types de dégâts (TYPE_INFO, CHART, typeMult)
  3. CLASSES (4)
  4. SKILLS (4 classes × 7 compétences ; le tank en a 8 avec le Gardien du Bastion)
  5. EVOLUTIONS (4 classes → 32 voies × 3 compétences)
  6. MONSTERS (19 types) + floorPool
  7. WEAPON_NAMES + genWeapon + WEAPON_SPECS
  8. ARTIFACTS + ARTIFACT_SLOTS + INGREDIENTS + ING_WEIGHTS + RECIPES
  9. État global G + canvas/resize
 10. genFloor (génération d'étage) + makeMonster + spawnFloor
 11. computeVisible (brouillard) + makePlayer + skillPool + applyEvolution
     + hasArtifact + weaponMult/weaponFlat + skillDmg + playerAtk
     + RANGE_CAP + skillSpec + xpNext
 12. log/updateHUD/typeTag/renderSkillbar
 13. showModal + file de modales (pumpModals, queueModal, queueLevelUp)
     + showClassSelect (menu) + showTutorial (tutoriel 4 pages) + gainXp/openLevelUp/afterLevelChoice
     + offerWeapon + équipe (offerCompanion, queueEvolution, chooseEvolutionFor,
       showTeamModal, setActive, dismissMember) + labo (showLaboModal, showWeaponMenu,
       showArtifactMenu, chooseWeaponHero,
       equipWeapon, unequipWeapon, fuseWeapons, chooseArtifactHero, equipArtifact,
       unequipArtifact, fuseArtifacts, countFusions, fuseAll, craftPotion, usePotion)
 14. Combat : floatText, screenFlash (contour d'écran), addAnim (animations d'attaque),
     dropIngredient, dropArtifact,
     damageMonster, killMonster, healPlayer, healSilent, playerMelee,
     visibleEnemiesInRange, castSkill
 15. IA monstres : monsterAt, isWalkable, hurtPlayer, monsterRangedAttack,
     monsterMeleeAttack, stepToward, monsterAct, chaosGodAct, tickMonsterStatuses
 16. endTurn + tryMove + descend
 17. Sauvegarde : SAVE_KEY/SAVE_V, serializeMember/serializeGame, saveToLocal,
     readLocalSave, autoSave, saveToFile, loadMember, loadGame, showSaveError
 18. gameOver + winGame
 19. draw (rendu)
 19bis. Sprites : HERO_SPRITES/EVO_SPRITES/EVO_ELEMENT/MONSTER_SPRITES/MONSTER_SCALE,
      SPRITES, loadSprite, removeBackground, cropToContent, tintCanvas, heroSprite,
      makeChaosGodSprite (Dieu du Chaos procédural)
 20. KEYMAP + keydown
 21. startGame
 22. Wrapper showModal (crochet G.afterModal + relance de la file) + câblage boutons
     (saveBtn, laboBtn, loadFile — Lot 27 : teamBtn retiré) + requestAnimationFrame(draw) + showClassSelect()
```

## 3. État global `G` (schéma exact)

```js
const SIZE=50;                                 // grille 50×50
let T=tileForScreen();                         // tuile ADAPTÉE À L'ÉCRAN : clamp(round(innerHeight/24), 40, 64)
const G = {
  state:'menu', floor:0, turn:0,
  player:null,                    // référence au MEMBRE ACTIF de team
  team:[],                        // équipe, max TEAM_MAX=4 membres
  startCls:null,                  // classe du personnage de départ (exclue des recrues)
  fragments:0,                    // Fragments du Chaos vaincus (compteur)
  evoTokens:0,                    // évolutions en attente de choix
  modalQueue:[],                  // modales en file : {html, buttons, tag} ou {tag:'level'}
  bag:{artifacts:[], weapons:[], ing:{}}, // butin : artefacts {id,lvl} + armes + ingrédients (id→nombre)
  potions:{},                     // potions fabriquées (id recette → nombre)
  guardian:null, guardTurns:0,        // 🛡 Gardien du Bastion (tank) : redirige les dégâts (non sauvegardé)
  pendingMove:null,                   // ⏩ avance différée [dx,dy] : exécutée à la FIN du tour (non sauvegardée)
  lastCast:null,                      // 🥾 {turn, cost} du dernier sort → surcoût +50% si déplacement combiné (non sauvegardé)
  potUsed:0,                          // 🧪 potions bues cet étage (max 3, hors Résurrection)
  monsters:[], map:null, explored:null, exit:null, exitLocked:false,
  pendingLevels:0, floats:[], keys:{},
  arrow:null,                     // boussole : {dx, dy, dist, life, color}
  afterModal:null,                // crochet : fonction lancée après fermeture de modale
  mana:0, manaMax:0,              // 💙 réservoir de mana PARTAGÉ par toute l'équipe
  reviveReady:0,                             // 🕯️ étage à partir duquel la Potion de Résurrection est réutilisable
  minions:[],                     // ☠ sbires du Nécromancien : {name, emoji, x, y, hp, maxhp, atk, ttl}
  lastSlain:null,                 // dépouille du dernier ennemi vaincu : {name, emoji, mL, maxhp, atk} (60 %)
};
```

Hors `G` : `modalOpen` (booléen), `G.vis` (grille de visibilité, recréée par `computeVisible`).

## 4. Utilitaires

```js
rnd = n => Math.floor(Math.random()*n)
ri = (a,b) => a + rnd(b-a+1)          // entier inclusif
choice = a => a[rnd(a.length)]
clamp = (v,a,b) => max(a, min(b, v))
cheb = (a,b) => max(|a.x-b.x|, |a.y-b.y|)   // distance de Tchebychev (8 directions)
los(x0,y0,x1,y1) : Bresenham ; renvoie false si un mur (map=1) est traversé
```

## 5. Types de dégâts (8)

`normal, feu, eau, terre, air, noire, lumiere, esprit` — chacun avec nom + couleur
(`TYPE_INFO`). Table d'efficacité **type d'ATTAQUE → nature du DÉFENSEUR** (`CHART`) :

| Attaque | ×1,5 contre | ×0,6/0,75 contre |
|---|---|---|
| feu | air | eau (0,6) |
| eau | feu | terre (0,6) |
| air | terre | eau (0,6) |
| terre | eau | air (0,6) |
| noire | lumiere | esprit (0,75) |
| lumiere | noire | — |
| esprit | noire | lumiere (0,75) |
| normal | — | — |

`typeMult(atk,nat)` = valeur de la table ou 1. Les dégâts finaux sont
`max(1, round(montant × mult))`. L'effet `pierce` ignore la table (mult=1).

## 6. Classes (4)

| id | nom | emoji | PV | mana | +PV/niv | +mana/niv | att base | passif |
|---|---|---|---|---|---|---|---|---|
| mage | Mage | 🧙 | 70 | 60 | 12 | 8 | 6 | — |
| tank | Tank | 🛡️ | 165 | 25 | 20 | 4 | 8 | — |
| epeiste | Épeiste | ⚔️ | 100 | 40 | 14 | 6 | 10 | vole 10 % des dégâts du coup fatal (annulé si le monstre se relève) |
| archer | Archer | 🏹 | 85 | 50 | 12 | 7 | 8 | +1 mana par tour |

**Plafonds de longue portée** (`RANGE_CAP`) : mage 5, archer 5, epeiste 3, tank 2.
Aucune compétence ne dépasse son plafond ; chaque classe possède au moins une attaque à son plafond.
**Overrides d'évolution** (`baseRange(p)`) : 🎯 Sniper → **7**, 🤠 Cowboy → **3** (attaque de base
et plafond d'affichage `skillSpec`) ; **vision** (`visRadius(p)`) : Sniper → **12** au lieu de 9.

## 7. Compétences de base (4 × 7)

Chaque définition : `{id, name, type, mana, range, dmg, effect, desc}` (+ `cd` optionnel).
`dmg` est la **base** ; pour l'effet `heal`, `dmg` = **pourcentage** des PV max soignés ;
pour `mana`, `dmg` = points de mana restaurés. La 1ʳᵉ compétence est acquise au niveau 1.
**Surcoût non-mage** (`manaCost(p,def)`) : le coût effectif est `round(mana × 1,5)` pour tank,
épeiste et archer (et leurs évolutions) ; le mage (et ses évolutions) reste au tarif de base.
Appliqué au contrôle de mana, à la dépense et à l'affichage de la barre de compétences.

**Mage** : m1 Boule de Feu (feu, 8, portée 4, 15, damage) · m2 Jet d'Eau (eau, 10, 5, 16, slow) ·
m3 Rafale Tranchante (air, 12, 3, 13, splash2) · m4 Prison de Terre (terre, 13, 3, 12, root) ·
m5 Siphon d'Âme (noire, 16, 3, 22, drain) · m6 Lumière Sacrée (lumiere, 12, 5, 15, holy) ·
m7 Écho des Esprits (esprit, 18, 3, 13, aoe).

**Tank** : t1 Frappe de Bouclier (terre, 6, 1, 12, stun) · t2 Mur de Pierre (terre, 10, 0, 0, shield) ·
t3 Onde de Choc (air, 12, 2, 13, aoe) · t4 Vague Réconfortante (eau, 12, 0, 22 %, heal) ·
t5 Colère Tellurique (terre, 16, 1, 24, damage) · t6 Sanctification (lumiere, 14, 0, 0, cleanse) ·
t7 Cri de Guerre (esprit, 8, 0, 0, rage) ·
t8 Gardien du Bastion (terre, 14, 0, 0, guard — pendant 3 tours après le sien, le tank encaisse
les dégâts destinés aux autres héros, même actifs à sa place ; son propre bouclier s'applique ;
s'il tombe, la protection cesse ; non cumulable dans le temps : relancer remet le compteur à 3).

**Épeiste** : e1 Fente Rapide (normal, 6, 1, 9, multi2) · e2 Lame de Vent (air, 8, 3, 15, damage) ·
e3 Danse des Lames (normal, 14, 1, 9, multi3) · e4 Lame Ardente (feu, 12, 1, 18, burn) ·
e5 Riposte du Faucon (air, 10, 1, 16, dodge, **cd 3**) · e6 Frappe des Esprits (esprit, 16, 1, 21, pierce) ·
e7 Exécution (noire, 20, 1, 24, execute).

**Archer** : a1 Tir à l'Arc (normal, 3, 4, 12, damage) · a2 Flèche Perforante (normal, 10, 4, 16, pierce) ·
a3 Volée (normal, 16, 3, 11, aoe) · a4 Jet Précis (air, 10, 5, 18, damage) ·
a5 Flèche Barbelée (normal, 12, 4, 14, slow) · a6 Esquive du Chasseur (air, 8, 3, 12, dodge) ·
a7 Tir Mortel (noire, 18, 4, 22, execute).

### Sémantique des effets (switch de `castSkill`)

Ciblage : `visibleEnemiesInRange(range)` = monstres visibles (fog + LOS) triés par distance,
**ciblage automatique du plus proche**. Effets nécessitant une cible :
`damage, slow, root, drain, holy, burn, execute, multi2, multi3, dodge, splash2, pierce, stun, aoe`
(**Lot 27** : `aoe` rejoint la liste — une zone lancée sans cible à portée est refusée,
aucun mana n'est gaspillé ; `multi3` respecte désormais la portée `range` de sa compétence
au lieu d'une portée 1 codée en dur).

| effet | comportement exact |
|---|---|
| damage | **mini-zone** : frappe les 2 ennemis les plus proches à portée (compétence de dégât de proximité) ; si `range ≥ baseRange` (longue portée), 1 seule cible |
| slow | dégâts + `statuses.slow=2` (la cible n'agit qu'1 tour sur 2, sur tours impairs) |
| root | dégâts + `statuses.root=2` (immobile) |
| stun | dégâts + `statuses.stun=1` |
| burn | dégâts + `statuses.burn=3` (5 % PV max du monstre par tour) |
| drain | dégâts + soigne le lanceur de 50 % des dégâts réels (25 % pour le Souffle de l'Aïeul : taux `drainPct` par compétence) |
| holy | dégâts **×2 si la cible est de nature `noire`** |
| execute | dégâts ×2 si cible < 30 % PV, + vole 25 % des dégâts en PV |
| multi2 | 2 frappes sur la même cible (si elle survit) |
| multi3 | 3 frappes sur les ennemis ≤ portée, la plus proche d'abord, arrêt si plus de cible |
| dodge | dégâts + `statuses.dodge=1` (esquive le prochain coup reçu) |
| splash2 | attaque de zone : frappe les **4 ennemis les plus proches** à portée (**+50 % de dégâts**) |
| aoe | attaque de zone : frappe les **4 ennemis les plus proches** à ≤ portée (portée = `range` de la compétence, **+50 % de dégâts**) |
| pierce | dégâts en **ignorant la table d'efficacité** |
| heal | soigne `dmg` % des PV max du lanceur |
| shield | `statuses.def` (−50 % subis ; **tank : −60 %, 6t**) |
| rage | `statuses.rage` (+30 % dégâts ; **tank Cri de Guerre : ×1,5, 6t, ET +0,5 portée/niveau aux coéquipiers**) |
| guard | **Gardien du Bastion (tank)** : `G.guardian/G.guardTurns` — 3 tours après le sien, `hurtPlayer` redirige vers le tank (même en réserve, bouclier perso appliqué, KO → fin de protection) |
| cleanse | retire brûlure/malédiction/poison du lanceur + soigne 12 % PV max |
| mana | restaure `dmg` points de mana |

### ⚙ Spécialités affichées (sous la ligne d'amélioration, dans la barre de sorts)

`skillSpec(sk)` dérive l'étiquette, dans cet ordre de priorité :
1. `(range||1) >= baseRange(joueur actif)` → `🏹 Longue portée (max N cases)`
2. execute → `💥 Dégâts lourds (x2 si cible affaiblie)`
3. damage (sous la portée max) → `⚔ Frappe jusqu'à 2 ennemis proches` ; aoe/splash2 → `⚔ Attaque de zone : 4 cibles max` ; multi3 → `⚔ Attaque de zone`
4. slow/root/stun/burn → `🕸 Effet de statut`
5. shield/rage/heal/cleanse/mana/dodge → `💫 Buff / soin du héros`
6. drain → `🩸 Vol de vie` ; 7. pierce → `🎯 Perforante` ; 8. multi2 → `⚔ Frappe multiple` ;
9. sinon `⚔ Dégâts ciblés`.

Les compétences d'évolution portent en plus `— voie {NomDeLÉvolution}` (champ `evoName`
posé sur les defs par `skillPool`).

## 8. Évolutions de classe

**Déclencheur** : à chaque **2 Fragments vaincus** (`G.fragments % 2 === 0`), `G.evoTokens++`
et une modale propose de choisir **un héros de l'équipe non encore évolué** (actif ou réserve),
puis sa **voie** (définitive, une seule évolution par héros). Un bouton « Plus tard » conserve
le jeton, réutilisable depuis l'onglet 👥 Équipe.

**Effet** (`applyEvolution`) : bonus permanents `bhp` PV max / `bmp` mana max / `batk` attaque ;
nom et emoji du héros deviennent ceux de la voie ; les compétences exclusives de la voie
(2-4 selon la voie) s'ajoutent au pool apprenable (`skillPool` = `SKILLS[cls]` + compétences
de la voie). `bmp` accroît aussi le réservoir commun (§12) et y verse son montant de mana.

Structure : `EVOLUTIONS[cls]` = liste de `{id, name, emoji, bhp, bmp, batk, desc, skills:[defs]}`.

**🔄 Changement de voie (unique)** : un héros **déjà évolué** peut changer **une seule fois**
d'évolution — bouton « Changer la voie » dans l'onglet 👥 Équipe (ligne du héros : « 1 changement
de voie disponible » / « changement utilisé »), `chooseNewEvolution(m)` (refus si `!m.evo` ou
`m.evoChanged`) liste les autres voies de sa classe. `changeEvolution(m, newE)` : retire les
bonus `bhp/bmp/batk` de l'ancienne voie (PV bornés au nouveau max, `syncMana`), **remplace** les
compétences de l'ancienne voie déjà apprises par celles de la nouvelle (dans l'ordre, **mêmes
rangs ★**, `cool` 0), applique la nouvelle voie (identité + bonus) et pose `m.evoChanged=true`
(définitif ; refus silencieux ensuite). Le drapeau est persisté (`evoChanged` par membre, §22).

**✨ Affinités élémentaires** (`EVO_ELEM` : id de voie → élément ; `ELEM_PREY` : cycle proie ;
`heroElem(m)` ; `elemBonus(m, nature, type)` = 1 ou 1,25) : les voies élémentaires donnent
**+25 % de dégâts** — Lumière et Esprit contre la nature Ténèbres, Vent contre Terre, Eau
contre Feu ; Feu/Terre/Ténèbres (pas de proie dans le bestiaire) ont une **maîtrise** : +25 %
quand ils attaquent avec leur propre élément. Héros non évolué : aucun bonus. Le multiplicateur
s'applique dans `damageMonster` **après** `typeMult`, jamais aux sbires.

**☠ Nécromancien — Levée des Morts** (`mn4`, 4e compétence exclusive, mana 24, recharge 6,
effect `'raise'`) : ressuscite le **dernier ennemi vaincu** (`G.lastSlain`, snapshot à chaque
kill hors chaosgod : 60 % de ses PV max et attaque) sur une case libre orthogonale adjacente
au héros. **2 sbires max**, durée **15 tours**, perdus au changement d'étage, non sauvegardés.
`canRaise()` est vérifié AVANT la dépense de mana (refus : 2 sbires / aucune dépouille /
aucune place). Comportement des sbires :
- `actMinion` (en tête de `endTurn`) : attaque le monstre adjacent le plus blessé, sinon
  avance (`minionStep`, pas diagonaux soumis à la règle des deux cases libres) vers le
  monstre vivant le plus proche ; ttl décrémenté après action (fin → `removeMinion`).
- `monsterAct` : un monstre **non adjacent au joueur** mais adjacent à un sbire le frappe
  (`atk × 0,8`) et peut l'abattre (`removeMinion('vaincu')`).
- `isWalkable` exclut les sbires (joueur et monstres ne marchent pas dessus).
- Les dégâts des sbires (`srcName` passé à `damageMonster`) ne profitent d'**aucune** affinité
  ni du vol de vie de l'arme ; les kills rapportent l'XP au héros actif.
- Rendu (§24) : emoji + halo violet pulsé, barre de vie violette, compteur de tours restants.

**Mage (10 voies)** : necro ☠️ Nécromancien (15/10/0) · soigneur 💛 Soigneur (20/15/0) ·
buffer 🌟 Maître des Auras (10/20/0) · lourd 🗿 Mage Lourd (40/5/2) · mfeu 🔥 (0/10/0) ·
mvent 🌪️ (0/10/0) · mterre 🪨 (15/0/0) · mlum ✨ (0/15/0) · mtenebres 🌑 (0/15/0) ·
mesprit 👁️ (0/15/0).
Compétences (id, type, mana, portée, dmg, effet) :
- necro : mn1 Drain d'Essence (noire,14,3,20,drain) · mn2 Nova d'Âmes (noire,20,3,15,aoe) · mn3 Verdict du Tombeau (noire,22,3,26,execute)
- soigneur : ms1 Source de Vie (lumiere,14,0,35 %,heal) · ms2 Purification (lumiere,12,0,0,cleanse) · ms3 Bouclier de Lumière (lumiere,12,0,0,shield)
- buffer : mb1 Hymne Guerrière (esprit,10,0,0,rage) · mb2 Bouclier Spirituel (esprit,12,0,0,shield) · mb3 Vague de Mana (esprit,6,0,30,mana)
- lourd : ml1 Météore (terre,26,3,34,aoe) · ml2 Écrasement (terre,16,3,24,stun) · ml3 Peau de Roche (terre,10,0,0,shield)
- mfeu : mf1 Fournaise (feu,22,3,20,aoe) · mf2 Trait Incandescent (feu,12,4,22,burn) · mf3 Immolation (feu,16,3,16,splash2)
- mvent : mv1 Cyclone (air,20,3,17,aoe) · mv2 Foudre (air,18,5,30,pierce) · mv3 Brise Létale (air,14,4,18,slow)
- mterre : mt1 Éruption (terre,20,3,18,aoe) · mt2 Empalage (terre,14,3,22,root) · mt3 Fracture (terre,16,3,20,stun)
- mlum : mli1 Colonne Sacrée (lumiere,16,5,24,holy) · mli2 Aube Guérisseuse (lumiere,14,0,25 %,heal) · mli3 Jugement Céleste (lumiere,20,5,26,execute)
- mtenebres : mte1 Étreinte Noire (noire,14,3,20,drain) · mte2 Éclipse (noire,22,3,19,aoe) · mte3 Verdict Sombre (noire,20,3,25,execute)
- mesprit : mes1 Communion (esprit,20,3,16,aoe) · mes2 Blessure Fantôme (esprit,16,4,26,pierce) · mes3 Murmures Glacés (esprit,12,4,16,slow)

**Tank (6 voies, éléments)** : tfeu 🔥 (30/0/2) · teau 💧 (35/0/0) · tvent 🌪️ (20/0/1) ·
tlum ✨ (25/8/0) · ttenebres 🌑 (30/0/2) · tesprit 👁️ (25/8/0).
- tfeu : tf1 Explosion Pyrique (feu,16,1,16,aoe) · tf2 Frappe Volcanique (feu,12,1,20,burn) · tf3 Armure en Fusion (feu,12,0,0,shield)
- teau : ta1 Poing de Marée (eau,12,1,18,slow) · ta2 Marée Reposante (eau,14,0,30 %,heal) · ta3 Carapace de Glace (eau,12,0,0,shield)
- tvent : tv1 Tornade (air,16,1,15,aoe) · tv2 Coup de Tempête (air,14,1,19,stun) · tv3 Ouragan Défensif (air,12,0,0,shield)
- tlum : tl1 Bastion Sacré (lumiere,12,0,0,shield) · tl2 Lumière Vengeresse (lumiere,14,1,18,holy) · tl3 Onde Purificatrice (lumiere,14,0,0,cleanse)
- ttenebres : tt1 Drain du Gardien (noire,14,1,17,drain) · tt2 Murmure Obscur (noire,16,1,14,aoe) · tt3 Caresse de l'Ombre (noire,18,1,22,execute)
- tesprit : ts1 Fracas Spectral (esprit,16,1,14,aoe) · ts2 Ancre Spirituelle (esprit,12,0,0,shield) · ts3 Vengeance des Âmes (esprit,16,1,18,drain)

**Épeiste (6 voies, éléments)** : efeu 🔥 (0/0/3) · eeau 💧 (15/0/0) · event 🌪️ (0/0/2) ·
elum ✨ (10/8/0) · etenebres 🌑 (0/0/3) · eesprit 👁️ (10/0/2).
- efeu : ef1 Lance de Braise (feu,12,3,19,burn) · ef2 Danse Infernale (feu,18,1,11,multi3) · ef3 Crochet Ardent (feu,14,1,22,burn)
- eeau : ee1 Piqûre de Marée (eau,12,1,18,slow) · ee2 Parade Liquide (eau,10,3,14,dodge) · ee3 Torrent d'Acier (eau,14,1,12,multi2)
- event : ev1 Tornade de Lames (air,18,1,11,multi3) · ev2 Foulée du Vent (air,10,3,14,dodge) · ev3 Coupe-Cyclone (air,16,3,15,splash2)
- elum : el1 Frappe Radieuse (lumiere,14,1,19,holy) · el2 Égide du Pèlerin (lumiere,12,0,0,shield) · el3 Aube Tranchante (lumiere,18,1,23,execute)
- etenebres : et1 Fauchage Noir (noire,18,1,23,execute) · et2 Marque du Vide (noire,14,1,19,burn) · et3 Danse Macabre (noire,18,1,11,multi3)
- eesprit : es1 Lame Spectrale (esprit,16,1,20,pierce) · es2 Écho du Duel (esprit,14,1,13,multi2) · es3 Souffle de l'Aïeul (esprit,16,1,17,drain,drainPct 0,25 — vole 25 % des dégâts)

**Archer (10 voies)** : avent 🌪️ (0/10/0) · afeu 🔥 (0/10/0) · aeau 💧 (10/10/0) ·
aterre 🪨 (15/0/0) · alum ✨ (0/15/0) · atenebres 🌑 (0/15/0) · aesprit 👁️ (0/15/0) ·
mousq 🎺 Mousquetaire (10/0/1) · sniper 🎯 (0/0/3) · cowboy 🤠 (10/0/2).
- avent : av1 Rafale de Flèches (air,18,3,11,multi3) · av2 Trait Fantôme (air,16,5,22,pierce) · av3 Bourrasque (air,18,3,14,aoe)
- afeu : af1 Flèche Enflammée (feu,12,4,19,burn) · af2 Pluie de Feu (feu,20,3,16,aoe) · af3 Boutefeu (feu,16,4,14,splash2)
- aeau : aa1 Flèche de Glace (eau,12,4,17,slow) · aa2 Torrent (eau,20,3,15,aoe) · aa3 Tir Noyeur (eau,16,5,20,pierce)
- aterre : at1 Flèche de Silex (terre,14,4,18,stun) · at2 Éboulement (terre,20,3,16,aoe) · at3 Flèche Racine (terre,12,4,14,root)
- alum : al1 Flèche Céleste (lumiere,14,4,18,holy) · al2 Aube Purificatrice (lumiere,12,0,20 %,cleanse — en fait : cleanse soigne 12 % fixe) · al3 Verdict Céleste (lumiere,20,4,24,execute)
- atenebres : an1 Flèche Vampirique (noire,14,4,18,drain) · an2 Pluie Noire (noire,20,3,15,aoe) · an3 Tir du Vide (noire,20,4,23,execute)
- aesprit : as1 Flèche Spectrale (esprit,16,5,21,pierce) · as2 Murmure du Chasseur (esprit,12,4,14,slow) · as3 Communion Sauvage (esprit,16,4,17,drain)
- mousq : am1 Tir de Mousquet (normal,14,5,24,pierce) · am2 Baïonnette (normal,12,1,13,multi2) · am3 Poudre Noire (feu,20,3,17,aoe)
- sniper : asn1 Tir Perforant (normal,22,7,32,pierce) · asn2 Visée Parfaite (normal,20,7,24,execute) · asn3 Camouflage (air,10,5,12,dodge)
- cowboy : ac1 Tir Rapide (normal,18,2,12,multi3) · ac2 Lasso (terre,12,2,12,root) · ac3 Coup de Revolver (noire,18,3,22,execute)

**🎯 Position de tir (Sniper)** : `castSkill` pose `anchor=2` sur **tous les membres vivants**
de l'équipe quand le héros actif est un Sniper et que la compétence appartient à la voie
(`EVOLUTIONS[cls]` id `sniper`) — le tireur se cale et l'équipe se met à couvert (les 💀 KO sont
épargnés). Le `endTurn` du tir fait passer le statut à 1 : **au tour suivant, `tryMove` refuse
tout déplacement — pour le Sniper comme pour un réserviste promu — sans consommer le tour**
(sorts, attaque de base et attente autorisés) ; le `endTurn` du tour calé le ramène à 0.
Re-tirer pendant le calage le ré-arme (tourelle). Il décrémente aussi en réserve (§19) et est
purgé par la résurrection.

## 9. Monstres

| type | nom | emoji | PV | att | XP | nature | mêlée | distance (rtype) | capacité |
|---|---|---|---|---|---|---|---|---|---|
| goblin | Goblin | 👺 | 20 | 4 | 12 | terre | oui | non | coup double 30 % |
| orc | Orc | 👹 | 38 | 5 | 18 | terre | oui | non | charge furieuse ×1,5 tous les 3 coups + **25 % étourdit le joueur 1t** |
| squelette | Squelette | 💀 | 32 | 6 | 20 | noire | oui | oui (normal) | réanimation 1× à 40 % PV (annule le vol de vie du coup fatal) |
| dragon | Dragon | 🐉 | 65 | 10 | 35 | feu | oui | oui (feu) | souffle : brûlure joueur 2t |
| liche | Liche | ☠️ | 48 | 11 | 40 | noire | non | oui (noire) | **attaque à distance 5** (les autres tirailleurs : 3 ; Dieu du Chaos : 5) ; **drain : se soigne d'1/3 des dégâts infligés** ; **30 % poison joueur 3t** ; invoque squelette (≤2 invocations, tous les 6 coups) |
| chevalier | Chevalier Squelette | 🦴 | 75 | 9 | 32 | noire | oui | non | bouclier 20 % PV max tous les 4 coups |
| demon | Démon | 😈 | 58 | 12 | 45 | noire | oui | oui (noire) | malédiction 3t (−25 % dégâts joueur) tous les 5 coups |
| granddemon | Grand Démon | 👿 | 115 | 16 | 75 | noire | oui | oui (noire) | aura infernale (att ×0,4 feu) + attaque en mêlée |
| roidemon | Roi Démon | 👑 | 140 | 20 | 110 | noire | oui | oui (noire) | soin 5 % PV max tous les 6 coups ; nova à distance ; **25 % engourdit TOUTE l'équipe 2t (actif + réservistes, KO épargnés)** |
| fragment | Fragment du Chaos | 🔮 | 130 | 12 | 220 | noire | oui | oui (noire) | régén 2 % tous les 6 coups ; éclat à distance ×1,1 |
| chaosgod | Dieu du Chaos | 🌌 | 380 | 13 | 9999 | esprit | oui | oui (noire) | voir §9.3 |
| gelee | Gelée des marais | 🫧 | 26 | 2 | 14 | eau | oui | non | **division** à la mort (`onMonsterDeath`) : 2 petites gelées sur cases libres adjacentes, PV = 40 % (`GELEE_SPLIT_HP`), `split:true` (pas de seconde division, XP ×0,4) ; poussées avant le contrôle « étage nettoyé » |
| diablotin | Diablotin incendiaire | 🔥 | 22 | 5 | 16 | feu | oui | non | **explosion** à la mort : si le héros actif est à ≤ 1 case, att ×1,5 feu + brûlure 2t |
| harpie | Harpie | 🦅 | 30 | 3 | 20 | air | oui | oui (air) | **harcèlement** : à 2 cases (ou 60 % au contact) recule (`stepAway`) puis tire ×0,7 si possible |
| golem | Golem de pierre | 🗿 | 95 | 6 | 34 | terre | oui | non | **peau de pierre** : dégâts `normal` ×0,5 ; n'agit qu'aux tours impairs ; tous les 3 coups massue ×1,3 + 35 % étourdit 1t |
| sirene | Sirène des abysses | 🧜 | 50 | 7 | 38 | eau | oui | oui (eau) | **chant** tous les 5 coups, héros à 3-6 cases en vue : l'attire de ≤ 2 cases (`pullPlayer`, ni mur ni case occupée, anti coupe de coin) ; **nage dans les lacs** (sans chanter ni tirer en nageant) |
| spectre | Spectre | 👻 | 50 | 8 | 40 | esprit | oui | oui (esprit) | **siphon d'âme** tous les 4 coups (portée +1, en vue) : −20 mana partagé ; esquive 25 % des dégâts `normal` (Lot 28 : PV +25 %) |
| seraphin | Séraphin déchu | 😇 | 85 | 7 | 60 | lumiere | oui | oui (lumière) | tous les 5 coups : soigne de 10 % PV max les monstres blessés à ≤ 4 cases (lui compris) |
| hydre | Hydre | 🐍 | 160 | 8 | 100 | eau | oui | non | régén 3 %/tour **sauf si `burn`** ; au contact : 2ᵉ morsure ×0,8 ; **nage dans les lacs** |

(Lot 27 : l'**attaque** de ces 8 monstres avait été réduite **de moitié** à leur introduction ;
Lot 29 : réajustements ciblés — diablotin, golem, sirène et spectre **remontent**
(7/8/9/10 dégâts en jeu au niveau 1), l'orc descend à 7.)

Champs propres aux monstres du lot 22 : `atype` (type des coups au corps à corps, lu par
`meleeType` ; sinon règle historique : dragon feu, nature noire hors chevalier → noire, sinon
normal) et `floors:[min,max]` (fenêtre d'apparition, ajoutée au pool par `floorPool`).
Lot 25 : sprites branchés sur `images/` (`MONSTER_SPRITES`, embarqués en data URI comme les
autres — tailles dans `MONSTER_SCALE`) ; l'emoji reste le repli si le fichier manque.

### 9.1 Scaling (`makeMonster(type,x,y,mL,isBoss,bossNum)`)

```
hpF  = 1 + 0.4*(mL-1)          atkF = 1 + 0.15*(mL-1)
hp   = round(base.hp × 1.3 × hpF × bossMult)   // ×1.3 : monstres plus résistants
       bossMult = 1 (normal) · chaosgod ×1,5 · Fragment ×2
       ⚠ exception : Fragments n°1-3 ×1,5 (premiers bosses adoucis, joueur solo/petite équipe)
atk  = round(base.atk × 1.3 × (chaosgod ? 1+0.06*(mL-1) : atkF))   // ×1.3 : monstres plus offensifs
range = (chaosgod || liche) ? 5 : 3      // ☠️ la Liche attaque de plus loin (5)
statuts : {burn:0, slow:0, root:0, stun:0, shield:0} ; flags : revived, cd, summons, active
nom du Fragment boss : 'Fragment du Dieu du Chaos n°X' (X = floor/10)
```

### 9.2 IA commune (`monsterAct`)

1. `cd++` ; **étourdi** → décrémente et passe ; **lenteur** → n'agit pas si `G.turn` impair.
2. Activation (**aggro**) si distance ≤ `AGGRO_R = 16` avec LOS (`m.active` persiste ensuite) ;
   sinon errance (10 % de chance d'un pas aléatoire).
3. Capacité spéciale du type (§9), sinon : approche (`stepToward` joueur, 8 directions triées
   par distance, `root` bloque) ; **règle anti coupe de coin : un pas diagonal exige que les
   deux cases orthogonales adjacentes soient libres — les monstres ne traversent jamais les
   murs** ; attaque mêlée si adjacent ; tir à distance si
   `ranged && d ≤ range && LOS` (`monsterRangedAttack` = `round(atk×0.9×mult)` de type `rtype` ;
   `monsterMeleeAttack` = `round(atk×mult)`, type feu pour dragon, noire pour nature noire
   sauf chevalier, sinon normal).
4. `tickMonsterStatuses` en fin de tour : brûlure 5 % PV max (peut tuer), décrémente
   slow/root, shield ≥ 0.

### 9.3 Dieu du Chaos (`chaosGodAct`)

Tous les 7 coups : invoque un Démon (≤2 invoqués au total, niveau moitié). Tous les 8 coups :
régén 2 %. À distance ≤ 5 avec LOS : attaque `round(atk×1,1)` d'un type aléatoire parmi
noire/feu/esprit/terre. Mêlée : attaque noire. Sinon approche.

## 10. Génération d'étage (`genFloor`)

Grille 50×50 remplie de murs (1). Quatre passes (connexité garantie : on ne fait qu'ouvrir) :
1. **Marche d'ivrogne 4-directions** depuis (25,25) : direction aléatoire parmi N/S/E/O,
   position bornée à [1,47], **creuse un bloc 2×2** (`carve2` — pinceau 2×2 : les blocs se
   chevauchent le long du trajet, connexité préservée) ; jusqu'à **1200 cases creusées** ou
   80 000 pas.
2. **Salles ouvertes** : 30 rectangles (largeur 4-8, hauteur 3-7, bords clampés à [1,48])
   creusés autour de cases praticables tirées au hasard → moins de murs, quasi plus de
   renfoncements clos.
3. **Érosion des murs** : tout mur intérieur adjacent à du sol sur ≥ 3 côtés disparaît ;
   adjacent sur 2 côtés → effritement à 45 % → parois minces, vastes cavernes (~57 % de sol).
4. **Garantie 2×2** : l'érosion peut laisser des lamelles d'1 tuile — toute case praticable
   doit faire partie d'un **carré 2×2 ouvert** (sprites héros 1×2, gros monstres) ; sinon le
   carré 2×2 qui la contient est ouvert de force (bornes [1,48] respectées).
5. **🌊 Lacs (Lot 27/30)** : **2 à 4 étangs COMPACTS** (valeur de tuile **2**) posés sur du sol
   déjà creusé, à ≥ 8 cases du départ, centrés sur une **poche bien ouverte** (le 3×3 autour
   de la graine est tout sol) : **disque à cœur plein** (rayon R−0,5, R ∈ 2-3) puis **berge
   arrondie** (anneau extérieur, 60 %) qui **ne pousse qu'adjacente à l'eau déjà posée** —
   chaque étang est donc **d'un seul tenant par construction** (13-60 tuiles), fini les
   flaques éparpillées de la croissance par frontière aléatoire. Puis :
   - **réparation de connexité** : BFS depuis le départ ; toute case de sol devenue
     **inatteignable** est **rebouchée en mur** (Lot 30 : en mur, pas en eau — l'eau reste
     exactement les étangs posés) → 100 % du sol final est connexe au départ, et le portail
     (choisi après, parmi les cases `dist ≥ 18`) est forcément sur la terre ferme ;
   - **2ᵉ passe de garantie 2×2** étendue aux bords [1,48] (un lac peut laisser une lamelle
     de sol entre deux berges) : l'invariant devient **carré 2×2 sans mur** — l'eau compte
     comme ouverte (un sprite héros 1×2 qui déborde sur un lac rend bien, déborde dans un
     mur non) ; on ne fait que rouvrir des murs, **l'eau n'est jamais recouverte** (l'ancienne
     version écrasait des tuiles de lac en sol et fendait les étangs en flaques).
   - **Règles des lacs** : infranchissables pour les héros (`tryMove`/avance différée : bloqué,
     message, aucun tour consommé), les sbires et les monstres terrestres (`monCanEnter`) ;
   **l'Hydre, la Sirène des abysses et le Dragon nagent** (`LAKE_SWIMMERS`) — mais **en nageant
   un monstre ne peut ni tirer ni chanter** (`canShoot` / chant de sirène gated par `inWater`) :
   il doit approcher au contact, sinon un nageur à distance posté au milieu d'un lac serait
   intouchable pour un héros de courte portée. Le **chant de la sirène n'attire jamais le héros
   dans l'eau** (`pullPlayer` passe par `isWalkable`, sol uniquement). La **LOS traverse l'eau**
   (seuls les murs bloquent) : on peut tirer par-dessus. Rendu : tuiles bleues animées
   (reflet sinusoïdal), assombries hors champ de vision.

BFS des distances depuis le départ **sur la carte finale** ; **sortie aléatoire** : tirée parmi
les cases praticables à **distance BFS ≥ 18** du départ (n'importe quelle direction — plus
forcément « en bas ») ; repli sur la case la plus lointaine si aucune ne convient. Retour
`{grid, start:(25,25), exit, dist}`. `camX/camY` (caméra du rendu) sont des variables globales
mises à jour dans `draw` (utilisées aussi par le clic gauche et la transparence de la barre).

## 11. Peuplement (`spawnFloor`)

- Joueur replacé en (25,25), monstres vidés, `explored` réinitialisé.
- **Bande d'un seul type** (tiré de `floorPool`) : budget 3-6 (f<10), 4-7 (f<18), 5-9 (f<30),
  8-12 (f<60), 10-16 (au-delà ; f ≥ 120 : 8-12 ; f ≥ 144 : 6-10) — montée progressive pour un
  début plus doux. **Densité PROPORTIONNELLE au monstre** : le budget est divisé par
  `MONSTER_WEIGHT` (goblin 1 · orc/squelette 1,3 · chevalier/liche/demon 1,8 · dragon 2,2 ·
  granddemon 3 · roidemon 3,5) → `count = max(1, round(budget/poids))` : les bandes de gobelins
  restent nombreuses, les rois démons n'arrivent qu'en petit comité. Placement sur cases
  praticables à **distance BFS ≥ 15 du joueur** (jamais de spawn à proximité ; ≤ 40 tentatives
  par monstre), `mL = clamp(round(0.55×niveauActif + 0.45×étage) + ri(-1,1), 1, 999)`.
  Le placement est factorisé dans `placeBand(gen, type, count, minDist)` (renvoie le nombre
  réellement placé).
- **👶 2e bande de PETITS ennemis** : aux étages **1-49** seulement, une bande supplémentaire de
  goblins/orcs (`choice(['goblin','orc'])`) de 1-2 monstres (f<10) ou 2-5 (au-delà) s'ajoute à la
  bande principale (source d'XP en début de partie), mêmes règles d'espacement et de distance
  ≥ 15. Lot 25 : supprimée à partir de l'étage 50 — goblins et orcs ne hantent pas les profondeurs.
- **📏 ESPACEMENT** (`spacingOk`) : **au plus 3 monstres par zone de 10 cases** (chebyshev).
  Le contrôle vérifie l'invariant complet : le candidat ne peut avoir ≥ 3 voisins, ni agrandir
  une zone déjà de 3 → les monstres apparaissent éparpillés. Le boss Fragment est placé
  AVANT les bandes : sur carte vide il trouve toujours une case légale (BFS ≥ 25), puis les
  bandes spawn autour de lui en respectant `spacingOk`.
  Si les tentatives s'épuisent, la bande est simplement plus petite.
- **Portail scellé tant qu'un monstre vit** (`exitLocked = monsters.length > 0` ; faux à l'étage 0).
- **Fragment** tous les 10 étages (10…140) : placé à distance BFS ≥ 25 **avant les bandes**,
  boss n° = étage/10. **Niveaux** : n°1-3 adoucis — `mL = 1 + bossNum` (n°1=niv 2, n°2=niv 3,
  n°3=niv 4) et PV ×1,5 (au lieu de ×2) ; n°4+ : `mL = niveau actif + 2`, PV ×2.
- **Étage 150** : Dieu du Chaos en (25,25), `mL = niveau actif + 5`.
- `floorPool(f)` = `basePool(f)` : f<6 goblin · f<18 orc · f<30 orc+goblin · f<50 +dragon,squelette ·
  f<60 dragon,squelette · f<90 +liche,chevalier · f<100 +demon · f<120 squelette,demon ·
  f<144 +granddemon · f<150 roidemon · 150 rien ;
  **plus** chaque monstre dont `floors` contient f (gelée 6-30, diablotin 12-60, harpie 18-60,
  golem 30-90, sirène 45-120, spectre 60-120, séraphin 90-143, hydre 120-149).
  Lot 25 — **bornes d'apparition** : goblins/orcs uniquement aux étages **1-49** (la 2ᵉ bande
  de petits ennemis n'a plus lieu au-delà), dragons/liches/chevaliers uniquement **sous
  l'étage 100** — les monstres anciens ne hantent plus les profondeurs.

**Anti-blocage** : étages 1-149, tous les 15 tours, si < 4 monstres et qu'un **boss vivant**
est présent → 1 monstre errant du pool apparaît à ≥ 15 cases du joueur (source d'XP).

**Anti-softlock du portail** : tuer le dernier monstre (hors étage 150) ouvre le portail :
message « 🔓 ÉTAGE NETTOYÉ ! » + boussole violette vers la sortie. Marcher sur un portail
scellé : message « Encore N monstres à vaincre ».

## 12. Équipe (max 4, `TEAM_MAX`)

- `startGame(cls)` : équipe = 1 membre ; `G.startCls` = classe de départ.
- **Recrue** (`offerCompanion`, à chaque Fragment vaincu) : si équipe < 4 et qu'il reste une
  classe **non possédée et ≠ classe de départ** → membre aléatoire parmi ces classes,
  **niveau = niveau actif − 3** (min 1), arme `genWeapon(étage, cls)`, compétences auto :
  `clamp(1 + floor((niveau−1)/3), 1, 7)` premières compétences de classe. Modale Recruter/Refuser.
  Toutes classes possédées ou équipe pleine → simple message.
- **⭐ XP partagée (Lot 27)** : `gainXp` donne l'XP **complète à chaque héros VIVANT de
  l'équipe** — même les réservistes qui n'ont pas porté le coup final. Le héros actif conserve
  la modale de récompense (compétence/amélioration, `pendingLevels`) et son versement de mana ;
  les réservistes appliquent automatiquement leurs gains (`maxhp/maxmp`, soin de montée) avec
  un message récapitulatif. Les héros **KO ne gagnent rien** tant qu'ils ne sont pas ressuscités.
- **💙 Mana partagé** : `G.mana`/`G.manaMax` forment un **réservoir unique pour l'équipe**.
  `manaMaxOf()` = somme des `maxmp` des membres (capacité) ; `syncMana()` la recalcule et
  plafonne le pool. Sources d'accroissement : niveaux (`maxmp += mpG` + versement de 50 %),
  évolutions (`bmp`), Larme de Sorcier (+25×lvl en équipant, −25 en retirant), recrues
  (apportent leur `mp` initial). Renvoi d'un membre → `syncMana()` (capacité recalculée, pool
  plafonné). Tous les coûts/régénérations/potions/descentes agissent sur le réservoir commun ;
  `p.mp`/`p.maxmp` ne servent plus qu'à contribuer à la capacité (et en sauvegarde).
- **Changement de héros actif** : onglet 👥 Équipe **ou clic sur les icônes d'équipe** du HUD
  (`teamLine`, reconstruite par `updateHUD` : `<span>` par membre, actif en doré sans onclick,
  les autres cliquables → `setActive(i)`, refusé hors état 'play' **et pour un héros KO** —
  icône grisée `grayscale`, titre « 💀 KO »). `setActive` transfère la position x/y/face au
  nouveau héros, **transmet les buffs positifs de l'ancien** (rage/def/
  dodge → durée max sur le nouveau, consommés sur l'ancien ; les malus restent sur leur
  porteur), puis `computeVisible()` + `updateHUD()`.
- **💀 Défaite collective** (`heroFell`, appelé par `hurtPlayer` et les tics de fin de tour à
  la place de `gameOver`) : quand le héros actif tombe (hp ≤ 0), il reste dans l'équipe à 0 PV
  (KO) et le **premier héros vivant prend automatiquement la tête** (position/face transférés,
  message). `gameOver` (écran « ☠ VOUS ÊTES TOMBÉ ») n'est déclenché que si **aucun** membre
  n'est vivant. Un héros KO en réserve (poison/brûlure) y reste aussi (plus de retrait).
  `dismissMember` du héros actif choisit le premier vivant (game over si aucun) ; `loadGame`
  fait de même si le héros actif sauvegardé est KO. L'onglet 👥 marque les KO « 💀 KO » sans
  bouton Activer.
- **Onglet 👥 Équipe** (touche **T** ; Lot 27 : le bouton HUD a été retiré, la fenêtre reste
  accessible via T et les icônes d'équipe sous le Labo) : liste des membres (classe/voie, niveau,
  PV/mana du **réservoir commun**, XP, arme, **artefacts (emoji + nom)**,
  nb de compétences) ; boutons « ▶ Activer »
  (échange immédiat), « ❌ Renvoyer » (interdit si équipe réduite à 1 ; si l'actif est renvoyé,
  le membre 0 prend la tête), « 🌟 Utiliser l'évolution en attente », « ✔ Fermer ».
- **makePlayer(cls, niveau=1)** : stats de classe + croissance des niveaux (hpG/mpG par
  niveau), PV/mana pleins, statuts à 0, `artifacts:[]`, arme null.

## 13. Montée de niveau

- `gainXp(n)` : `xpNext(lvl) = 45 + (lvl−1)×40`. Par niveau : `maxhp += hpG`,
  `hp = min(maxhp, hp + 50 % maxhp)`, `maxmp += mpG` (→ `syncMana()`, la capacité du réservoir
  commun grandit et y verse `round(maxmp×0,5)`), `pendingLevels++`.
- Modale de choix : **apprendre** une compétence non connue du pool (`skillPool`, 3 proposées
  dans l'ordre) / **améliorer** une compétence (+25 % dégâts par rang, `MAXUP = 5`, soit +125 %
  max) / si tout est max : **+15 PV max, +5 mana max** (aussi versés au réservoir commun).
- Les modales de niveau passent par la **file** (§26bis) : elles s'enchaînent après les
  autres modales en attente.

## 14. Armes

`genWeapon(f, cls)` :
```
idx  = clamp(floor(f/27), 0, 5)                      → nom dans WEAPON_NAMES[cls][idx] (6 paliers / 150 étages)
flat = min(round(3 + f×0.42), round(25×(1+f×0.5)×0.45))   (plafond anti one-shot)
pct  = min(round(25 + f×0.85), 160)
épique 18 % : préfixe '✦ ', flat ×1,25, pct ×1,2
spec = une des 5 WEAPON_SPECS (aléatoire uniforme)
→ {name, flat, pct, epic, floor, spec, cls, lvl:1}
```
Noms par classe : mage Bâton de Chêne→Canne du Chaos ; tank Marteau Rouillé→Poing du Jugement ;
épeiste Épée Usée→Mille-Lames ; archer Arc de Chasse→Arc du Chaos (6 paliers chacun).

**Rangs 1-8 et fusion** (`MAXFUSE = 8`) : les armes ont un **rang** de 1 à 8 (`lvl`, affiché
`wRankTag(w)` = `rang L/8 ★…☆` et dans `weaponStatLine`). Deux armes du sac de **même nom et même
rang** fusionnent en une arme de rang +1 (`fuseWeapons`). Chaque rang au-dessus de 1 multiplie flat
et pct par `wLvlMult(w) = 1 + 0,2×(lvl−1)` (×2,4 au rang 8). La fusion conserve la spécialité du
premier exemplaire (le préfixe épique fait partie du nom : les épiques ne fusionnent qu'entre eux).

**Spécialités d'arme** (une par arme, effets réels — **base au rang 1, évolutifs ×`wLvlMult(w)`
comme flat/pct, +20 % par rang au-dessus de 1, ×2,4 au rang 8** ; `specVal(w, base)` =
base×`wLvlMult`, `weaponSpecDesc(w)` affiche l'effet et son **pourcentage réel** sous chaque
arme — `weaponStatLine`, menu d'arme, labo, HUD `#weaponLine`, butin `offerWeapon`) :
| id | nom | effet exact |
|---|---|---|
| vampirique | 🩸 Vampirique | vole `specVal(w,10)` % des dégâts infligés (tout dégât du héros actif ; 10 % au rang 1) |
| brulante | 🔥 Brûlante | attaques **au corps à corps** appliquent burn `specVal(w,2)` tours à la cible (2t au rang 1) |
| lourde | ⚖️ Lourde | bonus d'attaque de base (flat) ×(1+`specVal(w,50)`/100) (×1,5 au rang 1 → ×2,2 au rang 8) |
| mystique | 🔮 Mystique | ×(1+`specVal(w,10)`/100) aux dégâts des compétences (×1,10 au rang 1 → ×1,24 au rang 8) |
| protectrice | 🛡️ Protectrice | ×(1−`specVal(w,10)`/100) aux dégâts subis (×0,9 au rang 1 → ×0,76 au rang 8) |

**Inventaire** : l'arme de fin d'étage (`offerWeapon`, à chaque descente) **rejoint le sac**
(`G.bag.weapons`) avec deux choix : « ⚔ Équiper maintenant » (`equipWeapon` : l'arme actuelle
retourne au sac) ou « 🎒 Ranger dans le sac ». Dans le labo, chaque arme (sac ou équipée) est une
**entrée cliquable** (bouton `.itembtn`) qui ouvre son **menu d'arme** (`showWeaponMenu`) :
rang étoilé 1-8, stats, **spécialité**, boutons « Équiper » (`chooseWeaponHero` : héros de la
classe de l'arme, classe incompatible refusée) / « Fusionner 2× » (si 2 exemplaires identiques
en sac) / « Ranger dans le sac » (`unequipWeapon` pour l'arme du héros actif) / « Retour ».
`weaponStatLine(w)` affiche `+att • +% sorts • RANG x/8 • spécialité` — le **rang est
toujours visible**, même au rang 1 (utilisée par le HUD
`weaponLine` et le labo). `weaponMult()`/`weaponFlat()` intègrent rangs, spécialités et artefacts.

## 15. Artefacts (2 emplacements par héros, `ARTIFACT_SLOTS`, niveaux 1-8)

Drops : **~6 % par monstre tué, garanti sur les Fragments** (`dropArtifact`, id aléatoire
uniforme parmi 8, poussé dans le sac comme `{id, lvl:1}`). Stockés dans `G.bag.artifacts`
(objets `{id, lvl}`) ; équipés sur `p.artifacts` (mêmes objets).

**Effet multiplié par le niveau** (`artifactEffect(a, lvl)`, `artifactLvl(p,id)` pour la lecture) :
| id | nom | effet exact par niveau |
|---|---|---|
| coeur | ❤️ Cœur de Titan | +40×lvl PV max (à l'équipement : +40×lvl PV et max ; retiré au déséquipement) |
| larme | 💙 Larme de Sorcier | +25×lvl mana max (idem) |
| griffe | 🐾 Griffe Affûtée | +8×lvl attaque de base |
| oeil | 👁️ Œil du Chaos | dégâts des compétences ×(1 + 0,20×lvl) |
| coupe | 🗡️ Coupe-Sang | vole 12 %×lvl des dégâts infligés |
| pierre | 🪨 Pierre d'Endurance | dégâts subis ×(1 − min(0,7 ; 0,15×lvl)) |
| plume | 🪶 Plume de Célérité | +lvl mana par tour |
| etoile | ⭐ Étoile du Matin | +lvl PV de régénération naturelle (tous les 3 tours) |

**Fusion** (`fuseArtifacts`, dans le sac uniquement) : deux exemplaires de **même id et même
niveau** (< `MAXFUSE=8`) → un exemplaire de niveau +1. Un objet équipé doit être retiré d'abord.
Au niveau 8 l'effet vaut ×8 sa valeur de base.

Les effets sont calculés en direct (`hasArtifact`/`artifactLvl`) — pas d'état dérivé. Dans le labo,
chaque artefact (sac ou équipé) est une **entrée cliquable** qui ouvre son **menu d'artéfact**
(`showArtifactMenu`) : niveau étoilé 1-8, effet détaillé, boutons « Équiper » (choix du héros,
2 emplacements max) / « Fusionner 2× » (si 2 exemplaires identiques en sac) / « Retirer »
(retour au sac).
**🔷 Porteurs visibles (Lot 27/28)** : le labo affiche une **section d'équipement par héros
de l'équipe** (« Équipement de X — arme + artéfacts (n/2) ») — à côté de chaque arme
(« équipée sur X ») et artefact (« équipé sur X ») de réserviste, une mention indique
**qui le porte** (lecture seule ; pour échanger, activer le héros via 👥/T ou passer par le
sac). La fenêtre 👥 Équipe liste de même, sur la ligne de chaque membre, **son arme et ses
artefacts** (emoji + nom).

**Cumul du vol de vie** (dans `damageMonster`) : épeiste 10 % + coupe 12 %×lvl + arme vampirique 10 %.
**Déclenchement** : le vol de vie ne s'applique **qu'à la mise à mort** du monstre (coup fatal uniquement,
calculé sur les dégâts du coup qui tue). Si un 💀 Squelette se relève (réanimation 1×), le vol de vie de ce
coup est **annulé**.
**Pénalité de proximité** : si un ennemi vivant est à ≤ 3 cases du héros (distance de Chebyshev),
le vol de vie total est **réduit de moitié** (×0,5).

## 16. Ingrédients, potions, labo 🧪

**Ingrédients** (drop ~35 % par kill, tirage pondéré `ING_WEIGHTS` — herbe 30, champi 22,
larmeG 18, cendre 15, os 10, essence 5 ; les Fragments en lâchent toujours 1) :
🌿 Herbe de Lumière · 🍄 Champignon des Ombres · ❄️ Larme de Glace · 🔥 Cendre Démoniaque ·
🦴 Os Millénaire · ✨ Essence d'Étoile.

**Recettes** (`RECIPES`) — effet appliqué au **héros actif** :
| id | potion | ingrédients | effet |
|---|---|---|---|
| soin | 🧪 Potion de Soin | 2× herbe | +35 % PV max |
| mana | 💙 Potion de Mana | 2× larmeG | +50 % du réservoir commun (capacité) |
| purifie | ✨ Élixir Purifiant | 1× herbe + 1× champi | retire poison/brûlure/malédiction + 10 % PV |
| force | 💢 Philtre de Furie | 1× cendre + 1× os | +30 % dégâts (3t, statut rage) |
| bouclier | 🛡️ Breuvage du Bastion | 1× os + 1× essence | −50 % dégâts subis (3t, statut def) |
| revive | 🕯️ Potion de Résurrection | 1× de CHAQUE ingrédient (herbe, champi, larmeG, cendre, os, essence) | réanime un héros KO : 50 % PV, malus purgés — **une utilisation tous les 5 étages** |

**Labo** (bouton HUD + touche **P**, `showLaboModal`) : une seule modale. Les armes et artéfacts
(sac OU équipés) y sont des **entrées cliquables** (boutons `.itembtn`, sous-titre = stats/effet) ;
un clic ouvre le **menu de l'objet** — `showWeaponMenu(w, equipped)` pour une arme (rang étoilé
1-8, stats, spécialité, Équiper / Fusionner 2× (si doublon en sac) / Ranger / Retour) et
`showArtifactMenu(a, equipped)` pour un artéfact (niveau étoilé, effet, Équiper / Fusionner 2× /
Retirer / Retour). En tête de modale, si des fusions sont possibles : bouton **« ⚗ TOUT
FUSIONNER (N) »** — `countFusions()` compte en cascade (armes + artéfacts du sac) et `fuseAll()`
exécute toutes les fusions successives jusqu'au rang/niveau max (log récapitulatif ; absent s'il
n'y a aucun doublon). Sinon, dans l'ordre : 1) arme du héros actif, 2) armes du sac, 3) artéfacts
équipés du héros actif avec niveaux, 4) artéfacts du sac avec niveaux, 5) inventaire d'ingrédients,
6) section potions :
**chaque recette est un bloc HTML (`raw`) immédiatement suivi de ses boutons** — ingrédients
requis + « vous en avez N » + effet, bouton « ⚗️ Fabriquer » (refus si insuffisant) et
« Boire (N en poche) ». **🧪 Quota : 3 potions max par étage** (hors Résurrection) — compteur
`G.potUsed` (remis à 0 par `spawnFloor`), `usePotion` refuse au-delà (« Quota de potions
atteint »), le labo affiche « Quota de l'étage : N restantes » et remplace « Boire » par
« ⛔ quota atteint (3/3) » (bouton inerte) quand il reste 0. **Potion de Résurrection** : `usePotion('revive')` est validée AVANT
consommation — refus si `G.floor < G.reviveReady` (délai de 5 étages depuis la dernière
utilisation, bouton du labo remplacé par « 🔒 réutilisable à l'étage N » pendant le rechargement)
ou si aucun héros n'est KO ; sinon `chooseReviveHero` ouvre une modale de choix (un bouton par
héros KO + croix) : le héros choisi revient en **réserve** avec 50 % de ses PV max et des
statuts purgés, `G.potions.revive--` et `G.reviveReady = G.floor + 5`. **Fermeture par la croix ✖** : bouton `{label:'✖', cls:'xclose'}` rendu
EN PREMIER dans la modale (via `insertBefore(modal.firstChild)`), `position:sticky ; top:-10px ;
margin-left:auto` — elle **reste visible en haut à droite quand la modale défile**. `showModal`
partitionne les boutons (`cls==='xclose'` → premier, les autres à la suite) et supporte les
blocs intercalés `{raw:'<div>…</div>'}` (div sans onclick) ; le wrapper de fin de script doit
transmettre `b.cls` et `b.raw`.

## 17. Statuts du joueur & effets négatifs ennemis

`p.statuses = {burn, curse, def, rage, dodge, poison, stun, slow, anchor, rng}` (tours restants) — **par
héros**. `p.bpow = {rage, def, rng}` (puissances). Au changement de héros actif (`setActive`), les
buffs **rage/def/dodge/rng** se transmettent (durée max, meilleure puissance) et quittent l'ancien ;
les malus restent sur leur porteur et **tiquent même en réserve** (§19).

| statut | effet | source / suppression |
|---|---|---|
| burn | 4 % PV max par tour | Dragons, explosion du Diablotin, arme… ; cleanse/purifie |
| poison | 3 % PV max par tour | Liche (30 %) ; purifie |
| curse | dégâts infligés ×0,75 | Démon (tous les 5 coups) ; cleanse/purifie |
| def | dégâts subis ×0,5 (**×0,4 et 6t via le Mur de Pierre du tank**) | sorts/potions Bouclier |
| rage | dégâts infligés ×1,3 (**×1,5 et 6t via le Cri de Guerre du tank**) — s'applique aux attaques de base ET aux sorts | Cri de Guerre, Philtre de Furie |
| rng | **portée d'attaque +`floor(bpow.rng)`** (Cri de Guerre du tank : **+0,5/niveau de compétence** aux AUTRES héros, 6t — 1 case réelle tous les 2 niveaux) | Cri de Guerre du tank |
| dodge | esquive le prochain coup (consommé) | Riposte/Esquive |
| stun | **le prochain tour est perdu** (toute action → endTurn) | Orc (25 % sur charge), Golem (35 % sur massue) |
| slow | n'agit qu'un tour sur deux (tours impairs) | Roi Démon nova (25 %, **équipe entière**) |

**Buffs NON CUMULABLES** (`applyBuff`) : relancer le même buff rafraîchit la durée (la plus
longue) et conserve la **meilleure** puissance — jamais additionnée (Cri ×1,5 puis potion ×1,3
restent ×1,5 ; bouclier : la plus faible part de dégâts subis gagne). Les potions de Furie et du
Bastion passent par le même mécanisme.

**Panneau des buffs** (`#buffs`, haut gauche, `updateBuffBar` appelée par `updateHUD`) : une
puce par buff actif du héros actif (icône, nom, durée en tours) ; **au survol** (`title`) :
le bonus exact et la durée restante. Caché sans buff. La protection du **Gardien du Bastion**
y apparaît aussi (durée = `G.guardTurns`).

**🛡 Gardien du Bastion** (sort t8 du tank, effet `guard`) : `G.guardian` (référence au tank) +
`G.guardTurns` (initialisé à 4, décrémenté dans `endTurn` → **3 tours pleins après le sien**).
Pendant ce délai, `hurtPlayer` **redirige vers le tank tous les dégâts destinés aux autres
héros** (le gardien peut être en réserve ; son propre bouclier `bpow.def` s'applique ;
esquive/dodge NON consommée chez la victime). Gardien KO → `hp=0`, protection annulée
immédiatement. Renvoi du gardien (`removeMember`) → protection annulée. Non sauvegardé
(comme les buffs), remis à zéro par `startGame`/`loadGame`.

Ordre de réduction dans `hurtPlayer` : **gardien (redirige tout, si actif)** → dodge (annule) →
def ×`bpow.def` → pierre ×(1−min(0,7 ; 0,15×lvl)) → protectrice ×0,9 → `max(1, round(dmg))`.
PV ≤ 0 → `gameOver()`.

## 18. Formules de combat du joueur

```
wLvlMult(w)  = 1 + 0,2×(lvl−1)                        (armes : ×2,4 au niveau 8)
weaponMult() = (1 + pct×wLvlMult/100) × (arme mystique ? 1+specVal(w,10)/100 : 1) × (artefact oeil ? 1+0,20×lvl)
weaponFlat() = round(flat×wLvlMult) × (arme lourde ? 1+specVal(w,50)/100 : 1)
playerAtk()  = round((atk + niveau + weaponFlat + 8×lvl(griffe)) × (rage?1,3) × (curse?0,75))
skillDmg(sk) = round((dmg + niveau×1,6) × (1 + 0,25×up) × weaponMult × (curse?0,75))
dégâts sur monstre = max(1, round(montant × typeMult(type, nature))) [pierce : mult=1]
```
Corps à corps = marcher sur un monstre (`playerMelee`). **Attaque de base au clic gauche**
(`handleCanvasClick` sur le canvas) : clic sur un monstre **visible** avec LOS, à portée
`atkRange(p)` = `baseRange(p)` (mage/archer 5, épeiste 3, tank 2, 🎯 Sniper 7, 🤠 Cowboy 3)
**🤝 portée portée à 5 pour TOUS si un mage ou un archer VIT dans l'équipe** (`G.team.some`,
hp > 0 ; les sorts ne sont pas concernés — seul `baseRange` reste leur plafond d'affichage)
→ `playerMelee` (dégâts = `playerAtk()`,
**0 mana**, tour consommé, regard tourné vers la cible) ; hors de portée/invisible → refus
sans consommer le tour. **Atténuation d'allonge** : un héros actif **ni mage ni archer**
inflige **−50 % de dégâts au-delà de 3 cases** (cheb > 3 dans `playerMelee`, floatText
« -50% PORTÉE »). L'arme 🔥 Brûlante n'enflamme la cible qu'**au contact** (cheb ≤ 1).
Lancer un sort ou se déplacer
déclenche `endTurn()`.

## 19. Fin de tour (`endTurn`) — séquence exacte

1. `turn++`
1bis. **⏩ Avance différée** (`G.pendingMove` → `execPendingMove`, avant les sbires) : le pas
   programmé s'exécute après l'action du tour — mur/monstre/bord → bloqué (message, file vidée) ;
   **🥾 surcoût de déplacement combiné** : si un sort a été lancé dans le MÊME tour
   (`G.lastCast={turn, cost}` posé par `castSkill`, tour correspondant), l'avance coûte
   **+50 % du mana du sort** (arrondi au-dessus) — **avance annulée** si le réservoir ne
   suffit pas (le sort, lui, a été payé) ; annulée si anchor ; portail ouvert → `descend()`
   et fin du tour (`'exit'`). `G.lastCast` est remis à zéro au changement d'étage.
2. **Sbires** (Nécromancien) : chaque sbire vivant joue (`actMinion`) ; puis ttl−1
   (≤0 → dissolution) et morts au combat → `removeMinion`.
3. Chaque monstre vivant joue (`monsterAct` : peut frapper un sbire adjacent si le joueur
   n'est pas à portée) — interrompu si le joueur meurt.
4. `tickMonsterStatuses` sur chaque monstre.
5. Statuts joueur : brûlure (4 %), poison (3 %) — chute → `heroFell` (§12) ; décrément curse/def/rage/slow.
   **Héros en réserve** : leurs malus tiquent aussi (mêmes formules, messages « en réserve »,
   décrément burn/poison/curse/def/rage/slow/stun) ; un héros qui y succombe **tombe KO**
   (hp 0, réanimable par la 🕯️ Potion de Résurrection) sans interrompre le tour.
6. Régén (`syncMana()` d'abord) : +1 mana du **réservoir commun** tous les 2 tours ;
   +1 PV tous les 3 tours (2 avec étoile) ; +1 mana/tour si le héros actif est archer ;
   +1 mana/tour si plume.
7. Recharges des compétences du héros actif (`cool--`).
8. Anti-blocage (§11).
9. `computeVisible` (rayon `visRadius(p)` — 9 par défaut, **12 pour le 🎯 Sniper** — disque + LOS ; `explored` persiste).
10. Boussole (tous les 3 tours) : flèche vers le monstre vivant le plus proche (rouge #ff8a80)
   ou vers la sortie si portail ouvert (violet #ce93d8) ; `{dx, dy, dist, life:1.4}`, fondu
   `life −= 0,006` par frame de rendu.
11. `updateHUD` ; relance des modales de niveau en attente.

## 20. Descente (`descend`)

Marcher sur le portail ouvert → modale d'arme (`offerWeapon`) → à sa fermeture (crochet
`G.afterModal`) : `floor++`, soin **+20 % PV max / +25 % du réservoir de mana commun**
(`syncMana()` puis plafond), **les sbires restent à l'étage quitté** (`spawnFloor` vide
`G.minions`), `spawnFloor`, message, **auto-sauvegarde**.

## 21. Modales & file d'attente

- `showModal(html, buttons)` : overlay + boutons `.btn` (label + `.sub`), fermeture →
  `state='play'` puis `cb()`.
- **Wrapper de fin de script** : après chaque `cb`, exécute `G.afterModal` (une fois),
  appelle `pumpModals()` puis `queueLevelUp()`.
- **File** (`G.modalQueue`) : `queueModal(html, buttons, tag)` pousse et affiche si possible ;
  `queueLevelUp()` pousse `{tag:'level'}` (unique, ignoré si une modale est ouverte —
  sera relancée par le wrapper). `pumpModals()` affiche la modale suivante si aucune
  n'est ouverte (et vide la file si `dead`/`win`).
- **Ordre au kill d'un Fragment** : recrue (si possible) → gainXp (niveaux en file) →
  évolution (si `fragments % 2 === 0`). La file garantit l'enchaînement
  niveau → recrue → évolution.
- Menu principal (`showClassSelect`) : cartes des 4 classes (clic = `startGame` **puis
  `showTutorial()`**) + zone
  sauvegarde : « 📂 Continuer » (si sauvegarde locale valide, aperçu du héros actif) et
  « 📁 Charger depuis un fichier… » (input file caché, FileReader).
- **Tutoriel de début de partie** (`showTutorial(page)`, `TUTO_PAGES` ×4) : déclenché par le
  choix de classe d'une NOUVELLE partie (pas au chargement d'une sauvegarde, pas par
  `startGame` seul). Pages : 1) objectif (150 étages, portail, Fragments) • 2) contrôles
  (ZQSD, clic, **Shift+direction = avance différée**, touches 1-8, T/P) • 3) progression (niveaux, armes/fusions, recrues,
  évolutions) • 4) survie (feedback couleurs, portée des monstres, potions, sauvegarde).
  Navigation ◀ Précédent / Suivant ▶ (pagination x/4), dernier bouton « ⚔ Commencer
  l'aventure ! », croix ✖ pour passer à tout moment.

## 22. Sauvegarde

- `SAVE_KEY='royaumes-du-chaos-sauvegarde'`, `SAVE_V=5`, localStorage + téléchargement.
- **Auto-sauvegarde** à chaque descente d'étage. Bouton 💾 : télécharge
  `royaumes-du-chaos-etage-X-niv-Y.json` + copie localStorage.
- Reprise au **début de l'étage** (étage régénéré, équipe restaurée à l'identique).

**Format v5 (schéma exact)** :
```json
{ "v":5, "floor":N, "savedAt":ms,
  "startCls":"mage", "fragments":N, "evoTokens":N, "activeIdx":N, "mana":N, "reviveReady":N,
  "team":[ { "cls":"mage", "level":N, "xp":N, "hp":N, "maxhp":N, "mp":N, "maxmp":N,
             "skills":[{"id":"m1","up":N}, …], "weapon":{name,flat,pct,epic,floor,spec,cls,lvl}|null,
             "evo":"mfeu"|null, "evoChanged":bool, "artifacts":[{"id":"griffe","lvl":N}, …] ≤2 } ],
  "bag":{ "artifacts":[{"id":"plume","lvl":N}, …],
          "weapons":[{name,flat,pct,epic,floor,spec,cls,lvl}, …],
          "ing":{"herbe":N, …} },
  "potions":{"soin":N, …} }
```
`mana` = niveau courant du **réservoir commun**. **Chargement** (`loadGame`) : v5 = équipe +
sac complet + réservoir. **v4** = idem v3/v4 mais sans champ `mana` → le réservoir est
initialisé à la **somme des `mp` individuels** des membres (chacun avait alors son propre
mana). **v3** = équipe, artefacts du sac au
format ids bruts et artéfacts de membres en ids → convertis en `{id, lvl:1}`, pas d'armes en sac ;
**v2** (équipe, sans sac) et **v1** (héros solo dans `player`) = migrations automatiques.
Armes sans `lvl` → 1, sans `cls` → classe du membre. Validation : membres avec classe connue,
ids de compétences recherchés dans le pool (base + évolution), rangs bornés [0,5], PV bornés
[0,max] (**0 = héros KO**, réanimable — le héros actif sauvegardé KO cède la tête au premier
vivant), étage borné [0,150], niveaux bornés [1,8], ids d'artefacts connus, ≤ 4 membres.
`reviveReady` (0 si absent : potion utilisable immédiatement).
**Cohérence PV/mana** (`sanitizeVitals`, appelée par `loadGame` AVANT le clamp de `syncMana`) :
des valeurs incohérentes (PV/mana négatifs, NaN, supérieurs aux maxima — fichier édité ou
corrompu) sont réparées aux **valeurs théoriques** = 70 % des maxima (un `maxhp` cassé est
recalculé : classe + niveaux + évolution + artefact Cœur). Un héros à 0 PV reste valide
(KO réanimable). Message « 🔧 Sauvegarde réparée : N valeur(s) » au journal si réparation.
Fichier invalide → modale « ⚠ Sauvegarde illisible » → retour menu.

## 23. Interface & raccourcis

| entrée | action |
|---|---|
| ZQSD / WASD / Flèches | déplacement / attaque au contact — insensible à la casse (Caps Lock/Shift : `e.key` est passé en minuscules avant consultation de `KEYMAP`, sinon un `e.key` majuscule laissait le héros immobile) |
| **clic gauche (canvas)** | attaque de base 0 mana sur le monstre cliqué (portée de la classe ; 🤝 5 cases pour tous si un mage/archer vit dans l'équipe, −50 % dégâts au-delà de 3 cases pour les non-mage/archer) |
| 1-8 | compétence (cible auto la plus proche visible à portée) |
| Shift + direction | **⏩ avance différée** (`queueMove`) : la direction est mise en file (`G.pendingMove`, badge `#pmBadge` en haut au milieu) et le déplacement s'exécute à la FIN du tour via `execPendingMove`, juste après l'action (attaque/sort/déplacement/attente) — frapper puis reculer d'une case dans le même tour. Shift+même direction = annulation ; la répétition automatique (`e.repeat`, touche maintenue) est ignorée pour ne pas osciller entre armement et annulation. Bloquée par mur/monstre/bord (message, tour consommé) ; annulée si Position de tir (anchor) ; **🥾 sort + déplacement dans le même tour = +50 % du mana du sort (arrondi au-dessus, `G.lastCast`) — avance annulée si le mana manque** ; si elle mène au portail ouvert, `descend()` prend le relais et le tour s'interrompt ; vidée au changement d'étage ; non sauvegardée |
| Espace | attendre un tour |
| T | onglet 👥 Équipe |
| souris | **icônes d'équipe** (HUD, sous 🧪) : changer de héros actif |
| P | labo 🧪 & potions |

HUD haut-droite : nom/emoji du héros actif, étage (X/150), **compteur de monstres restants**
(rouge, violet si boss, vert « ✓ aucun » si nettoyé), niveau + barre XP, barres PV/mana
(**mana du réservoir commun de l'équipe**, libellé « équipe »), arme avec spécialité,
boutons 💾/👥/🧪, **ligne d'équipe** (emojis cliquables, actif en doré #ffd54f).
Chaque slot de compétence : touche, nom, tag de type coloré, mana/recharge, dégâts + portée,
rang d'amélioration (★), **spécialité ⚙ (+ voie)**. **Journal bas-gauche repliable** :
bouton `#logToggle` (« 📜 Journal ▾/▴ », `toggleLog`, préférence `localStorage['journal-ouvert']`)
déploie `#logBody` (`logEl` pointe dessus ; 0 → 170 px, `overflow-y:auto` une fois ouvert ;
les messages s'accumulent même replié, 30 lignes max, auto-scroll).
Aide bas-droite : **repliable** — un bouton `#helpToggle` (« ❓ Aide ▾/▴ », `toggleHelp`,
préférence `localStorage['aide-ouverte']` restaurée au chargement) déploie le panneau
`#helpBody` (transition `max-height` 0 → 260 px). Portail : cercle pulsé violet (🌀) ou gris (🔒).

**Contour d'écran (feedback couleur)** : div `#vignette` (fixed, inset 0, `pointer-events:none`,
z-index 60, opacité 0 au repos). `screenFlash(kind)` lui applique la classe `v-<kind>` (reset +
reflow `offsetWidth` pour relancer l'animation CSS `vflash`, fondu 1 → 0 en 0,55 s ; 0,9 s pour
le jaune) : **dégradé** double `box-shadow inset` (liseré 4 px + halo large). Déclencheurs —
`v-red` 🔴 dégâts subis (`hurtPlayer`, tics de brûlure/poison sur le joueur) • `v-blue` 🔵 buff
gagné (sorts `shield`/`rage`/`dodge`, potions Philtre de Furie et Breuvage du Bastion) •
`v-green` 🟢 soin reçu (`healPlayer`, `healSilent`, seulement si h > 0) • `v-yellow` 🟡
résurrection (Potion de Résurrection).

## 24. Rendu (`draw`)

### 24.0 Sprites (dossier `images/`)

**Sources** : classes de base (`HERO_SPRITES` : mage/tank/épeiste/archer), évolutions avec
sprite dédié (`EVO_SPRITES` : nécromancien, soigneur, mousquetaire, sniper, cowboy), monstres
(`MONSTER_SPRITES`, 10 types). **Évolutions élémentaires** sans image dédiée
(`EVO_ELEMENT`) : la couleur de l'élément (`TYPE_INFO`) est appliquée en **teinte**
(α 0,45, `tintCanvas` via `source-atop` — seuls les pixels opaques) sur le sprite de la
classe de base. **Dieu du Chaos** : dessiné **procéduralement** (`makeChaosGodSprite`,
canvas 300×470 — aura radiale, robe nébuleuse constellée, yeux magenta incandescents,
couronne de cristaux, six bras d'ombre) ; aucun fichier requis.

**Traitement au chargement** (`loadSprite`, async, repli emoji tant que non prêt) :
1. **retrait du fond** (`removeBackground`) : couleur de fond = moyenne des 4 coins,
   remplissage (pile) depuis toute la bordure, tolérance 55 (somme des écarts RGB ≤ 165) ;
2. **recadrage** (`cropToContent`) sur la boîte englobante des pixels opaques (α > 8).
Mode `raw` (texture de mur uniquement) : image dessinée brute, sans détourage ni recadrage.

**Embarquement** (`SPRITE_DATA`, `js/sprites-data.js`, généré par `node tools/embed-sprites.js`) :
toutes les images du dossier `images/` sont encodées **en data URI** — le jeu fonctionne en
double-clic (`file://`) sans dossier : en `file://`, une image de dossier rend le canvas
« tainted » (cross-origin) et le retrait du fond échoue ; une data URI est same-origin.
`loadSprite` utilise `SPRITE_DATA[file]`, sinon le dossier `IMG_DIR` (`images/`) en repli. Ajouter ou
remplacer une image → relancer le script puis recharger la page (Ctrl+F5).

**Tailles** : monstres = hauteur en tuiles par type (`MONSTER_SCALE` : goblin 0,9 → roi
démon 2,2, Dieu du Chaos 3,2 ; largeur selon le ratio du sprite, ancré bas-centre, pieds à
+0,42 tuile). **Héros = 1,5 × 3 tuiles** (boîte ×1,5 — héros plus grand et plus gros),
ratio préservé (`min(1,5T/w, 3T/h)`), ancré bas-centre — la tête déborde de 2 tuiles vers
le haut ; les couloirs de la génération (carrés 2×2 garantis) laissent la place au sprite.
Barres de vie et icônes de statut repositionnées au-dessus du sprite effectif ; halo de boss
dimensionné à la taille du monstre. **Nom du monstre** en petit (monospace gras, ~0,34 tuile,
contour noir, **doré pour les bosses**) au-dessus de la barre de vie — les Fragments sont
abrégés en « Fragment n°X » pour rester lisibles. Headless (pas d'`Image`) : le loader ne charge rien,
l'emoji reste le repli — tous les tests passent sans fichiers.

Fond #0b0b12 ; caméra centrée sur le héros actif (clamp aux bords) ; **tuiles `T` adaptées à
l'écran** (`tileForScreen()` : `clamp(round(innerHeight/24), 40, 64)` — ~24 lignes visibles,
minimum 40 px, recalculée au redimensionnement via `resize()` ; tout le rendu est
proportionnel à T) ;
murs/sols deux tons (visible vs exploré-terni vs inconnu-noir) ; **texture de mur** (`WALL_SPRITE`,
`mur_sprite.webp` dessinée brute, **AGRANDIE ×`WALL_ZOOM` (2)** : l'image couvre un bloc de
2×2 tuiles, chaque tuile dessinant son quadrant selon `(x%2, y%2)` — texture continue entre
les murs, voile sombre si seulement exploré ; repli deux tons si non chargée). Les murs
n'ont PAS de faces directionnelles : seule la texture est visible ;
damier subtil ;
portail pulsé (`sin(now/300)`) ; monstres = emoji + barre de PV + anneaux de statut ;
**sbires du Nécromancien** = emoji + halo violet pulsé (`rgba(186,104,200,…)`), barre de vie
violet #ba68c8, compteur de tours restants `Nt` ;
joueur = emoji + anneaux def (bleu) / rage (orange) ; **boussole** : triangle orienté
(atan2) à 1,15 tuile du héros + distance en cases, alpha = life ; **animations d'attaque**
(`G.anims`, poussées par `addAnim`, rendues juste avant les textes flottants puis filtrées à
t ≥ 1 ; vitesse par type `ANIM_SPEED`, file plafonnée à 80) : **bolt** ⚡ projectile source →
cible (orbe lumineux + traînée dégradée, easing, couleur de l'élément via `TYPE_INFO`) —
sorts à portée ≥ 2, attaques à distance des monstres et attaque de base à distance (clic) ;
**slash** 🗡 triple arc orienté vers
la cible + éclair blanc (corps à corps joueur et monstres, orange si arme Brûlante) ;
**ring** 💫 double onde de choc qui s'étend (aoe : bolt vers chaque ennemi à portée, tous
touchés ; splash2 : les 4 plus proches seulement ; sorts self : bouclier/rage/soin/mana/levée).
Les animations ne partent **que vers les cibles réellement touchées** (cible unique = un seul
projectile sur `targets[0]`). textes flottants
(dégâts, soins, événements, fondu). `requestAnimationFrame` en boucle. En fin de `draw` :
`updateSkillbarAlpha()` / `updateHudAlpha()` (test partagé `entityUnderRect`) : la **barre de
sorts** (bas, centrée) et la **carte du joueur / HUD** (haut droite) deviennent
**semi-transparentes (opacité 0,4)** quand un
monstre visible, le portail exploré **ou le héros actif** est dessiné sous leur rectangle
(fixed ; transition CSS 0,2 s), sinon opacité 1 (et hors état 'play').

## 25. Équilibrage vérifié (simulations, bot par classe)

- **Le bot de simulation est un JOUEUR MOYEN-FORT** (`test.js`, `playBot`) : il kite
  (recul au contact des monstres de mêlée — un monstre qui se déplace n'attaque pas),
  choisit ses sorts par dégâts estimés (affinités élémentaires, zones × nombre de
  cibles), soigne dès 55 %, laisse les monstres venir à portée plutôt que de courir
  au milieu de la horde, décroche vers un goulot d'étranglement quand il est encerclé,
  et dispose d'un mode chasse anti-blocage (60 tours sans dégât infligé → 15 tours
  d'engagement forcé). Référence d'équilibrage : les 4 classes atteignent
  **l'étage 5-10** de façon reproductible — le mur des étages 6-30 (essaims de gelées
  à division, charges d'orcs avec étourdissement, cumul bande + fenêtres + 2ᵉ bande)
  est la difficulté dominante du jeu, pas une faiblesse du bot.
  `node test.js --debug` : suivi tour par tour, composition des étages, journal
  avant la mort et compteurs d'actions (cast/base/retreat/wait/engage).
- **Lot 27 (équilibrage joueur)** : attaques de zone **4 cibles + 50 % de dégâts**
  (et refusées sans cible à portée), **attaque des 8 monstres récents ÷ 2**,
  **XP partagée** (toute l'équipe vivante gagne l'XP complète — les réservistes
  montent en stats automatiquement), **lacs** (2-4 par étage, traversés uniquement
  par hydre/sirène/dragon — qui ne peuvent **pas tirer en nageant**), porteur
  d'artéfact visible dans le labo, bouton 👥 retiré du HUD (touche T conservée).
- **Lot 30 (compacité des lacs)** : les étangs sont des **disques compacts**
  (cœur plein + berge qui ne pousse qu'adjacente à l'eau, 13-60 tuiles d'un
  seul tenant) au lieu de flaques de croissance aléatoire ; les poches de
  couloirs coupées sont **rebouchées en mur** (plus jamais converties en eau)
  et la garantie 2×2 devient **« sans mur »** (l'eau compte comme ouverte) —
  l'eau finale est exactement les 2-4 étangs posés, zéro flaque parasite.
  Après ces changements, le bot moyen-fort tient toujours l'étage 5-10 en
  solo (les zones ×1,5 compensent l'adoucissement des monstres) — en équipe, il
  descend plus profond grâce aux niveaux partagés des réservistes.

- **Dieu du Chaos (étage 150) : 10/10 pour les 4 classes** (PV restants 88-100 %,
  34-57 tours). Fragment niv 100 : mage ~4-7/10, tank/épeiste 10/10.
  (Équilibrage à re-vérifier après les changements : 150 étages, monstres ×1,3 PV/atk.)
- Philosophie : montée de niveau **lente** (XP ×0,09/niveau de monstre, boss ×3,
  `xpNext=45+40×(lvl−1)`) ; donjons denses ; boss Fragment = niveau actif + 2, ×2 PV ;
  Dieu = niveau actif + 5, ×1,5 PV, atk ×0,06/niveau ; monstres volent/régénèrent peu
  (drain liche ÷3, soins boss 2-5 %) ; le joueur compense avec équipe, artéfacts, potions.
- Densité : 3-6 (étages < 10), 4-7 (10-17), 5-9 (18-29), 8-12 (30-59), 10-16 (60-119),
  8-12 (120-143), 6-10 (144-149) — début de partie adouci.
- **Aggro** : les monstres repèrent le joueur à **16 cases** avec ligne de vue (double du
  rayon d'origine) et le pourchassent sans relâche. Les monstres ne peuvent **jamais
  traverser les murs** (les pas diagonaux exigent les deux cases orthogonales libres).

## 26. Guide de reconstruction pas à pas

1. Squelette HTML/CSS (§2) : canvas + HUD + skillbar + log + help + overlay/modal + input file.
2. Utilitaires + types + tables (§4, §5).
3. `CLASSES`, `SKILLS`, `EVOLUTIONS`, `MONSTERS`, `floorPool`, armes, artefacts,
   ingrédients, recettes (§6-§9, §14-§16) — recopier les données telles quelles.
4. `G` + `genFloor` + `makeMonster` + `spawnFloor` + `computeVisible` + `makePlayer`
   (§3, §10-§12) — jeu solo jouable : déplacement, bump-attaque, `endTurn`, portail.
5. Combat complet : `damageMonster`, `killMonster`, `castSkill` (switch des effets, §7),
   `hurtPlayer`, IA monstres (§9), statuts joueur (§17), formules (§18).
6. HUD/skillbar/journal/boussole/rendu (§19, §23, §24) + `KEYMAP`.
7. Modales + file (§21) + montée de niveau (§13) + arme de fin d'étage (§14).
8. Équipe : recrues, onglet, évolution (§8, §12).
9. Butin : drops, artefacts, labo, potions (§15, §16).
10. Sauvegarde v3 + migrations + menu « Continuer/Charger » (§22).
11. `gameOver`/`winGame` + wrapper showModal + câblages + démarrage.
12. **Tester** (§27) après chaque étape : `node --check` + suites.

## 27. Tests (harnais headless)

Le `<script>` est extrait vers `/tmp/opencode/check.js` :
`sed -n '/<script>/,/<\/script>/p' index.html | sed '1d;$d' > /tmp/opencode/check.js`
puis `node --check` + exécution des suites. Le harnais DOM-stub commun : fabrique des
éléments factices (`getElementById` mémoïsé, `innerHTML` → `_html`, `children`,
`onclick`, **`insertBefore(el, ref)`** (insertion à l'index de `ref`, sinon push — la
croix ✖ est désormais le PREMIER enfant de la modale), getContext via Proxy no-op), stub
`localStorage`, `requestAnimationFrame=()=>0`,
`location.reload`, `Blob/URL/FileReader` factices, et charge le code avec
`vm.runInThisContext(code.replace("'use strict';", ''))`. Les modales sont pilotées en
simulant `el.onclick()` des boutons.

| fichier | vérifie |
|---|---|
| `/tmp/opencode/paths.js` | chemins critiques : clavier, bump, murs, portail, respawn, victoire |
| `/tmp/opencode/save.js` | sauvegarde/chargement, corrompus, auto-sauvegarde |
| `/tmp/opencode/monsters2.js` | densité, verrouillage, boussole, nettoyage obligatoire, anti-blocage |
| `/tmp/opencode/walls.js` | murs : pas de coupe de coin diagonale, invariant « jamais sur un mur », aggro à 16 cases (et pas à travers un mur) |
| `/tmp/opencode/team.js` | archer, recrues, XP individuels, évolutions, onglet équipe, chaînes de modales |
| `/tmp/opencode/pool.js` | **lot 8** : réservoir de mana partagé (somme, sorts, recrues, niveaux, larme, potion, descente, renvoi), icônes d'équipe cliquables, Levée des Morts (2 sbires max, ttl 15, monstres vs sbires, perte à la descente), affinités élémentaires (cycle + maîtrise) |
| `/tmp/opencode/lot9.js` | **lot 9** : niveau d'arme toujours visible (`NIV x/8`), cartes ouvertes (≥ 55 % de sol, tout reachable), portail aléatoire (≥ 18 cases, moitiés mixtes), attaque de base au clic gauche (portées par classe, 0 mana, brûlante au contact seulement), transparence de la barre de sorts |
| `/tmp/opencode/buffs.js` | **lot 10** : transmission des buffs au changement de héros (rage/def/dodge, durée max, consommés), malus non transmis, tic des malus en réserve (poison/brûlure, chute → KO) |
| `/tmp/opencode/revive.js` | **lot 11** : défaite uniquement si toute l'équipe tombe (heroFell, KO dans l'équipe, icônes/onglet grisés), Potion de Résurrection (1 de chaque ingrédient, 50 % PV, délai 5 étages, verrou dans le labo), save/load avec héros KO + délai |
| `/tmp/opencode/helpui.js` | **lots 12-13** : panneaux repliables — aide (❓, 0→260 px) et journal (📜, 0→170 px, messages accumulés replié), préférences localStorage restaurées, affichage en partie |
| `/tmp/opencode/ranges.js` | **lot 14** : portées Sniper (compétences 7/7/5, base 7, vision 12) et Cowboy (2/2/3, base 3), autres classes intactes, tir réel à 7 cases, rechargement d'une sauvegarde avec compétences déjà débloquées (définitions relues) |
| `/tmp/opencode/evochange.js` | **lot 15** : changement d'évolution unique (bonus échangés, compétences remplacées à rangs ★ conservés, verrou définitif, bouton onglet Équipe, persistance evoChanged, héros non évolué exclu, flux evoTokens intact) |
| `/tmp/opencode/sniperlock.js` | **lots 16 et 18** : position de tir du Sniper (anchor posée par les 3 tirs sur TOUTE l'équipe — tireur + réservistes vivants, KO épargnés — survit au endTurn du tir, bloque le déplacement du tireur comme d'un réserviste promu sans consommer le tour, sorts/attente autorisés, chaîne des tirs, cowboy après changement de voie exempt, décrément en réserve) |
| `/tmp/opencode/teamfreeze.js` | **lot 17** : nova du Roi Démon engourdit toute l'équipe (actif + réservistes à slow 2, KO épargnés, gel opérationnel pour un réserviste qui prend la tête, disparition après 2 tours) |
| `/tmp/opencode/loot.js` | mana, portées, spécialités, XP, armes, artefacts, potions, statuts négatifs, recettes/boutons adjacents du labo, save v5 + migrations v3/v2 |
| `/tmp/opencode/fuse.js` | fusions d'artefacts et d'armes (règles, max 8, effets ×niveau), inventaire d'armes (échanges, classes), croix ✖ du labo (premier bouton), save |
| `/tmp/opencode/balance.js` | simulations de combat par classe (Fragment/Dieu) |
| `/tmp/opencode/harness.js` | partie complète simulée (bot naïf) |

**Convention** : régénérer `check.js` après CHAQUE modification d'`index.html` avant de
relancer les suites (sinon on teste du code périmé).

## 28. Historique des versions de sauvegarde

- **v1** : héros solo (`player`), reprise début d'étage.
- **v2** : équipe (`team`, `startCls`, `fragments`, `evoTokens`, `activeIdx`).
- **v3** : + `bag` (artefacts en ids bruts/ingrédients), `potions`, `artifacts` par membre.
- **v4** : artefacts et armes **avec niveaux** (`{id,lvl}` / champ `lvl` sur les armes),
  + `bag.weapons` (inventaire d'armes). Les versions antérieures sont converties automatiquement
  au chargement (artefacts → niveau 1, arme sans niveau → 1, sans classe → classe du porteur).
- **v5** (actuelle) : + champ **`mana`** (niveau courant du réservoir commun de l'équipe).
  Les sauvegardes v4 et moins n'en ont pas → le réservoir est reconstruit comme la somme des
  `mp` individuels des membres.

---

*Document généré le 16/12/2026 — reflète exactement `index.html` en l'état (jeu complet :
4 classes, 32 évolutions, équipe de 4 au mana partagé, défaite collective + résurrection,
sbires du Nécromancien, affinités élémentaires, attaque de base au clic gauche, artéfacts,
potions, sauvegarde v5).*
