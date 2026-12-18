#!/usr/bin/env node
/* =========================================================================
   Régénère js/sprites-data.js à partir du dossier images/.

   Pourquoi : ouvert en double-clic (file://), le navigateur traite les images
   d'un dossier comme cross-origin. Le canvas devient « tainted » et le retrait
   du fond (lecture des pixels) échoue. En data URI, chargées par un <script>,
   les images sont same-origin : tout fonctionne, sans serveur.

   Usage : node tools/embed-sprites.js   (après ajout ou remplacement d'image)
   ========================================================================= */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IMG = path.join(ROOT, 'images');
const OUT = path.join(ROOT, 'js', 'sprites-data.js');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif' };

/* même ordre que l'ancien script Python (tri par points de code) */
const files = fs.readdirSync(IMG)
  .filter(f => MIME[path.extname(f).toLowerCase()])
  .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
if (!files.length) { console.error('aucune image trouvée dans images/'); process.exit(1); }

let total = 0;
const entries = files.map(f => {
  const data = fs.readFileSync(path.join(IMG, f)).toString('base64');
  total += data.length;
  return `  ${JSON.stringify(f)}: "data:${MIME[path.extname(f).toLowerCase()]};base64,${data}"`;
});

fs.writeFileSync(OUT,
`'use strict';
/* Images embarquées en data URI : le jeu fonctionne en double-clic (file://)
   sans dossier images/ — canvas non « tainted », retrait du fond possible.
   Régénérer après ajout ou remplacement d'une image : node tools/embed-sprites.js */
const SPRITE_DATA={
${entries.join(',\n')}
};
const IMG_DIR='images/';
`);
console.log(`OK : ${files.length} image(s) embarquée(s) (~${Math.round(total / 1024)} Ko), js/sprites-data.js mis à jour`);
