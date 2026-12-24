import re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
FILES = ["/home/user/captain/index.html", "/home/user/football-split/index.html", "/home/user/football-split/pwa/index.html"]
def rd(n): return open(os.path.join(HERE, n), encoding="utf-8").read()
engine, pickjs, ui, css = rd("engine.js"), rd("pick.js"), rd("ui.js"), rd("sim.css")
shareimg = rd("shareimg.js")
group, gcss = rd("group.js"), rd("group.css")
js = engine.rstrip("\n") + "\n" + pickjs.rstrip("\n") + "\n" + shareimg.rstrip("\n") + "\n" + ui.rstrip("\n") + "\n"
groupjs = group.rstrip("\n") + "\n"
BTN = '''    var simBtn = el("button", "simgo"); simBtn.type = "button"; /* SIM:BTN */
    var simT = el("span"); simT.appendChild(el("span", "sg-t", "סימולטור טקטי")); simT.appendChild(el("span", "sg-s", "רואים את האסטרטגיה זזה על המגרש, עם כדור ובלי"));
    var simSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); simSvg.setAttribute("viewBox", "0 0 24 24"); simSvg.setAttribute("aria-hidden", "true"); simSvg.innerHTML = "<path d='M7 4.5v15l12-7.5z'/>";
    simBtn.appendChild(simSvg); simBtn.appendChild(simT);
    simBtn.addEventListener("click", function () { simUI.open(ti); });
    card.appendChild(simBtn);
'''
for f in FILES:
    if not os.path.exists(f): print("skip", f); continue
    s = open(f, encoding="utf-8").read()
    # JS block
    s = re.sub(r"/\* SIM:ENGINE BEGIN.*?/\* SIM:UI END \*/\n", "", s, flags=re.S)
    anchor = "  function renderSheet(ti) {"
    assert s.count(anchor) == 1, f
    s = s.replace(anchor, js + "\n" + anchor)
    if f == FILES[0]:  # groups exist only in the captain app
        s = re.sub(r"/\* GROUP BEGIN.*?/\* GROUP END \*/\n", "", s, flags=re.S)
        s = s.replace(anchor, groupjs + "\n" + anchor)
        s = re.sub(r"/\* GROUP:CSS \*/.*?(?=</style>)", "", s, flags=re.S)
    # CSS block
    s = re.sub(r"/\* SIM:CSS BEGIN.*?/\* SIM:CSS END \*/\n", "", s, flags=re.S)
    assert s.count("</style>") == 1, f
    s = s.replace("</style>", css + (gcss if f == FILES[0] else "") + "</style>")
    # button
    if "/* SIM:BTN */" not in s:
        a = "    card.appendChild(drawPitch(lu, meta, ti));\n    card.appendChild(renderTactic(lu));"
        assert s.count(a) == 1, f
        s = s.replace(a, "    card.appendChild(drawPitch(lu, meta, ti));\n" + BTN + "    card.appendChild(renderTactic(lu));")
    open(f, "w", encoding="utf-8").write(s)
    print("built", f, len(s))
