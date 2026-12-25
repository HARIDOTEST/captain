# builds lite/: the same app without groups, for one person with an offline roster
# run after build.py
import os, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "lite")
os.makedirs(OUT, exist_ok=True)
s = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()

def sub(a, b):
    global s
    assert a in s, a
    s = s.replace(a, b)

sub("  function gCan() {\n", "  function gCan() {\n    return false; // lite build: no groups\n")
sub('"football-split', '"captain-lite')  # own storage, the two apps share one origin
sub('"captain-sim-custom"', '"captain-lite-custom"')
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(s)

for n in ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]:
    shutil.copy(os.path.join(ROOT, n), OUT)
m = open(os.path.join(ROOT, "manifest.webmanifest"), encoding="utf-8").read()
m = m.replace('"start_url": "./#home"', '"start_url": "./"')
m = m.replace('"name": "קפטן"', '"name": "קפטן אופליין"').replace('"short_name": "קפטן"', '"short_name": "קפטן אופליין"')
open(os.path.join(OUT, "manifest.webmanifest"), "w", encoding="utf-8").write(m)
w = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
ver = w.split('var CACHE = "captain-v')[1].split('"')[0]
w = w.replace('var CACHE = "captain-v' + ver + '"', 'var CACHE = "captain-lite-' + ver + '"')
w = w.replace('indexOf("captain-v") === 0', 'indexOf("captain-lite-") === 0')
open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(w)
print("built lite " + ver)
