#!/usr/bin/env python3
"""Embarque les images du dossier images/ dans index.html en data URI.

Pourquoi : ouvert en double-clic (file://), le navigateur traite les images d'un
dossier comme cross-origin — le canvas devient « tainted » et le retrait du fond
(lecture des pixels) échoue. En data URI, les images sont same-origin : tout
fonctionne, le jeu reste un fichier unique 100 % autonome.

Usage : python3 embed-sprites.py   (à relancer après ajout/remplacement d'images)
"""
import base64, json, os, re, sys

MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif'}

def main():
    if not os.path.isdir('images'):
        sys.exit('dossier images/ introuvable (lancer depuis la racine du projet)')
    entries = []
    total = 0
    for f in sorted(os.listdir('images')):
        ext = os.path.splitext(f)[1].lower()
        if ext not in MIME:
            continue
        data = base64.b64encode(open(os.path.join('images', f), 'rb').read()).decode()
        total += len(data)
        entries.append('  %s: "data:%s;base64,%s"' % (json.dumps(f), MIME[ext], data))
    if not entries:
        sys.exit('aucune image trouvée dans images/')
    js = ('/* Images embarquées en data URI : le jeu fonctionne en double-clic (file://)\n'
          '   sans dossier images/ — canvas non « tainted », retrait du fond possible.\n'
          '   Régénérer après modification des images : python3 embed-sprites.py */\n'
          'const SPRITE_DATA={\n%s\n};' % (',\n'.join(entries)))
    block = '/*BEGIN SPRITE_DATA*/\n' + js + '\n/*END SPRITE_DATA*/'
    html = open('index.html', encoding='utf-8').read()
    pat = re.compile(r'/\*BEGIN SPRITE_DATA\*/.*?/\*END SPRITE_DATA\*/', re.S)
    if pat.search(html):
        html = pat.sub(lambda m: block, html, count=1)
    else:
        anchor = 'const IMG_DIR='
        if anchor not in html:
            sys.exit('ancre const IMG_DIR= introuvable dans index.html')
        html = html.replace(anchor, block + '\n' + anchor, 1)
    open('index.html', 'w', encoding='utf-8').write(html)
    print('OK : %d image(s) embarquée(s) (~%.0f Ko en base64), index.html mis à jour'
          % (len(entries), total / 1024))

if __name__ == '__main__':
    main()
