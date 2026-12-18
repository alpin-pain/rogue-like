#!/usr/bin/env python3
"""Assemble le jeu autonome index.html à partir des sources.

Sources (version de développement, ouvrir src/index.html) :
  src/index.html  page HTML
  src/style.css   feuille de style
  src/loader.js   chargeur : liste ORDONNÉE des scripts de src/js/
  src/js/*.js     moteur du jeu, découpé par thème
  images/         sprites (png, jpg, webp, avif, gif)

Sortie : index.html à la racine, fichier unique 100 % autonome
  - <link rel="stylesheet" href="style.css">  → <style> inline ;
  - <script src="loader.js"></script>          → un <script> inline par fichier,
    dans l'ordre de la liste FILES du chargeur ;
  - js/sprites-data.js                         → remplacé par les images en data URI.

Pourquoi des data URI : ouvert en double-clic (file://), le navigateur traite les
images d'un dossier comme cross-origin. Le canvas devient « tainted » et le retrait
du fond (lecture des pixels) échoue. En data URI, les images sont same-origin.

Usage :
  python3 build.py           régénère index.html
  python3 build.py --check   vérifie que index.html est à jour (code de sortie 1 sinon)
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
IMG_DIR = os.path.join(ROOT, 'images')
OUT = os.path.join(ROOT, 'index.html')

MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif'}

CSS_LINK = '<link rel="stylesheet" href="style.css">\n'
LOADER_TAG = '<script src="loader.js"></script>\n'
SPRITE_FILE = 'sprites-data.js'


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def replace_once(html, tag, new):
    if html.count(tag) != 1:
        sys.exit('src/index.html : il faut exactement une ligne %r' % tag.strip())
    return html.replace(tag, new)


def inline_css(html):
    css = read(os.path.join(SRC, 'style.css'))
    body = '\n'.join(('  ' + l) if l else l for l in css.split('\n'))
    return replace_once(html, CSS_LINK, '<style>\n' + body + '</style>\n')


def script_list():
    """Liste FILES du chargeur, dans l'ordre."""
    m = re.search(r'const FILES = \[(.*?)\];', read(os.path.join(SRC, 'loader.js')), re.S)
    if not m:
        sys.exit('src/loader.js : liste « const FILES = [...] » introuvable')
    files = re.findall(r"'([^']+\.js)'", m.group(1))
    missing = [f for f in files if not os.path.exists(os.path.join(SRC, 'js', f))]
    if missing:
        sys.exit('src/loader.js : fichier(s) absent(s) de src/js/ : ' + ', '.join(missing))
    orphans = sorted(set(f for f in os.listdir(os.path.join(SRC, 'js')) if f.endswith('.js')) - set(files))
    if orphans:
        sys.exit('src/js/ : fichier(s) non listé(s) dans le chargeur : ' + ', '.join(orphans))
    return files


def sprite_script():
    entries = []
    for f in sorted(os.listdir(IMG_DIR)):
        ext = os.path.splitext(f)[1].lower()
        if ext not in MIME:
            continue
        with open(os.path.join(IMG_DIR, f), 'rb') as fh:
            data = base64.b64encode(fh.read()).decode()
        entries.append('  %s: "data:%s;base64,%s"' % (json.dumps(f), MIME[ext], data))
    if not entries:
        sys.exit('aucune image trouvée dans images/')
    js = ("'use strict';\n"
          '/* Images embarquées en data URI : le jeu fonctionne en double-clic (file://)\n'
          '   sans dossier images/ — canvas non « tainted », retrait du fond possible.\n'
          '   Généré par build.py depuis images/ : ne pas modifier ici. */\n'
          'const SPRITE_DATA={\n%s\n};\n'
          "const IMG_DIR='images/';\n" % ',\n'.join(entries))
    return js, len(entries)


def build():
    html = inline_css(read(os.path.join(SRC, 'index.html')))
    blocks, n_img = [], 0
    for f in script_list():
        if f == SPRITE_FILE:
            code, n_img = sprite_script()
        else:
            code = read(os.path.join(SRC, 'js', f))
        if '</script' in code:
            sys.exit('src/js/%s contient « </script » : impossible à intégrer inline' % f)
        blocks.append('<script>\n/* ---- js/%s ---- */\n%s</script>\n' % (f, code))
    html = replace_once(html, LOADER_TAG, ''.join(blocks))
    return html, n_img, len(blocks)


def main():
    html, n_img, n_js = build()
    if '--check' in sys.argv[1:]:
        current = read(OUT) if os.path.exists(OUT) else ''
        if current != html:
            sys.exit('index.html n\'est pas à jour : lancez python3 build.py')
        print('OK : index.html est à jour')
        return
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)
    print('OK : index.html assemblé (%d script(s), %d image(s), %.0f Ko)'
          % (n_js, n_img, len(html.encode()) / 1024))


if __name__ == '__main__':
    main()
