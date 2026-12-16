# Royaumes du Chaos ⚔

Un roguelike médiéval 2D jouable dans le navigateur, dans un seul fichier : `index.html`.
Ouvrez-le simplement avec votre navigateur (double-clic) — aucune installation nécessaire.

## But du jeu
Descendre les **250 étages** du donjon et vaincre le **Dieu du Chaos** au sommet.

## Commandes
| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer (marcher sur un monstre = attaque au corps à corps) |
| **clic gauche sur un monstre** | **Attaque de base gratuite (0 mana)** — portée du héros : mage/archer 5 cases, épeiste 3, tank 2 • 🎯 Sniper **7** • 🤠 Cowboy **3** |
| 1 à 7 | Lancer une compétence (cible automatiquement l'ennemi visible le plus proche à portée) |
| Espace | Attendre un tour |
| T | Onglet 👥 Équipe (héros actif, recrues, renvoi, évolutions) |
| souris | **Icônes d'équipe** (sous les boutons du Labo) : changer de héros actif |
| P | 🧪 Labo & Sac : armes, artéfacts, fusions + potions (fermeture par la croix ✖) |

💡 En jeu, l'**aide en bas à droite** et le **journal en bas à gauche** sont **repliables** :
cliquez sur **❓ Aide** / **📜 Journal** pour les déplier (l'état de chacun est mémorisé
d'une partie à l'autre ; le journal continue d'enregistrer les messages même replié).

## 💾 Sauvegarde / 📂 Continuer
- **Bouton 💾 Sauvegarder** (dans le panneau en haut à droite) : télécharge un fichier
  `royaumes-du-chaos-etage-X-niv-Y.json` sur votre ordinateur **et** garde une copie dans le navigateur.
- **Sauvegarde automatique** à chaque descente d'étage (copie navigateur) — la reprise se fait
  au **début de l'étage** sauvegardé (l'étage est regénéré aléatoirement ; toute l'équipe est restaurée
  à l'identique : classes, évolutions, niveaux, XP, PV, mana, compétences, armes, artéfacts, sac et potions).
- Au **menu principal** : « 📂 Continuer la partie » reprend la sauvegarde du navigateur,
  « 📁 Charger une partie depuis un fichier… » vous laisse sélectionner un fichier `.json` téléchargé précédemment.
- La sauvegarde survit à une défaite : elle sert de point de contrôle au début de l'étage courant.
- Fichiers de sauvegarde partageables : envoyez le `.json` à un ami, il pourra charger votre partie.
- Les anciennes sauvegardes (héros solo, avec ou sans équipe) sont **automatiquement converties**.

## Les quatre classes (équilibrées, styles différents)
- 🧙 **Mage** — fragile, mais sorts puissants à distance et énormes réserves de mana (60) ; longue portée 5.
- 🛡️ **Tank** — muraille : murs de pierre, soins, dégâts modérés ; **très peu de mana (25)**, portée max 2.
- ⚔️ **Épeiste** — dégâts rapides au corps à corps, esquive, *passif : vole 15 % des dégâts infligés* ; mana restreint (40), portée max 3.
- 🏹 **Archer** — flèches jusqu'à 5 cases, esquive ; *passif : +1 mana par tour*. Mana 50.
  - 🎯 **Sniper** (évolution) — tireur d'élite : **toutes ses attaques à 7 cases** (Camouflage : 5)
    et **vision accrue** (12 cases au lieu de 9). **Position de tir** : chaque compétence de la
    voie Sniper cale **toute l'équipe** — le tireur se cale et ses coéquipiers se mettent à
    couvert : **personne ne peut se déplacer au tour suivant** (sorts, attaques et attente
    restent possibles ; enchaîner les tirs maintient tout le monde en position, KO épargnés).
  - 🤠 **Cowboy** (évolution) — combat rapproché : **toutes ses attaques à 2 cases** (Coup de
    Revolver : 3), attaque de base réduite à 3 cases.

### ⚙ Spécialités des attaques
Chaque compétence affiche sa **spécialité** sous sa ligne d'amélioration :
⚔ dégâts ciblés • ⚔ attaque de zone • 💥 dégâts lourds (x2 si cible affaiblie) • 🕸 effet de statut
(gel, immobilisation, étourdissement, brûlure) • 💫 buff/soin du héros • 🩸 vol de vie •
🎯 perforante (ignore les résistances) • 🏹 **longue portée** (plafond par héros : mage 5, archer 5,
épeiste 3, tank 2, 🎯 Sniper 7, 🤠 Cowboy 3). Les compétences acquises via une **évolution de classe** sont liées à leur voie
(« — voie Mage de Feu », etc.).

## 👥 Équipe (max 4 héros)
- **Vaincre un Fragment du Chaos** : un survivant (classe aléatoire, **jamais celle de votre
  personnage de départ**) propose de vous rejoindre — 3 niveaux de retard, avec arme et compétences.
  Plus de recrue possible si l'équipe est complète ou si toutes les classes sont déjà présentes.
- **Changement de héros instantané** : cliquez sur les **icônes d'équipe** affichées sous les
  boutons du Labo (ou onglet 👥 Équipe, touche **T**). Le héros actif se déplace, combat et gagne
  les XP ; chacun garde son niveau, ses XP, ses compétences, son arme et ses artéfacts.
  **Les buffs suivent le flambeau** : Rage, Bouclier et Esquive de l'ancien meneur se transmettent
  au nouveau (durée la plus longue gardée). Les malus (poison, brûlure…) restent sur leur
  victime — et **s'appliquent même en réserve** à chaque tour. Vous pouvez aussi **renvoyer** un héros.
- **💀 Défaite collective** : quand le héros actif tombe, le premier héros encore debout **prend
  automatiquement la tête** — la partie ne s'achève que si **toute l'équipe** est morte. Les
  héros tombés restent dans l'équipe (icône grisée 💀, impossibles à activer) en attendant
  d'être réanimés par la **🕯️ Potion de Résurrection**.
- **💙 Mana partagé** : un **seul réservoir pour toute l'équipe**. Sa capacité est la somme des
  réserves de mana max des membres — elle grandit quand ils montent en niveau, évoluent ou s'équipent
  d'une 💙 Larme de Sorcier, et une recrue y apporte son mana. Tous les héros lancent leurs sorts
  depuis ce pool commun ; régén, potions et descentes le remplissent.
- **Évolutions** : tous les **2 Fragments** vaincus, un héros de votre choix (actif ou réserve,
  une seule évolution par héros, définitive) transcend sa classe : **10 voies pour le Mage**
  (Nécromancien, Soigneur, Maître des Auras, Mage Lourd, + les éléments Feu/Vent/Terre/Lumière/
  Ténèbres/Esprits), **6 pour le Tank**, **6 pour l'Épeiste** (éléments), **10 pour l'Archer**
  (éléments + **Mousquetaire, Sniper, Cowboy**). L'évolution ajoute un bonus de stats et
  **2-4 compétences exclusives** au pool apprenable du héros.
- **🔄 Changement de voie (unique)** : un héros déjà évolué peut **changer une seule fois**
  d'évolution via l'onglet 👥 Équipe. Les bonus de stats de l'ancienne voie sont **échangés**
  (pas cumulés) contre ceux de la nouvelle, et ses compétences d'évolution apprises sont
  **remplacées** par celles de la nouvelle voie **à rangs d'amélioration (★) identiques**.
  Après ce changement, la voie est définitive.
- **☠️ Nécromancien** : sa compétence exclusive **Levée des Morts** ressuscite le **dernier ennemi
  vaincu**, qui combat pour vous (60 % de sa puissance, **2 sbires max**, durée **15 tours** —
  les ennemis peuvent les abattre, et ils restent à l'étage où ils ont été levés).
- **✨ Affinités élémentaires** : les héros évolués vers un élément ont **+25 % de dégâts** —
  **Lumière et Esprit** contre les Ténèbres (liches, squelettes, démons…), **Vent** contre la
  Terre (gobelins, orcs), **Eau** contre le Feu (dragons). **Feu, Terre et Ténèbres** maîtrisent
  leur élément : +25 % quand ils attaquent avec celui-ci.

## 🎁 Butin : artéfacts, ingrédients, armes à spécialités
- Les monstres tués lâchent des **ingrédients de potion** (~35 %) et parfois un **artefact** (~6 %,
  garanti sur les Fragments).
- **Artefacts** (2 emplacements par héros, effet **multiplié par leur niveau**) : ❤️ Cœur de Titan
  (+40 PV max/niv), 💙 Larme de Sorcier (+25 mana max/niv), 🐾 Griffe Affûtée (+8 att/niv),
  👁️ Œil du Chaos (+20 % dégâts des sorts/niv), 🗡️ Coupe-Sang (vole 12 % des dégâts/niv),
  🪨 Pierre d'Endurance (−15 % dégâts subis/niv, cap −70 %), 🪶 Plume de Célérité
  (+1 mana/tour/niv), ⭐ Étoile du Matin (+1 PV de régén/niv).
- **Armes** : chaque arme de fin d'étage a une **spécialité** — 🩸 Vampirique (vole 10 % des
  dégâts), 🔥 Brûlante (enflamme au contact), ⚖️ Lourde (+50 % bonus d'attaque),
  🔮 Mystique (+10 % dégâts des sorts), 🛡️ Protectrice (−10 % dégâts subis).

## ⚗ Fusions (dans le 🧪 Labo)
- **Deux artefacts identiques de même niveau** (dans le sac) fusionnent en un exemplaire
  **un niveau au-dessus** : l'effet est multiplié par le niveau, jusqu'au **niveau 8 = effet ×8**.
- **Deux armes identiques de même niveau** (même nom, dans le sac) fusionnent pareil : chaque
  niveau ajoute **+20 % aux bonus d'attaque et de % sorts** (×2,4 au niveau 8).
- Pour fusionner un objet équipé, **retirez-le d'abord** (il retourne dans le sac).
- Exemple : 2 Cœurs de Titan niveau 1 → 1 Cœur niveau 2 (+80 PV max). Il faut 7 fusions
  (128 exemplaires de base !) pour atteindre le niveau maximum — le butin des Fragments aide.

## 🗡 Armes : sac et échanges
- L'arme de fin d'étage **rejoint votre sac** : équipez-la immédiatement, ou gardez-la pour plus
  tard — votre arme remplacée **retourne au sac**, rien ne se perd.
- Chaque arme affiche toujours son **niveau (`NIV x/8`)** — dans le HUD comme dans le labo
  (inventaire du sac et arme équipée).
- Dans le 🧪 Labo : équipez/retirez les armes de n'importe quel héros de la classe correspondante,
  et fusionnez vos doublons. On quitte le labo par la **croix ✖ en haut à droite** — elle reste
  visible même quand la fenêtre est défilée.

## 🧪 Potions (bouton Labo, touche P)
Dans le labo, chaque **recette est affichée avec ses boutons juste à côté** : ingrédients
requis et **quantités que vous possédez**, bouton **⚗️ Fabriquer** et **Boire** (nombre en
poche) — on voit tout d'un coup d'œil :
- 🧪 **Potion de Soin** (2 🌿) : +35 % PV — 💙 **Potion de Mana** (2 ❄️) : +50 % du réservoir de mana
- ✨ **Élixir Purifiant** (🌿+🍄) : retire poison/brûlure/malédiction, +10 % PV
- 💢 **Philtre de Furie** (🔥+🦴) : +30 % dégâts (3 tours) — 🛡️ **Breuvage du Bastion** (🦴+✨) : −50 % dégâts subis (3 tours)
- 🕯️ **Potion de Résurrection** (1 de **chaque** ingrédient 🌿🍄❄️🔥🦴✨) : réanime un héros tombé —
  il se relève en réserve avec **50 % de ses PV**, malus purgés. **Une utilisation tous les
  5 étages** (compteur visible dans le labo pendant le rechargement).

## ⚠ Effets négatifs ennemis
Certains monstres infligent des malus au héros actif : la **charge furieuse des Orcs** peut
**étourdir** (tour perdu), le **sort des Liches** peut **empoisonner** (3 tours), la **nova du
Roi Démon** peut **engourdir toute l'équipe** (chacun n'agit qu'un tour sur deux, réserves comprises) ; les Dragons brûlent et les
Démons maudissent. Le labo (P), l'Élixir Purifiant et les sorts de purification lèvent ces effets.

## Progression
- Chaque monstre tué donne de l'**XP** (montée en niveau volontairement lente : la difficulté
  vient du donjon, pas du grinding).
- À chaque niveau : **+PV max et +mana max automatiques**, plus un choix : **apprendre une nouvelle compétence** de votre classe (ou de votre évolution) ou **améliorer une compétence existante (+25 % dégâts, max 5 rangs)**.
- À la fin de chaque étage (portail violet 🌀), vous obtenez une **arme adaptée à votre classe**
  avec sa spécialité — dosée pour ne jamais one-shot un monstre. Elle va au **sac** : équipez-la
  ou **fusionnez** vos doublons dans le 🧪 Labo.
- Les sorts demandent du mana : impossible de les lancer sans le mana requis — le mana est
  **partagé par toute l'équipe** (un seul réservoir).

## Les 8 types de dégâts
Normal, Feu, Eau, Terre, Air, Magie noire, Lumière, Magie des esprits.
Cycles élémentaires : Eau > Feu > Air > Terre > Eau ; Lumière ⚔ Magie noire ; Esprits forts contre la Magie noire.

## Bestiaire (un seul type par étage, niveau proportionnel au vôtre)
Bande de **10 à 16 monstres** par étage (8-12 au-delà de l'étage 200, 6-10 pour le gauntlet final
des rois démons). **Vous devez tous les vaincre** pour ouvrir le portail violet — le compteur
« Monstres restants » du HUD (en haut à droite) vous indique où vous en êtes (violet = boss présent,
vert ✓ = étage nettoyé).

Les étages sont **ouverts et peu murés** : vastes salles reliées entre elles, parois minces,
quasi aucun renfoncement clos — et le **portail apparaît à un endroit aléatoire** (n'importe
quelle direction, toujours à au moins 18 cases de votre point de départ).

🡒 **Flèche-boussole** : tous les 3 tours, une flèche rouge apparaît près de votre personnage,
pointant vers le monstre le plus proche (avec sa distance). Une fois l'étage nettoyé, elle devient
violette et pointe vers le portail de sortie.

💡 La **barre de compétences devient semi-transparente** quand un monstre ou le portail se
trouve dessous, pour ne rien perdre de vue.

| Étages | Monstres |
|---|---|
| 1–9 | 👺 Goblins (coup double) |
| 10–29 | 👹 Orcs (charge furieuse) |
| 30–49 | 👹 Orcs + 👺 Goblins |
| 50–99 | + 🐉 Dragons (souffle brûlant) et 💀 Squelettes (réanimation, attaque à distance 3) |
| 100–149 | + ☠️ Liches (drain de vie, invocation, distance 3) et 🦴 Chevaliers squelettes (bouclier) |
| 150–199 | + 😈 Démons (malédiction, distance et mêlée) |
| 200–239 | + 👿 Grands démons (aura infernale) |
| 240–249 | 👑 Rois démons uniquement (nova du chaos, soin) |
| 250 | 🌌 **Le Dieu du Chaos** — toutes capacités, portée 5, invoque des démons |

Tous les **10 étages** (10, 20, … 240), un boss **🔮 Fragment du Dieu du Chaos n°X** apparaît au milieu
de la horde : portail ouvert uniquement après l'élimination complète de l'étage. Si le Fragment est trop
puissant, des monstres errants réapparaissent lentement pour vous permettre de gagner de l'XP.

## Interface
- **Haut droite** : niveau, barres de PV / mana / XP, arme équipée (avec spécialité), boutons
  💾 sauvegarde, 👥 équipe et 🧪 labo, ligne d'équipe (le héros actif est en doré).
- **Bas centre** : vos compétences (coût en mana, dégâts, recharge, amélioration, **spécialité ⚙**).
- **Bas gauche** : journal de combat.
- Les monstres à distance ont une portée de **3 cases** (le Dieu du Chaos : 5).
- Les monstres vous repèrent à **16 cases** en ligne de vue et vous pourchassent — mais ils ne
  peuvent **jamais traverser les murs** : un mur reste un abri sûr.
