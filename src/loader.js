/* =========================================================================
   CHARGEUR — version de développement (src/index.html)
   -------------------------------------------------------------------------
   Insère les scripts du jeu dans la page, dans l'ORDRE de la liste :
   async=false garantit qu'ils s'exécutent l'un après l'autre, comme des
   balises <script> classiques (fonctionne aussi en double-clic, file://).
   Les fichiers partagent la portée globale : une déclaration (const, let,
   function) est visible dans les fichiers SUIVANTS.

   build.py lit cette même liste pour assembler index.html (jeu autonome) :
   ajouter un fichier ici suffit, dans les deux versions.
   ========================================================================= */
(function () {
  'use strict';
  const FILES = [
    'util.js',          // utilitaires (aléatoire, distances, ligne de vue)
    'data-heroes.js',   // types de dégâts, classes, compétences, évolutions
    'data-monsters.js', // monstres
    'data-items.js',    // armes, fusion, spécialités, artefacts, ingrédients, potions
    'state.js',         // état global G, canvas, taille des tuiles
    'sprites-data.js',  // images (vide en dev, data URI dans index.html)
    'sprites.js',       // chargement et détourage des sprites
    'dungeon.js',       // génération d'étage, visibilité
    'player.js',        // joueur
    'hud.js',           // journal et HUD
    'modals.js',        // modales
    'team.js',          // équipe, recrues, évolutions
    'labo.js',          // laboratoire et potions
    'combat.js',        // combat
    'monsters-ai.js',   // tour des monstres (IA)
    'turn.js',          // tour de jeu
    'save.js',          // sauvegarde et chargement
    'gameover.js',      // fin de partie
    'render.js',        // rendu
    'input.js',         // entrées clavier et souris
    'main.js',          // démarrage (en dernier)
  ];
  for (const f of FILES) {
    const s = document.createElement('script');
    s.src = 'js/' + f;
    s.async = false;
    s.onerror = () => console.error('Chargeur : impossible de charger js/' + f);
    document.body.appendChild(s);
  }
})();
