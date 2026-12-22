/* SIM:PICK BEGIN - tactic choice on the team card: ranking of all strategies, custom tactics, formation follows the choice. Uses app scope (STYLES, FORMS, result, teamStats...). */
var TAC_BASE = { funnel: "counter", trap: "midblock", overload: "switchplay", wall: "midfield", through: "playmaker", trigger: "press", stepup: "libero", decoy: "star" };
var TAC_ABASE = { build: "buildup", tri: "possession", counter: "counter", wings: "wings", direct: "direct", long: "longshot", iso: "dribble1v1", overload: "switchplay", wall: "midfield", through: "playmaker", stepup: "libero", decoy: "star" };
var tacCustoms = [], tacLoaded = false;
var TAC_CKEY = "captain-sim-custom";

function tacLoad() {
  if (tacLoaded) { return; }
  tacLoaded = true;
  try {
    var raw = JSON.parse(localStorage.getItem(TAC_CKEY) || "[]");
    raw.forEach(function (c) {
      if (c && c.spec && /^c\d+$/.test(String(c.k)) && SIM.AO[c.spec.ap] && SIM.DO[c.spec.dp]) {
        var nm = String(c.name || "טקטיקה שלי").slice(0, 30);
        SIM.addCustom(c.spec, nm, c.k); tacCustoms.push({ k: c.k, name: nm, spec: c.spec });
      }
    });
  } catch (e) { console.log("custom tactics unreadable"); }
}
function tacSaveCustoms() { try { localStorage.setItem(TAC_CKEY, JSON.stringify(tacCustoms)); } catch (e) { console.log("storage unavailable"); } }
// the app style that decides the formation and texts for any strategy key
function tacBase(k) {
  var c = SIM.CAT[k];
  if (!c) { return "possession"; }
  if (c.custom) { return TAC_ABASE[c.spec.ap] || "possession"; }
  return TAC_BASE[k] || k;
}
// strategies the app has no card texts for (8 new + custom) get a style entry built from the simulator catalogue
function tacEnsure(k) {
  tacLoad();
  if (STYLES[k] || !SIM.CAT[k]) { return STYLES[k]; }
  var c = SIM.CAT[k], d = SIM.DESC[k], b = STYLES[tacBase(k)], kk = 0, i;
  for (i = 1; i < 8; i++) { if (c.w[i] > c.w[kk]) { kk = i; } }
  STYLES[k] = { name: c.n, icon: b.icon, w: c.w, key: kk, plans: ["עם כדור: " + d[0] + ". בלי כדור: " + d[1] + "."], keyTips: ["השיטה נשענת עליו, תנו לו להוביל"], lead: b.lead, trail: b.trail, custom: !!c.custom };
  return STYLES[k];
}
function tacRefreshCustom(k) { delete STYLES[k]; tacEnsure(k); }
function tacDot(w, v) { var s = 0, t = 0; for (var i = 0; i < w.length; i++) { s += w[i] * v[i]; t += w[i]; } return t ? s / t : 0; }
function tacFit(mine, opp) { return Math.round(100 * (0.6 * Math.min(1, Math.max(0, (mine - 3) / 5)) + 0.4 * Math.min(1, Math.max(0, 0.5 + (mine - opp) / 6)))); }
// every built-in strategy ranked for a team: the same fit score the explanation shows (stat checks + attribute edge)
var tacRankCache = {};
function tacRank(st, others, ti) {
  var sig = ti + "|" + result.teams.map(function (t) { return t.map(function (q) { return q.name + q.a.join(""); }).join(","); }).join("/");
  if (tacRankCache.sig === sig) { return tacRankCache.r; }
  var out = [], T = tacTeamFor(ti), O = tacTeamFor(tacOppOf(ti));
  SIM.KEYS.forEach(function (k) {
    var S = tacEnsure(k), mine = tacDot(S.w, st.attrs), opp = tacDot(S.w, others), parts = [], i;
    for (i = 0; i < ATTRS.length; i++) { if (S.w[i] > 0) { parts.push({ i: i, mine: st.attrs[i], theirs: others[i], d: (st.attrs[i] - others[i]) * S.w[i] }); } }
    parts.sort(function (x, y) { return y.d - x.d; });
    var why = parts.filter(function (x) { return x.mine > x.theirs; }).slice(0, 2), ev = SIM.evaluate(T, O, SIM.specOf(k));
    out.push({ key: k, score: ev.score + 0.01 * ((mine - st.avg) + 0.5 * (mine - opp)), fit: ev.score, why: why, near: parts.slice().sort(function (x, y) { return y.mine * S.w[y.i] - x.mine * S.w[x.i]; })[0] });
  });
  out.sort(function (x, y) { return y.score - x.score; });
  tacRankCache = { sig: sig, r: out };
  return out;
}
function tacWhyText(why, near) {
  if (why && why.length) {
    return "אתם יותר חזקים ב" + why.map(function (x) { return ATTR_SHORT[x.i] + " (" + f1(x.mine) + " מול " + f1(x.theirs) + ")"; }).join(" וב");
  }
  return near ? "הכי קרוב לחוזקות שלכם: " + ATTR_SHORT[near.i] + " " + f1(near.mine) : "";
}
// the whole team as the evaluator wants it (everyone who plays, by his best role)
function tacTeamFor(ti) {
  var team = result.teams[ti], rot = result.rot[ti], gi = rot.order[rot.pos];
  return { keeper: { p: team[gi] }, starters: team.filter(function (p, i) { return i !== gi; }).map(function (p) { return { p: p, role: bestOutRole(p.fit) }; }) };
}
function tacOppOf(ti) { return (ti + 1) % result.teams.length; }
function tacFitOf(ti, key) { var c = SIM.CAT[key]; return c && c.spec ? SIM.evaluate(tacTeamFor(ti), tacTeamFor(tacOppOf(ti)), c.spec) : null; }

// strong and weak sides of a tactic against the other teams, by the attributes it leans on
function tacParts(key, st, others) {
  var S = tacEnsure(key), parts = [], i;
  for (i = 0; i < ATTRS.length; i++) { if (S.w[i] >= 0.1) { parts.push({ i: i, mine: st.attrs[i], theirs: others[i], d: (st.attrs[i] - others[i]) * S.w[i] }); } }
  var strong = parts.filter(function (x) { return x.d > 0.02; }).sort(function (x, y) { return y.d - x.d; }).slice(0, 3);
  var weak = parts.filter(function (x) { return x.d < -0.02; }).sort(function (x, y) { return x.d - y.d; }).slice(0, 3);
  return { strong: strong, weak: weak };
}
function tacTeamAvg(ti) {
  var st = teamStats(result.teams[ti]), others = [], i, oc = 0;
  for (i = 0; i < ATTRS.length; i++) { others.push(0); }
  result.teams.forEach(function (t, j) { if (j === ti) { return; } var os = teamStats(t); for (var a = 0; a < ATTRS.length; a++) { others[a] += os.attrs[a]; } oc++; });
  for (i = 0; i < ATTRS.length; i++) { others[i] = oc ? others[i] / oc : st.attrs[i]; }
  return { st: st, others: others };
}
// the expanded explanation: why it fits, why it fits less, who does the jobs, and what is missing
function tacDetail(ti, key) {
  var av = tacTeamAvg(ti), pt = tacParts(key, av.st, av.others), spec = SIM.specOf(key);
  var ev = SIM.evaluate(tacTeamFor(ti), tacTeamFor(tacOppOf(ti)), spec), box = el("div", "tacd");
  var head = el("p", "tacv"); head.appendChild(el("b", "", "ציון התאמה " + ev.score + " (" + ev.tier + ")"));
  head.appendChild(document.createTextNode(". " + ev.sum)); box.appendChild(head);
  function sec(title, cls, lines) {
    if (!lines.length) { return; }
    var h = el("div", "tacs " + cls); h.appendChild(el("b", "", title));
    var ul = el("ul"); lines.forEach(function (t) { ul.appendChild(el("li", "", t)); }); h.appendChild(ul); box.appendChild(h);
  }
  var good = pt.strong.map(function (x) { return "אתם חזקים יותר ב" + ATTR_SHORT[x.i] + " (" + f1(x.mine) + " מול " + f1(x.theirs) + "), וזה מה שהשיטה נשענת עליו"; })
    .concat(ev.items.filter(function (x) { return x.ok; }).map(function (x) { return x.txt; }));
  var bad = pt.weak.map(function (x) { return "הם חזקים יותר ב" + ATTR_SHORT[x.i] + " (" + f1(x.theirs) + " מול " + f1(x.mine) + "), כאן תצטרכו להיזהר"; })
    .concat(ev.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.txt; }));
  if (!good.length) { good = ["אין יתרון ברור במספרים, השיטה לא נשענת על משהו שבולט אצלכם"]; }
  if (!bad.length) { bad = ["לא נמצאה חולשה בולטת מול הקבוצות האחרות"]; }
  sec("למה זה מתאים", "ok", good); sec("למה זה פחות מתאים", "no", bad);
  box.appendChild(el("p", "tacn", "הציון מבוסס על הציונים של השחקנים שלכם מול " + TEAMS[tacOppOf(ti)].name + " והוא כלי לשיקול דעת, לא הבטחה לתוצאה."));
  return box;
}
function tacToggle(ti, key) {
  var wrap = el("div", "tacx"), btn = el("button", "tacbtn", "למה זה מתאים או לא? (הסבר מורחב)"); btn.type = "button"; btn.setAttribute("aria-expanded", "false");
  var panel = null;
  btn.addEventListener("click", function () {
    var open = btn.getAttribute("aria-expanded") === "true";
    if (open) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); return; }
    if (!panel) { panel = tacDetail(ti, key); wrap.appendChild(panel); }
    panel.hidden = false; btn.setAttribute("aria-expanded", "true");
  });
  wrap.appendChild(btn); return wrap;
}

var tacUI = (function () {
  var P = null, B = null;
  function ic(path) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = path; return s; }
  function curKey(ti) { return lineup(result.teams[ti], result.rot[ti].order[result.rot[ti].pos], ti).tactic.style; }
  function apply(key) {
    var ti = P.ti, scroll = window.pageYOffset;
    if (!result.pick) { result.pick = {}; }
    var rec = tacticRec(ti);
    if (key === rec) { delete result.pick[ti]; } else { result.pick[ti] = key; }
    close();
    renderResult();
    window.scrollTo(0, scroll);
    var lu = lineup(result.teams[ti], result.rot[ti].order[result.rot[ti].pos], ti);
    toast("הטקטיקה הוחלפה, המערך הוא " + lu.formation);
  }
  function reset(ti) {
    if (result.pick) { delete result.pick[ti]; }
    var scroll = window.pageYOffset;
    renderResult(); window.scrollTo(0, scroll);
    toast("חזרנו לטקטיקה המומלצת");
  }
  function tacticRec(ti) {
    var team = result.teams[ti], st = teamStats(team), others = [], i, oc = 0;
    for (i = 0; i < ATTRS.length; i++) { others.push(0); }
    result.teams.forEach(function (t, j) { if (j === ti) { return; } var os = teamStats(t); for (var a = 0; a < ATTRS.length; a++) { others[a] += os.attrs[a]; } oc++; });
    for (i = 0; i < ATTRS.length; i++) { others[i] = oc ? others[i] / oc : st.attrs[i]; }
    return tacRank(st, others, ti)[0].key;
  }

  function chips(parent, label, items, cur, onPick) {
    var g = el("div", "chips"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    var arr = items.map(function (it) {
      var b = el("button", "chip", it[1]); b.type = "button"; b.dataset.v = it[0]; b.setAttribute("aria-pressed", it[0] === cur ? "true" : "false");
      b.addEventListener("click", function () { onPick(it[0]); });
      g.appendChild(b); return b;
    });
    parent.appendChild(g); return arr;
  }
  function setOn(arr, v) { arr.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === v ? "true" : "false"); }); }
  function curSpec() { return { ap: B.ap, dp: B.dp, line: B.line, tempo: B.tempo, wide: B.wide }; }

  function refreshFit() {
    var ev = SIM.evaluate(tacTeamFor(P.ti), tacTeamFor(tacOppOf(P.ti)), curSpec());
    B.fScore.textContent = String(ev.score); B.fTier.textContent = ev.tier;
    B.fCard.className = "fit " + (ev.score >= 75 ? "hi" : ev.score >= 58 ? "ok" : ev.score >= 42 ? "mid" : "lo");
    B.fSub.textContent = "עם כדור " + ev.att + "  ·  בלי כדור " + ev.def;
    B.fSum.textContent = ev.sum;
    B.fBar.style.transform = "scaleX(" + (ev.score / 100) + ")";
    B.fList.textContent = "";
    ev.items.forEach(function (x) {
      var li = el("li", x.ok ? "ok" : "no");
      li.appendChild(ic(x.ok ? "<path d='M5 12.5l4.5 4.5L19 7'/>" : "<path d='M6 6l12 12M18 6L6 18'/>"));
      li.appendChild(el("span", "", (x.side === "att" ? "עם כדור: " : "בלי כדור: ") + x.txt));
      B.fList.appendChild(li);
    });
    B.fTips.textContent = "";
    ev.tips.forEach(function (t) {
      var b = el("button", "tipbtn"); b.type = "button";
      b.appendChild(el("span", "", t.txt)); b.appendChild(el("em", "", "להחליף"));
      b.addEventListener("click", function () {
        if (t.kind === "att") { B.ap = t.key; setOn(B.chA, t.key); } else { B.dp = t.key; setOn(B.chD, t.key); }
        refreshDesc(); refreshFit();
      });
      B.fTips.appendChild(b);
    });
    B.fTips.hidden = !ev.tips.length;
  }
  function refreshDesc() { B.adesc.textContent = "עם כדור: " + SIM.AO[B.ap].d; B.ddesc.textContent = "בלי כדור: " + SIM.DO[B.dp].d; }
  function openBuilder(key) {
    var c = key ? tacCustoms.filter(function (x) { return x.k === key; })[0] : null, sp = c ? c.spec : null;
    B = { key: c ? c.k : null, ap: sp ? sp.ap : "counter", dp: sp ? sp.dp : "zone", line: sp ? sp.line || "mid" : "mid", tempo: sp ? sp.tempo || "norm" : "norm", wide: sp ? sp.wide || "norm" : "norm" };
    var body = P.bBody; body.textContent = "";
    var nl = el("label", "bl"); nl.appendChild(el("span", "bt", "שם הטקטיקה"));
    var ni = document.createElement("input"); ni.type = "text"; ni.maxLength = 30; ni.placeholder = "למשל: מתפרצות על המהיר"; ni.value = c ? c.name : "";
    nl.appendChild(ni); body.appendChild(nl); B.name = ni;
    var ga = el("div", "bg"); ga.appendChild(el("span", "bt", "עם כדור: איך תוקפים"));
    B.chA = chips(ga, "שיטת התקפה", SIM.AKEYS.map(function (k) { return [k, SIM.AO[k].n]; }), B.ap, function (v) { B.ap = v; setOn(B.chA, v); refreshDesc(); refreshFit(); });
    B.adesc = el("span", "bd"); ga.appendChild(B.adesc); body.appendChild(ga);
    var gd = el("div", "bg"); gd.appendChild(el("span", "bt", "בלי כדור: איך מגנים"));
    B.chD = chips(gd, "שיטת הגנה", SIM.DKEYS.map(function (k) { return [k, SIM.DO[k].n]; }), B.dp, function (v) { B.dp = v; setOn(B.chD, v); refreshDesc(); refreshFit(); });
    B.ddesc = el("span", "bd"); gd.appendChild(B.ddesc); body.appendChild(gd);
    var gp = el("div", "bg"); gp.appendChild(el("span", "bt", "כוונון"));
    var rowL = el("div", "br"); rowL.appendChild(el("span", "bn", "קו הגנה"));
    B.chL = chips(rowL, "קו הגנה", [["low", "נמוך"], ["mid", "אמצע"], ["high", "גבוה"]], B.line, function (v) { B.line = v; setOn(B.chL, v); refreshFit(); });
    var rowT = el("div", "br"); rowT.appendChild(el("span", "bn", "קצב"));
    B.chT = chips(rowT, "קצב", [["slow", "איטי"], ["norm", "רגיל"], ["fast", "מהיר"]], B.tempo, function (v) { B.tempo = v; setOn(B.chT, v); refreshFit(); });
    var rowW = el("div", "br"); rowW.appendChild(el("span", "bn", "רוחב"));
    B.chW = chips(rowW, "רוחב", [["narrow", "צר"], ["norm", "רגיל"], ["wide", "רחב"]], B.wide, function (v) { B.wide = v; setOn(B.chW, v); refreshFit(); });
    gp.appendChild(rowL); gp.appendChild(rowT); gp.appendChild(rowW); body.appendChild(gp);
    var fit = el("div", "fit"); B.fCard = fit; fit.setAttribute("aria-live", "polite");
    var f1e = el("div", "f1"); B.fScore = el("b", "fs"); var ft = el("span", "ft"); B.fTier = el("b", "ftier"); B.fSub = el("span", "fsub"); ft.appendChild(B.fTier); ft.appendChild(B.fSub);
    f1e.appendChild(B.fScore); f1e.appendChild(ft); fit.appendChild(f1e);
    var bar = el("div", "fbar"); B.fBar = el("i"); bar.appendChild(B.fBar); fit.appendChild(bar);
    B.fSum = el("p", "fsum"); fit.appendChild(B.fSum);
    B.fList = el("ul", "flist"); fit.appendChild(B.fList);
    B.fTips = el("div", "ftips"); fit.appendChild(B.fTips);
    fit.appendChild(el("p", "fnote", "הציון מחושב מהציונים של השחקנים שלכם מול " + TEAMS[tacOppOf(P.ti)].name + ". זה כלי לשיקול דעת ולא הבטחה לתוצאה."));
    body.appendChild(fit);
    var act = el("div", "bact");
    var save = el("button", "primary", "שמירה ובחירה"); save.type = "button"; save.addEventListener("click", saveBuilder); act.appendChild(save);
    if (c) { var del = el("button", "danger", "מחיקה"); del.type = "button"; del.addEventListener("click", function () { deleteCustom(c.k); }); act.appendChild(del); }
    body.appendChild(act);
    P.bTitle.textContent = c ? "עריכת טקטיקה" : "יצירת טקטיקה";
    refreshDesc(); refreshFit();
    P.build.hidden = false; P.build.scrollTop = 0; ni.focus({ preventScroll: true });
  }
  function closeBuilder() { P.build.hidden = true; B = null; var t = P.listBody.querySelector(".mk"); (t || P.close).focus({ preventScroll: true }); }
  function saveBuilder() {
    var spec = curSpec(), name = B.name.value.replace(/\s+/g, " ").trim().slice(0, 30);
    if (!name) { name = SIM.AO[spec.ap].n + " + " + SIM.DO[spec.dp].n; }
    var key;
    if (B.key) { key = B.key; SIM.addCustom(spec, name, key); tacCustoms.forEach(function (c) { if (c.k === key) { c.name = name; c.spec = spec; } }); tacRefreshCustom(key); }
    else { key = SIM.addCustom(spec, name); tacCustoms.push({ k: key, name: name, spec: spec }); }
    tacSaveCustoms(); closeBuilder(); apply(key);
  }
  function deleteCustom(key) {
    SIM.removeCustom(key); delete STYLES[key]; tacCustoms = tacCustoms.filter(function (c) { return c.k !== key; }); tacSaveCustoms();
    if (result.pick) { Object.keys(result.pick).forEach(function (t) { if (result.pick[t] === key) { delete result.pick[t]; } }); }
    closeBuilder(); var ti = P.ti; close(); renderResult(); open(ti);
  }

  function fillList() {
    var ti = P.ti, team = result.teams[ti], st = teamStats(team), others = [], i, oc = 0;
    for (i = 0; i < ATTRS.length; i++) { others.push(0); }
    result.teams.forEach(function (t, j) { if (j === ti) { return; } var os = teamStats(t); for (var a = 0; a < ATTRS.length; a++) { others[a] += os.attrs[a]; } oc++; });
    for (i = 0; i < ATTRS.length; i++) { others[i] = oc ? others[i] / oc : st.attrs[i]; }
    var rec = tacRank(st, others, ti), cur = curKey(ti), rank = {}, byKey = {};
    rec.forEach(function (r, n) { rank[r.key] = n + 1; byKey[r.key] = r; });
    P.listBody.textContent = "";
    function row(r, parent, tagTop) {
      var c = SIM.CAT[r.key], b = el("button", "simrow"); b.type = "button";
      if (r.key === cur) { b.setAttribute("aria-current", "true"); }
      var top = el("span", "sr-top");
      top.appendChild(el("b", "", c.n));
      if (tagTop) { top.appendChild(el("em", "tg key", tagTop)); }
      else if (rank[r.key] <= 3) { top.appendChild(el("em", "tg key", rank[r.key] === 1 ? "הכי מתאימה" : "מומלצת")); }
      if (c.isNew) { top.appendChild(el("em", "tg", "חדש")); }
      if (r.key === cur) { top.appendChild(el("em", "tg", "נבחרה")); }
      top.appendChild(el("span", "sr-fit", "התאמה " + r.fit + " · מקום " + rank[r.key] + " מתוך " + rec.length));
      b.appendChild(top);
      b.appendChild(el("span", "sr-why", tacWhyText(r.why, r.near)));
      b.appendChild(el("span", "sr-d", "עם כדור: " + SIM.DESC[r.key][0]));
      b.appendChild(el("span", "sr-d", "בלי כדור: " + SIM.DESC[r.key][1]));
      b.addEventListener("click", function () { apply(r.key); });
      var cell = el("div", "simrowc"); cell.appendChild(b); cell.appendChild(tacToggle(ti, r.key));
      parent.appendChild(cell);
    }
    var best = el("div", "simgrp"); best.appendChild(el("h3", "", "הכי מתאימה לסגל שלכם"));
    row(rec[0], best, "מומלצת לכם"); P.listBody.appendChild(best);
    var cust = el("div", "simgrp"), mk = el("button", "simrow mk"); mk.type = "button";
    var mt = el("span", "sr-top"); mt.appendChild(el("b", "", "יצירת טקטיקה משלכם")); mk.appendChild(mt);
    mk.appendChild(el("span", "sr-d", "בוחרים התקפה והגנה, והמשחק נותן ציון התאמה לפי הציונים של השחקנים שלכם"));
    mk.addEventListener("click", function () { openBuilder(null); });
    cust.appendChild(mk);
    tacCustoms.forEach(function (cu) {
      var fit = tacFitOf(ti, cu.k), cb = el("div", "simrowc");
      var b = el("button", "simrow"); b.type = "button";
      if (cu.k === cur) { b.setAttribute("aria-current", "true"); }
      var top = el("span", "sr-top"); top.appendChild(el("b", "", cu.name)); top.appendChild(el("em", "tg", "שלי"));
      if (fit) { top.appendChild(el("em", "tg key", "התאמה " + fit.score)); }
      b.appendChild(top);
      if (fit) { b.appendChild(el("span", "sr-why", fit.tier + ". " + fit.sum)); }
      b.appendChild(el("span", "sr-d", "עם כדור: " + SIM.DESC[cu.k][0]));
      b.appendChild(el("span", "sr-d", "בלי כדור: " + SIM.DESC[cu.k][1]));
      b.addEventListener("click", function () { apply(cu.k); });
      cb.appendChild(tacToggle(ti, cu.k));
      var eb = el("button", "simedit", "עריכה"); eb.type = "button"; eb.addEventListener("click", function () { openBuilder(cu.k); });
      cb.appendChild(b); cb.appendChild(eb); cust.appendChild(cb);
    });
    P.listBody.appendChild(cust);
    SIM.GROUPS.map(function (g) {
      var items = g.keys.map(function (k) { return byKey[k]; }).sort(function (x, y) { return y.score - x.score; });
      return { g: g, items: items, top: items[0].score };
    }).sort(function (x, y) { return y.top - x.top; }).forEach(function (o) {
      var sec = el("div", "simgrp"); sec.appendChild(el("h3", "", o.g.n + " (" + o.items.length + ")"));
      o.items.forEach(function (r) { row(r, sec); });
      P.listBody.appendChild(sec);
    });
  }
  function open(ti) {
    if (P) { close(); }
    tacLoad();
    var ov = el("div", "simov tacov"); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "בחירת טקטיקה");
    P = { ti: ti, ov: ov, prevFocus: document.activeElement };
    var bar = el("div", "simbar");
    var x = el("button", "simx"); x.type = "button"; x.setAttribute("aria-label", "סגירה"); x.appendChild(ic("<path d='M6 6l12 12M18 6L6 18'/>"));
    x.addEventListener("click", close); P.close = x; bar.appendChild(x);
    bar.appendChild(el("h2", "", "טקטיקה: " + TEAMS[ti].name));
    ov.appendChild(bar);
    var scr = el("div", "tacscroll"); P.scr = scr;
    P.listBody = el("div", "simrows"); scr.appendChild(P.listBody); ov.appendChild(scr);
    var bd = el("div", "simlist simbuild"); bd.hidden = true; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-label", "יצירת טקטיקה");
    var bh = el("div", "simbar"); var bx = el("button", "simx"); bx.type = "button"; bx.setAttribute("aria-label", "חזרה"); bx.appendChild(ic("<path d='M6 6l12 12M18 6L6 18'/>"));
    bx.addEventListener("click", closeBuilder); bh.appendChild(bx); P.bTitle = el("h2", "", "יצירת טקטיקה"); bh.appendChild(P.bTitle); bd.appendChild(bh);
    P.bBody = el("div", "simrows bbody"); bd.appendChild(P.bBody); P.build = bd; ov.appendChild(bd);
    document.body.appendChild(ov); document.body.classList.add("sim-open");
    fillList();
    P.onKey = function (e) { if (e.key === "Escape") { if (P.build && !P.build.hidden) { closeBuilder(); } else { close(); } } };
    document.addEventListener("keydown", P.onKey);
    var cur = P.listBody.querySelector("[aria-current]"); (cur || x).focus({ preventScroll: true });
  }
  function close() {
    if (!P) { return; }
    document.removeEventListener("keydown", P.onKey);
    P.ov.remove(); document.body.classList.remove("sim-open");
    var pf = P.prevFocus; P = null; B = null;
    if (pf && pf.focus && document.body.contains(pf)) { try { pf.focus({ preventScroll: true }); } catch (e) { console.log("focus failed"); } }
  }
  return { open: open, close: close, reset: reset, state: function () { return P; } };
})();
/* SIM:PICK END */

// ---- "in short": the tactic in two sentences and each player's part, for whoever skips the simulator ----
// per attack pattern: route to goal, job of the main man {A}, job of the feeder {B}, attributes that pick A and B
var SUM_AP = {
  build: ["בונים מאחור שלב שלב דרך {B}, ו{A} מקבל ליד הרחבה ובועט", "מקבל ליד הרחבה ובועט", "פותח את המשחק ומעביר קדימה", 3, 2],
  tri: ["מסירות קצרות במשולשים דרך {B} עד שנפתח חור, ואז {A} בועט", "מחפש את החור ובועט", "מרכז המשולשים, כל כדור עובר דרכו", 3, 2],
  counter: ["חוטפים, ו{B} שולח מהר כדור ארוך ל{A} שרץ לשער", "רץ קדימה ברגע שחוטפים ומסיים", "מסתכל קדימה ושולח את הכדור הארוך", 0, 2],
  wings: ["מוציאים את הכדור ל{A} בכנף, הוא מרים לרחבה ו{B} מסיים", "פותח את הכנף ומרים לרחבה", "נכנס לרחבה ומסיים", 0, 3],
  direct: ["כדור ארוך ל{A}, הוא מחזיק ומוריד, ו{B} רץ על הכדור ובועט", "מקבל את הכדור הארוך, מחזיק ומוריד", "רץ על הכדור השני ובועט", 6, 0],
  "long": ["{B} מסובב את ההגנה הצידה ומחזיר ל{A} לבעיטה מרחוק", "מחכה מחוץ לרחבה ובועט", "מושך את ההגנה הצידה ומחזיר", 3, 2],
  iso: ["{B} מפנה צד ומעביר ל{A} לאחד על אחד, ואז בעיטה או מסירה לחלל", "לוקח את המגן באחד על אחד", "מפנה לו צד ומגיש את הכדור", 4, 2],
  overload: ["מצטופפים בצד אחד, ואז {B} מעביר מהר ל{A} בצד הריק", "מחכה רחב בצד הריק ותוקף", "מעביר את הכדור מצד לצד", 0, 2],
  wall: ["{A} מוסר ל{B}, מקבל חזרה במגע אחד, עובר את המגן ובועט", "מוסר, רץ מעבר למגן ובועט", "הקיר: מחזיר במגע אחד", 4, 2],
  through: ["{B} מחכה לרגע ושולח כדור עומק ל{A} שרץ מאחורי ההגנה", "רץ מאחורי ההגנה ומסיים", "מוסר את כדור העומק", 0, 7],
  stepup: ["{A} עולה עם הכדור מאחור, מושך שחקן ומוסר ל{B} לסיום", "עולה עם הכדור מאחור ומושך שחקן", "מחכה למסירה ומסיים", 2, 3],
  decoy: ["{B} רץ בלי כדור ומושך מגן, ו{A} נכנס לחלל שנפתח ומסיים", "נכנס לחלל שנפתח ומסיים", "ריצת הסחה: לוקח את המגן איתו", 3, 0],
  pressWin: ["{A} לוחץ גבוה וחוטף קרוב לשער, ומיד מוסר ל{B} לבעיטה", "הראשון שלוחץ וחוטף", "מוכן לבעוט ברגע שחוטפים", 5, 3]
};
var SUM_DP = {
  press: "לוחצים גבוה ושניים סוגרים את המחזיק",
  counterpress: "ברגע שמאבדים, שלושה הקרובים סוגרים מיד על הכדור",
  block: "יורדים לבלוק צפוף ומחכים לטעות",
  zone: "כל אחד שומר על האזור שלו ולא רודף",
  funnel: "דוחפים את המחזיק לקו הצד ושם סוגרים",
  trap: "נותנים להם להיכנס לאמצע ושם סוגרים משלושה כיוונים",
  mark: "כל אחד צמוד לשחקן שלו",
  offside: "כל הקו עולה יחד וסוגר להם מקום",
  physical: "הקרוב ביותר נכנס חזק בגוף",
  libero: "אחד נשאר חופשי מאחורי ההגנה ומנקה",
  trigger: "מחכים למסירה לשחקן החלש שלהם, ואז כולם קופצים"
};
var SUM_ROLE = { DEF: "נשאר מאחור ושומר על השער", MID: "מחבר בין ההגנה להתקפה ונותן תמיכה", WNG: "פותח רוחב בצד וחוזר להגן", ST: "נשאר גבוה ומחכה לכדור בתוך הרחבה" };
// [attack, defence, index of A, index of B] - indexes into the starters, small enough to travel in the share link
function sumData(lu) {
  tacLoad();
  var spec = SIM.specOf(lu.tactic.style), ap = SUM_AP[spec.ap] ? spec.ap : "build", c = SUM_AP[ap];
  function best(attr, not) {
    var bi = -1, bv = -1;
    lu.starters.forEach(function (st, i) {
      var v = st.p.a[attr] + (st.role === "DEF" && ap !== "stepup" ? -1 : 0);
      if (i !== not && v > bv) { bv = v; bi = i; }
    });
    return bi < 0 ? not : bi;
  }
  var a = best(c[3], -1);
  return [ap, spec.dp, a, best(c[4], a)];
}
function sumBox(sm, form, gk, list) {
  var c = sm && SUM_AP[sm[0]], a = c && list[sm[2]], b = c && list[sm[3]];
  if (!a || !b) { return null; }
  var box = el("div", "tsum");
  box.appendChild(el("b", "tsum-h", "בקצרה"));
  box.appendChild(el("p", "", "הדרך לשער (" + form + "): " + c[0].replace("{A}", a[0]).replace("{B}", b[0]) + "."));
  box.appendChild(el("p", "", "בלי כדור: " + (SUM_DP[sm[1]] || SUM_DP.zone) + "."));
  var det = el("details"), ul = el("ul");
  det.appendChild(el("summary", "", "מה כל אחד עושה"));
  function row(name, job) { var li = el("li"); li.appendChild(el("b", "", name + ": ")); li.appendChild(document.createTextNode(job)); ul.appendChild(li); }
  row(gk, sm[0] === "counter" || sm[0] === "direct" ? "שוער, מוציא מהר כדור ארוך" : "שוער, מתחיל את ההתקפה במסירה בטוחה");
  list.forEach(function (p, i) { row(p[0], i === sm[2] ? c[1] : (i === sm[3] ? c[2] : SUM_ROLE[p[1]] || SUM_ROLE.MID)); });
  det.appendChild(ul); box.appendChild(det);
  return box;
}
