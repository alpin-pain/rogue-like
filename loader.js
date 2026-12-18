/* =========================================================================
   CHARGEUR — inclut les scripts du jeu (dossier js/) à l'ouverture de la page
   -------------------------------------------------------------------------
   Insère les scripts dans l'ORDRE de la liste : async=false garantit qu'ils
   s'exécutent l'un après l'autre, comme des balises <script> classiques
   (fonctionne aussi en double-clic, file://, sans serveur).
   Les fichiers partagent la portée globale : une déclaration (const, let,
   function) est visible dans les fichiers SUIVANTS — ce qu'un fichier appelle
   au chargement doit donc être défini plus haut dans la liste.

   test.js lit cette même liste : ajouter un fichier ici suffit.
   ========================================================================= */
(function () {
  'use strict';
  const FILES = [
    'util.js',          // utilitaires (aléatoire, distances, ligne de vue)
    'data-heroes.js',   // types de dégâts, classes, compétences, évolutions
    'data-monsters.js', // monstres
    'data-items.js',    // armes, fusion, spécialités, artefacts, ingrédients, potions
    'state.js',         // état global G, canvas, taille des tuiles
    'sprites-data.js',  // images en data URI (node tools/embed-sprites.js)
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
