# Royaumes du Chaos ⚔

Un roguelike médiéval 2D jouable dans le navigateur : ouvrez `index.html` (voir
[Développement](#-développement) pour l'organisation des fichiers).
Ouvrez-le simplement avec votre navigateur (double-clic) — aucune installation nécessaire.

## But du jeu
Descendre les **150 étages** du donjon et vaincre le **Dieu du Chaos** au sommet.

## Commandes
| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer (marcher sur un monstre = attaque au corps à corps) — insensible à Caps Lock |
| **Shift + direction** | **⏩ Avance différée** : programme un pas qui s'exécute **à la fin du tour, après votre action** — frappez (ou lancez un sort) puis reculez d'une case **dans le même tour**. Un badge en haut au milieu de l'écran vous la rappelle ; Shift + même direction pour annuler (maintenir la touche n'annule rien : la répétition est ignorée). 🥾 **Sort + déplacement dans le même tour = +50 % du mana du sort** (attaque à 8 de mana → 4 de plus) ; si le mana manque, l'avance est annulée |
| **clic gauche sur un monstre** | **Attaque de base gratuite (0 mana)** — portée du héros : mage/archer 5 cases, épeiste 3, tank 2 • 🎯 Sniper **7** • 🤠 Cowboy **3** • 🤝 **5 cases pour tous** si un mage/archer vit dans l'équipe (hors mage/archer : **−50 % de dégâts au-delà de 3 cases**) |
| 1 à 8 | Lancer une compétence (cible automatiquement l'ennemi visible le plus proche à portée) |
| Espace | Attendre un tour |
| T | Onglet 👥 Équipe (héros actif, recrues, renvoi, évolutions) |
| souris | **Icônes d'équipe** (sous les boutons du Labo) : changer de héros actif |
| P | 🧪 Labo & Sac : armes, artéfacts, fusions + potions (fermeture par la croix ✖) |

💡 En jeu, l'**aide en bas à droite** et le **journal en bas à gauche** sont **repliables** :
cliquez sur **❓ Aide** / **📜 Journal** pour les déplier (l'état de chacun est mémorisé
d'une partie à l'autre ; le journal continue d'enregistrer les messages même replié).

📚 **Tutoriel** : au lancement d'une nouvelle partie (juste après le choix de la classe), un
tutoriel en **4 pages** rappelle l'objectif, les contrôles, la progression (armes, recrues,
évolutions) et les astuces de survie — naviguez avec Suivant/Précédent ou fermez-le avec ✖
à tout moment (l'❓ Aide reste disponible en jeu).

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
- **Cohérence au chargement** : des PV/mana incohérents (négatifs, supérieurs aux maxima — fichier
  édité ou corrompu) sont automatiquement **réparés aux valeurs théoriques** (70 % des maxima) ;
  un message « 🔧 Sauvegarde réparée » l'indique dans le journal.

## Les quatre classes (équilibrées, styles différents)
- 🧙 **Mage** — fragile, mais sorts puissants à distance et énormes réserves de mana (60) ; longue portée 5.
- 🛡️ **Tank** — muraille : murs de pierre, soins, dégâts modérés ; **très peu de mana (25)**, portée max 2, gros gisement de PV (165 de base, +20/niveau).
- ⚔️ **Épeiste** — dégâts rapides au corps à corps, esquive, *passif : vole 10 % des dégâts du coup fatal uniquement (annulé si le monstre se relève, réduit de moitié si un ennemi est à ≤ 3 cases)* ; mana restreint (40), portée max 3.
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
  boutons du Labo (ou onglet 👥 Équipe, touche **T**). Le héros actif se déplace et combat ;
  **tous les héros vivants gagnent l'XP** de chaque monstre vaincu (les réservistes montent en
  stats automatiquement, le héros actif choisit sa récompense) ; chacun garde son niveau, ses XP,
  ses compétences, son arme et ses artéfacts.
  **Les buffs suivent le flambeau** : Rage, Bouclier, Esquive et Portée de l'ancien meneur se
  transmettent au nouveau (durée la plus longue gardée). Les malus (poison, brûlure…) restent sur leur
  victime — et **s'appliquent même en réserve** à chaque tour. Vous pouvez aussi **renvoyer** un héros.
- **💢 Buffs visibles en haut à gauche** : les buffs du héros actif (icône + durée) s'affichent
  dans un petit panneau — **passez la souris dessus** pour voir le bonus exact et la durée
  restante. **Les mêmes buffs ne se cumulent jamais** : relancer rafraîchit la durée et garde
  la meilleure puissance.
- **🛡️ Les buffs du tank sont plus forts** : Cri de Guerre donne **+50 % de dégâts pendant 6
  tours** (aux attaques ET aux sorts) et **augmente la portée d'attaque des autres héros de
  +0,5 case par niveau de la compétence** (une case réelle tous les 2 niveaux) ; Mur de Pierre
  réduit les dégâts subis de **60 % pendant 6 tours**.
- **🛡️ Gardien du Bastion** (sort t8 du tank) : pendant **3 tours** après le sien, le tank
  **encaisse tous les dégâts à la place des autres héros** — même depuis la réserve, et son
  propre bouclier s'applique. La protection s'affiche dans le panneau des buffs et prend fin
  s'il tombe.
- **⚔ Compétences de dégât = mini-zone** : une compétence de dégât (hors longue portée) frappe
  **jusqu'à 2 ennemis** d'un coup ; les **attaques de zone** (Écho des Esprits, Volée, Onde de
  Choc, Météore, Rafale Tranchante…) en touchent **jusqu'à 4** avec **+50 % de dégâts** — et une
  zone lancée **sans cible à portée est refusée** (aucun mana gaspillé).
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
  L'effet et son **pourcentage exact s'affichent sous chaque arme** (butin, labo, menus, HUD) et
  **montent avec le rang** : +20 % d'effet par rang au-dessus de 1 (🩸 Vampirique rang 8 → vole
  24 % des dégâts ; 🛡️ Protectrice rang 8 → −24 % subis).

## ⚗ Fusions (menus d'objets du 🧪 Labo)
- Dans le labo, **cliquez sur une arme ou un artefact** (sac ou équipé) pour ouvrir son **menu** :
  stats, **rang/niveau étoilé (1-8)**, spécialité (armes) ou effet détaillé (artefacts), et les
  boutons **Équiper / Fusionner / Retirer** selon le cas.
- 🔷 **Qui porte quoi ?** Le labo affiche une section d'**équipement par héros de
  l'équipe** (arme + artéfacts) : à côté de chaque arme et artéfact, vous voyez **sur qui
  c'est équipé** (lecture seule pour les réservistes — activez-les via 👥/T pour échanger).
  La fenêtre 👥 Équipe montre aussi, sur la ligne de chaque héros, **son arme et ses
  artéfacts**.
- **Bouton « ⚗ TOUT FUSIONNER »** : en un clic, il fusionne en cascade **tous les doublons du sac**
  (armes et artefacts) jusqu'au rang/niveau maximum — ex. 4 lames rang 1 → 1 lame rang 3.
  Il n'apparaît que s'il y a au moins une fusion possible, et affiche le compte.
- **Deux artefacts identiques de même niveau** (dans le sac) fusionnent en un exemplaire
  **un niveau au-dessus** : l'effet est multiplié par le niveau, jusqu'au **niveau 8 = effet ×8**.
- **Deux armes identiques de même rang** (même nom, dans le sac) fusionnent pareil : chaque
  rang ajoute **+20 % aux bonus d'attaque et de % sorts** (×2,4 au rang 8).
- Pour fusionner un objet équipé, **retirez-le d'abord** (il retourne dans le sac).
- Exemple : 2 Cœurs de Titan niveau 1 → 1 Cœur niveau 2 (+80 PV max). Il faut 7 fusions
  (128 exemplaires de base !) pour atteindre le niveau maximum — le butin des Fragments aide.

## 🗡 Armes : sac, rangs et échanges
- L'arme de fin d'étage **rejoint votre sac** : équipez-la immédiatement, ou gardez-la pour plus
  tard — votre arme remplacée **retourne au sac**, rien ne se perd.
- Les armes ont un **rang de 1 à 8** (`RANG x/8 ★★☆…`, visible dans le HUD comme dans le labo) ;
  le rang monte par fusion de deux exemplaires identiques.
- Dans le 🧪 Labo : cliquez sur une arme pour ouvrir son menu — équipez/retirez les armes de
  n'importe quel héros de la classe correspondante, et fusionnez vos doublons. On quitte le labo
  par la **croix ✖ en haut à droite** — elle reste visible même quand la fenêtre est défilée.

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

🧪 **Quota : 3 potions bues maximum par étage** (la 🕯️ Résurrection est hors quota) — le labo
affiche les restantes et le quota est **remis à zéro à chaque descente**.

## ⚠ Effets négatifs ennemis
Certains monstres infligent des malus au héros actif : la **charge furieuse des Orcs** peut
**étourdir** (tour perdu), le **sort des Liches** peut **empoisonner** (3 tours), la **nova du
Roi Démon** peut **engourdir toute l'équipe** (chacun n'agit qu'un tour sur deux, réserves comprises) ; les Dragons brûlent et les
Démons maudissent. Le labo (P), l'Élixir Purifiant et les sorts de purification lèvent ces effets.

## Progression
- - Chaque monstre tué donne de l'**XP** — **à toute l'équipe** : chaque héros vivant gagne l'XP
  complète, même les réservistes qui n'ont pas porté le coup (montée de niveau volontairement
  lente : la difficulté vient du donjon, pas du grinding).
- À chaque niveau : **+PV max et +mana max automatiques**, plus un choix : **apprendre une nouvelle compétence** de votre classe (ou de votre évolution) ou **améliorer une compétence existante (+25 % dégâts, max 5 rangs)**.
- À la fin de chaque étage (portail violet 🌀), vous obtenez une **arme adaptée à votre classe**
  avec sa spécialité — dosée pour ne jamais one-shot un monstre. Elle va au **sac** : équipez-la
  ou **fusionnez** vos doublons dans le 🧪 Labo.
- Les sorts demandent du mana : impossible de les lancer sans le mana requis — le mana est
  **partagé par toute l'équipe** (un seul réservoir).
- ⚠ **Surcoût non-mage** : les compétences du tank, de l'épeiste et de l'archer (et de leurs
  évolutions) coûtent **×1,5 mana** (arrondi) ; seul le mage lance au tarif de base.

## Les 8 types de dégâts
Normal, Feu, Eau, Terre, Air, Magie noire, Lumière, Magie des esprits.
Cycles élémentaires : Eau > Feu > Air > Terre > Eau ; Lumière ⚔ Magie noire ; Esprits forts contre la Magie noire.

## Bestiaire (un seul type par étage, niveau proportionnel au vôtre)
Bande de monstres par étage selon la profondeur (petites bandes de 3-6 au tout début,
croissantes jusqu'à 10-16 ; 8-12 au-delà de l'étage 120, 6-10 pour le gauntlet final
des rois démons) — et **proportionnelle au type** : les monstres lourds arrivent en petit
nombre (rois démons ×3,5 moins nombreux que les gobelins). **👶 Une 2ᵉ bande de petits
ennemis (goblins/orcs, 2-5)** s'y ajoute **jusqu'à l'étage 49** : les petits monstres ne hantent
pas les profondeurs. Tous apparaissent **éparpillés (au plus 3 par zone
de 10 cases) et à au moins 15 cases de votre point d'arrivée** — jamais de spawn dans votre
dos. **Vous devez tous les vaincre** pour ouvrir le portail violet — le compteur
« Monstres restants » du HUD (en haut à droite) vous indique où vous en êtes (violet = boss
présent, vert ✓ = étage nettoyé).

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
| 1–5 | 👺 Goblins (coup double) |
| 6–17 | 👹 Orcs (charge furieuse) |
| 18–29 | 👹 Orcs + 👺 Goblins |
| 30–49 | + 🐉 Dragons (souffle brûlant) et 💀 Squelettes (réanimation, attaque à distance 3) |
| 50–59 | 🐉 Dragons + 💀 Squelettes — **les goblins et orcs ont disparu** |
| 60–89 | + ☠️ Liches (drain de vie, invocation, **distance 5**) et 🦴 Chevaliers squelettes (bouclier) |
| 90–99 | + 😈 Démons (malédiction, distance et mêlée) |
| 100–119 | 💀 Squelettes + 😈 Démons — **dragons, liches et chevaliers ont disparu** |
| 120–143 | + 👿 Grands démons (aura infernale) |
| 144–149 | 👑 Rois démons (nova du chaos, soin) + 🐍 Hydres |
| 150 | 🌌 **Le Dieu du Chaos** — toutes capacités, portée 5, invoque des démons |

S'y ajoutent des monstres présents sur une **tranche d'étages** — ils apportent les natures
**eau, air et lumière** (chaque élément a désormais une proie) et de nouvelles tactiques
(**attaque réduite de moitié** par rapport à leur introduction, puis réajustée :
le diablotin, le golem, la sirène et le spectre sont remontés — ils gagnent en tactique ce
qu'ils ont perdu en brutalité) :

| Étages | Monstre | Nature | Capacité — comment y répondre |
|---|---|---|---|
| 6–30 | 🫧 Gelée des marais | eau | **se divise** à sa mort en 2 petites gelées (40 % PV, XP réduite) |
| 12–60 | 🔥 Diablotin incendiaire | feu | **explose** à sa mort : dégâts de feu + brûlure à 1 case — tuez-le à distance |
| 18–60 | 🦅 Harpie | air | **recule** quand on l'approche et tire de loin — acculez-la |
| 30–90 | 🗿 Golem de pierre | terre | **peau de pierre** (−50 % aux dégâts normaux), lent, coup qui étourdit — sorts élémentaires |
| 45–120 | 🧜 Sirène des abysses | eau | **chant** : vous attire de 2 cases vers elle (jamais à travers un mur) ; **nage dans les lacs** (sans chanter ni tirer pendant qu'elle nage) |
| 60–120 | 👻 Spectre | esprit | **siphon d'âme** : −20 mana partagé ; esquive 25 % des coups normaux |
| 90–143 | 😇 Séraphin déchu | lumière | **soigne** les monstres proches (10 % PV, tous les 5 tours) — à tuer en priorité |
| 120–149 | 🐍 Hydre | eau | **deux attaques** par tour, régénère 3 %/tour **sauf si elle brûle** ; **nage dans les lacs** |

Tous les **10 étages** (10, 20, … 140), un boss **🔮 Fragment du Dieu du Chaos n°X** apparaît au milieu
de la horde : portail ouvert uniquement après l'élimination complète de l'étage. Les **3 premiers
Fragments** (étages 10, 20, 30) sont plus abordables — niveaux fixes 2/3/4 et PV réduits — pour
permettre de recruter les premiers compagnons. Si le Fragment est trop
puissant, des monstres errants réapparaissent lentement pour vous permettre de gagner de l'XP.

## Interface
- **Haut droite** : niveau, barres de PV / mana / XP, arme équipée (avec spécialité), boutons
  💾 sauvegarde, 👥 équipe et 🧪 labo, ligne d'équipe (le héros actif est en doré).
- **Bas centre** : vos compétences (coût en mana, dégâts, recharge, amélioration, **spécialité ⚙**).
- **Bas gauche** : journal de combat.
- **Contour d'écran** (liseré en dégradé, s'estompe en ~0,5 s) : **rouge** quand vous subissez
  un dégât (brûlure/poison compris), **bleu** quand vous gagnez un buff (bouclier, rage,
  esquive), **vert** quand vous êtes soigné, **jaune** à la résurrection d'un héros.
- **Animations d'attaque** : projectiles ⚡ qui filent vers les cibles (couleur de l'élément),
  arcs de frappe 🗡 au corps à corps et ondes de choc 💫 pour les sorts de zone et les buffs.
- **Sprites** : les héros et les monstres sont dessinés avec vos images — **fond retiré
  automatiquement** au chargement, héros **imposants** (boîte de 1,5 × 3 tuiles, tête
  débordant de 2 tuiles — les donjons sont générés avec des passages de **2×2 tuiles minimum**
  pour laisser passer les sprites), monstres à l'échelle de leur
  sprite (goblin 0,9 tuile → Roi Démon 2,2). Les évolutions élémentaires reçoivent une
  **teinte de la couleur de leur élément** (🔥 orange, 💧 bleu…), et le **Dieu du Chaos**
  est un sprite dessiné à la main (nébuleuse, yeux incandescents, couronne de cristaux).
  Le **nom de chaque monstre** s'affiche en petit au-dessus de sa barre de vie (doré pour
  les bosses).
- **Murs texturés** : les murs affichent l'image `mur_sprite.webp`, **agrandie** (l'image
  couvre un bloc de 2×2 tuiles, continue d'un mur à l'autre) — texture pure, sans faces
  directionnelles.
- 🖼️ Les images sont **embarquées dans `js/sprites-data.js`** (data URI) : le jeu marche
  en double-clic, sans dossier `images/`. Pour ajouter/remplacer une image : mettez-la dans
  `images/`, lancez `node tools/embed-sprites.js`, puis **rechargez avec Ctrl+F5** (le navigateur
  garde l'ancienne version en cache — c'est aussi la raison la plus fréquente d'un design
  « qui ne change pas »).
- Les monstres à distance ont une portée de **3 cases** (le Dieu du Chaos : 5).
- Les monstres vous repèrent à **16 cases** en ligne de vue et vous pourchassent — mais ils ne
  peuvent **jamais traverser les murs** : un mur reste un abri sûr.
- **🌊 Lacs** : chaque étage contient **2 à 4 étangs compacts** (eaux bleues animées, disques
  de 13-60 tuiles d'un seul tenant — jamais de flaques éparpillées). **Personne ne peut
  nager** — ni les héros, ni les sbires, ni les monstres terrestres — à l'exception de l'**Hydre**,
  de la **Sirène des abysses** et du **Dragon** : eux traversent l'eau pour vous surprendre.
  Un monstre **en train de nager ne peut ni tirer ni chanter** (il doit approcher au contact),
  et la **ligne de vue passe au-dessus de l'eau** : on peut tirer par-dessus un lac. Les lacs
  ne coupent jamais l'étage en deux (les poches de couloirs isolées sont rebouchées en rocher)
  et le portail reste toujours sur la terre ferme.

## 🛠 Développement
Aucun build : `index.html` inclut directement les fichiers du projet.

| Chemin | Contenu |
|---|---|
| `index.html` | la page HTML ; charge `style.css` puis `loader.js` |
| `style.css` | la feuille de style |
| `loader.js` | le chargeur : liste **ordonnée** des scripts de `js/`, inclus à l'ouverture de la page |
| `js/*.js` | le moteur, découpé par thème (données, état, sprites, donjon, combat, IA, rendu…) |
| `js/sprites-data.js` | les images de `images/` en data URI (fichier généré) |
| `images/` | les sprites sources |
| `tools/embed-sprites.js` | régénère `js/sprites-data.js` |

- **Ajouter un script** : créez-le dans `js/` et ajoutez-le à la liste `FILES` de
  `loader.js`, à sa place. Les fichiers partagent la portée globale : ce qu'un fichier
  appelle **au chargement** doit être défini dans un fichier précédent.
- **Ajouter ou remplacer une image** : mettez-la dans `images/`, lancez
  `node tools/embed-sprites.js`, puis rechargez avec Ctrl+F5.
- **Tests** : `node test.js` (voir `node test.js --unit`, `--sim N`). Les fichiers de `js/`
  sont chargés dans l'ordre de `loader.js`, un par un, comme dans le navigateur.
