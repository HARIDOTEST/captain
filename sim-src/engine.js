/* SIM:ENGINE BEGIN - pure logic, no DOM. Deterministic given a seed and a fixed time step. */
var SIM = (function () {
  var DT = 1 / 60;
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function n01(v) { return clamp((v - 1) / 9, 0, 1); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function mk(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fmt(v) { return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1); }

  // ---- strategy catalogue: attack pattern + defence pattern + numbers ----
  // w = attribute weights (speed, defense, passing, shooting, dribble, stamina, strength, vision), used only for the recommendation
  var CAT = {
    possession: { n: "החזקת כדור", ap: "tri", dp: "counterpress", p: { r: 4, tempo: 0.8, hub: "pass" }, w: [0, 0, 0.4, 0, 0.2, 0, 0, 0.4] },
    counter: { n: "מתפרצות", ap: "counter", dp: "block", p: { line: -0.05 }, w: [0.45, 0.3, 0, 0.25, 0, 0, 0, 0] },
    press: { n: "לחץ גבוה", ap: "pressWin", dp: "press", p: { line: 0.1 }, w: [0.2, 0, 0, 0, 0, 0.5, 0.3, 0] },
    attack: { n: "התקפה ובעיטות", ap: "long", dp: "zone", p: { shooters: 2, line: 0.04 }, w: [0, 0, 0, 0.5, 0.3, 0, 0.2, 0] },
    defend: { n: "הגנה צפופה", ap: "direct", dp: "block", p: { line: -0.12, w: 0.72 }, w2: 0, w: [0, 0.5, 0, 0, 0, 0, 0.3, 0.2] },
    wings: { n: "משחק אגפים", ap: "wings", dp: "zone", p: { w: 1.1 }, w: [0.3, 0, 0.2, 0.2, 0.3, 0, 0, 0] },
    direct: { n: "כדור ישיר", ap: "direct", dp: "zone", p: { tempo: 1.1 }, w: [0.2, 0, 0, 0.3, 0, 0.15, 0.35, 0] },
    midfield: { n: "שליטה באמצע", ap: "tri", dp: "zone", p: { r: 3, tempo: 1, hub: "vis", w: 0.84 }, w: [0, 0, 0.3, 0, 0, 0.2, 0.2, 0.3] },
    manmark: { n: "שמירה צמודה", ap: "build", dp: "mark", p: {}, w: [0.25, 0.3, 0, 0, 0, 0.25, 0.2, 0] },
    longshot: { n: "בעיטות מרחוק", ap: "long", dp: "block", p: { shooters: 1, line: -0.02 }, w: [0, 0, 0.2, 0.6, 0, 0, 0, 0.2] },
    highline: { n: "קו גבוה", ap: "counter", dp: "offside", p: { tempo: 1.1, line: 0.14 }, w: [0.3, 0.3, 0, 0, 0, 0.15, 0, 0.25] },
    total: { n: "כדורגל טוטאלי", ap: "tri", dp: "press", p: { r: 3, swap: true, line: 0.06 }, w: [0.15, 0, 0.2, 0, 0.15, 0.25, 0, 0.25] },
    dribble1v1: { n: "קרבות אחד על אחד", ap: "iso", dp: "physical", p: {}, w: [0.25, 0, 0, 0.15, 0.45, 0, 0.15, 0] },
    midblock: { n: "בלוק אמצע", ap: "build", dp: "zone", p: { tempo: 0.9, line: -0.04, w: 0.8 }, w: [0, 0.25, 0.2, 0, 0, 0.25, 0.15, 0.15] },
    physical: { n: "משחק פיזי", ap: "direct", dp: "physical", p: {}, w: [0, 0.2, 0, 0.1, 0, 0.2, 0.5, 0] },
    buildup: { n: "בנייה מאחור", ap: "build", dp: "zone", p: {}, w: [0, 0.15, 0.4, 0, 0.15, 0, 0, 0.3] },
    star: { n: "סביב הכוכב", ap: "iso", dp: "zone", p: { star: true }, w: [0.1, 0, 0.1, 0.3, 0.3, 0, 0, 0.2] },
    playmaker: { n: "מספר 10 חופשי", ap: "through", dp: "zone", p: { w: 0.95 }, w: [0, 0, 0.3, 0.2, 0.2, 0, 0, 0.3] },
    targetman: { n: "חלוץ משענת", ap: "direct", dp: "block", p: { hold: 1.4, line: -0.04 }, w: [0, 0, 0.15, 0.2, 0, 0.1, 0.4, 0.15] },
    switchplay: { n: "פריסה לרוחב", ap: "overload", dp: "zone", p: { crowd: 0, w: 1.15 }, w: [0.2, 0, 0.3, 0, 0, 0.2, 0, 0.3] },
    counterpress: { n: "לחץ מיידי", ap: "counter", dp: "counterpress", p: { tempo: 1.15 }, w: [0.25, 0.15, 0, 0, 0, 0.35, 0.25, 0] },
    libero: { n: "ליברו חופשי", ap: "build", dp: "libero", p: {}, w: [0.25, 0.35, 0.2, 0, 0, 0, 0.1, 0.1] },
    funnel: { n: "הכוונה לקו", ap: "counter", dp: "funnel", p: { tempo: 1.0 }, w: [0.2, 0.3, 0, 0, 0, 0.25, 0, 0.25], isNew: true },
    trap: { n: "מלכודת באמצע", ap: "counter", dp: "trap", p: { tempo: 1.05 }, w: [0.1, 0.25, 0, 0, 0, 0.2, 0.2, 0.25], isNew: true },
    overload: { n: "עומס בצד והעברה לשני", ap: "overload", dp: "zone", p: { crowd: 1, w: 1.0 }, w: [0.1, 0, 0.35, 0, 0.2, 0.15, 0, 0.2], isNew: true },
    wall: { n: "קיר ופריצה", ap: "wall", dp: "zone", p: { line: 0.02 }, w: [0.1, 0, 0.4, 0, 0.25, 0, 0, 0.25], isNew: true },
    through: { n: "כדור עומק", ap: "through", dp: "trigger", p: {}, w: [0.3, 0, 0.3, 0.1, 0, 0, 0, 0.3], isNew: true },
    trigger: { n: "לחץ על טריגר", ap: "build", dp: "trigger", p: { tempo: 0.95 }, w: [0.3, 0.1, 0, 0, 0, 0.4, 0, 0.2], isNew: true },
    stepup: { n: "בלם עולה", ap: "stepup", dp: "zone", p: { line: 0.05 }, w: [0, 0.25, 0.3, 0, 0, 0, 0.2, 0.25], isNew: true },
    decoy: { n: "ריצות מסיחות", ap: "decoy", dp: "press", p: { line: 0.0, soft: true }, w: [0.3, 0, 0, 0.2, 0.2, 0, 0, 0.3], isNew: true }
  };
  var KEYS = ["possession", "counter", "press", "attack", "defend", "wings", "direct", "midfield", "manmark", "longshot", "highline", "total",
    "dribble1v1", "midblock", "physical", "buildup", "star", "playmaker", "targetman", "switchplay", "counterpress", "libero",
    "funnel", "trap", "overload", "wall", "through", "trigger", "stepup", "decoy"];
  // one short line each for what the strategy does with and without the ball
  var DESC = {
    possession: ["מסירות קצרות בסבלנות סביב השחקן המוסר הכי טוב", "אחרי איבוד כל הקרובים לוחצים מיד על הכדור"],
    counter: ["כדור ארוך מהיר לרץ המהיר ביותר ופיניש", "בלוק נמוך, חוטפים ורצים"],
    press: ["חוטפים גבוה ובועטים לפני שהם חוזרים", "קו גבוה ושני שחקנים סוגרים את הכדור"],
    attack: ["מושכים הגנה הצידה ובועטים מבחוץ", "קו אמצעי נע עם הכדור ומוציא מגן אחד"],
    defend: ["כדור קדימה ומחכים לשליחות", "בלוק נמוך וצפוף, קשה לעבור"],
    wings: ["הכדור לכנף, ריצת תמיכה, מרכוז לרחבה", "קו אזורי רחב שמגיב לצד של הכדור"],
    direct: ["כדור ארוך לחלוץ החזק, הורדה ובעיטה", "קו אזורי מסודר ומחכים לטעות"],
    midfield: ["משולשים באמצע ומסירה בין הקווים", "אמצע צפוף וצר, סוגרים את המרכז"],
    manmark: ["בנייה מסודרת מהשוער קדימה", "כל מגן צמוד לשחקן שלו לפי הפער"],
    longshot: ["מסתכמים בבעיטת עוצמה מחוץ לרחבה", "בלוק קרוב לשער וחוסמים בעיטות"],
    highline: ["יציאה מהירה לעומק", "כל הקו עולה יחד ותופס נבדל"],
    total: ["משולשים ומחליפים עמדות בין השחקנים", "לחץ בינוני של כל הקבוצה"],
    dribble1v1: ["מפנים צד ונותנים לדריבלן אחד על אחד", "קרבות גוף, הקרוב ביותר מתקל"],
    midblock: ["בונים לאט ולא מסתכנים", "בלוק צר באמצע"],
    physical: ["כדורים ישירים וקרבות גוף", "תיקולים חזקים בגוף"],
    buildup: ["מהשוער דרך הבלמים והאמצע", "קו אזורי רגוע"],
    star: ["נותנים לכוכב את הכדור ומפנים לו מקום", "מגנים אזורי ונותנים לו לשחק גבוה"],
    playmaker: ["כל כדור עובר דרך שחקן הראייה ומשם עומק", "קו אזורי עם מרחב לקשר"],
    targetman: ["כדור גבוה לחלוץ, מחזיק זמן ומוריד", "בלוק נמוך וגופני"],
    switchplay: ["מסובבים את הכדור ופותחים לרוחב", "קו אזורי רחב"],
    counterpress: ["יציאה מהירה אחרי חטיפה", "מיד אחרי איבוד שלושה שחקנים סוגרים את הכדור"],
    libero: ["בנייה עם שחקן חופשי שעולה", "ליברו מאחורי הקו מנקה כל כדור עומק"],
    funnel: ["חוטפים ובורחים", "דוחפים את המחזיק לקו הצד ושם סוגרים"],
    trap: ["חוטפים ובורחים", "סוגרים משולש על הכדור באמצע המגרש"],
    overload: ["מצטופפים בצד אחד ואז כדור אלכסוני לצד הרחוק", "קו אזורי רגוע"],
    wall: ["קירות: מסירה וריצה, וחוזרים עם כדור", "קו אזורי ובקשה לקבל גבוה"],
    through: ["מסירה חכמה בין הבלמים לריצה אלכסונית", "ממתינים באמצע ולוחצים רק כשיש טריגר"],
    trigger: ["בונים בסבלנות", "בלוק אמצעי שנוסע ללחץ רק אחרי מסירה אחורה או נגיעה כבדה"],
    stepup: ["הבלם עולה עם הכדור כשחקן נוסף", "קו אזורי גבוה יותר"],
    decoy: ["הכוכב רץ לצד ומושך שומר, הנכנס אחריו מקבל את החלל", "לחץ עדין וקבוע"]
  };

  // ---------------- world ----------------
  var ADV = { DEF: 0.22, MID: 0.32, WNG: 0.34, ST: 0.3, GK: 0.06 };
  var LAT = { DEF: 0.16, MID: 0.28, WNG: 0.1, ST: 0.2, GK: 0.1 };
  function toAbs(w, s, u, v) { return s === 0 ? [u * w.W, (1 - v) * w.L] : [(1 - u) * w.W, v * w.L]; }
  function toUV(w, s, x, y) { return s === 0 ? [x / w.W, 1 - y / w.L] : [1 - x / w.W, y / w.L]; }
  function dist(a, b) { return hyp(a.x - b.x, a.y - b.y); }
  function dxy(x1, y1, x2, y2) { return hyp(x1 - x2, y1 - y2); }

  function mkPlayer(w, s, idx, p, role, isGk, a, d) {
    var st = { spd: n01(p.a[0]), def: n01(p.a[1]), pass: n01(p.a[2]), shot: n01(p.a[3]), drib: n01(p.a[4]), stam: n01(p.a[5]), str: n01(p.a[6]), vis: n01(p.a[7]) };
    var q = {
      id: (s === 0 ? "m" : "o") + idx, side: s, name: p.name, role: role, gk: isGk, raw: p.a, s: st,
      b: { a: { u: a[0] / 100, v: 1 - a[1] / 100 }, d: { u: d[0] / 100, v: 1 - d[1] / 100 } },
      x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, sp: 0.78, stun: 0, face: s === 0 ? -1 : 1,
      vmax: 4.0 + 2.4 * st.spd, acc: 6 + 3.5 * st.spd
    };
    if (isGk) { q.vmax *= 0.85; }
    return q;
  }
  // formats: pitch grows with the number of players
  function pitchSize(f) { var L = Math.round(26 + 3.4 * f); return { L: L, W: Math.round(L * 0.72) }; }

  // cfg: { f, teams:[T0,T1], strat:[k0,k1], mode:"att"|"def"|"idleA"|"idleD", seed }
  // T: { name, color, ink, keeper:{p, a:[x,y], d:[x,y]}, starters:[{p, role, a:[x,y], d:[x,y]}] }  (x,y in percent, top = attack)
  function create(cfg) {
    var sz = pitchSize(cfg.f || 5);
    var w = { W: sz.W, L: sz.L, cfg: cfg, t: 0, players: [], byId: {}, side: [[], []], S: [], mm: [], marks: [], ev: null, done: false, doneT: 0,
      qi: 0, queue: [], beat: null, cap: null, snaps: [], mode: cfg.mode || "idleA", rnd: mk(cfg.seed || 1), trig: false, holder: null, tacks: 0,
      ball: { x: 0, y: 0, z: 0, owner: null, mode: "owned", ph: 0, fx: 0, fy: 0, tx: 0, ty: 0, k: 0, dur: 1, loft: false, kind: "" } };
    for (var s = 0; s < 2; s++) {
      var T = cfg.teams[s];
      var key = cfg.strat[s];
      var c = CAT[key] || CAT.buildup;
      w.S.push({ key: key, ap: c.ap, dp: c.dp, p: JSON.parse(JSON.stringify(c.p || {})), name: T.name });
      var g = mkPlayer(w, s, 0, T.keeper.p, "GK", true, T.keeper.a, T.keeper.d);
      w.players.push(g); w.side[s].push(g); w.byId[g.id] = g;
      for (var i = 0; i < T.starters.length; i++) {
        var q = T.starters[i];
        var pl = mkPlayer(w, s, i + 1, q.p, q.role, false, q.a, q.d);
        w.players.push(pl); w.side[s].push(pl); w.byId[pl.id] = pl;
      }
    }
    assignMarks(w, 0); assignMarks(w, 1);
    return w;
  }
  function outfield(list) { return list.filter(function (p) { return !p.gk; }); }

  // ---- marking: dangerous attackers get the defender who suits them, the distance depends on the gap ----
  function threat(p) { return (p.s.shot * 1.2 + p.s.drib + p.s.spd + p.s.pass * 0.8) / 4; }
  function matchScore(d, a) {
    return d.s.def * 1.3 + (a.s.spd > 0.5 ? d.s.spd : d.s.spd * 0.3) + d.s.str * (a.s.str > 0.5 ? 0.7 : 0.3) + (d.role === "DEF" ? 0.25 : 0);
  }
  function assignMarks(w, ds) {
    var atts = outfield(w.side[1 - ds]).slice().sort(function (x, y) { return threat(y) - threat(x); });
    var defs = outfield(w.side[ds]).slice();
    var pairs = [], free = [], used = {};
    atts.forEach(function (a) {
      var best = null, bs = -1e9;
      defs.forEach(function (d) {
        if (used[d.id]) { return; }
        var sc = matchScore(d, a);
        if (sc > bs) { bs = sc; best = d; }
      });
      if (!best) { free.push(a); return; }
      used[best.id] = true;
      var mode = "tight";
      if (a.s.spd - best.s.spd >= 0.2) { mode = "space"; }
      else if (a.s.drib - best.s.def >= 0.15) { mode = "cover"; }
      else if ((a.s.drib + a.s.pass) / 2 < 0.4) { mode = "press"; }
      pairs.push({ d: best, a: a, mode: mode, cover: null });
    });
    var spare = defs.filter(function (d) { return !used[d.id]; });
    pairs.forEach(function (pr) {
      if (pr.mode === "cover" && spare.length) { pr.cover = spare.shift(); }
    });
    w.mm[ds] = { pairs: pairs, free: free, spare: spare, of: {}, markerOf: {} };
    pairs.forEach(function (pr) { w.mm[ds].of[pr.d.id] = pr; w.mm[ds].markerOf[pr.a.id] = pr; });
  }
  function markerOf(w, a) { var pr = w.mm[1 - a.side].markerOf[a.id]; return pr ? pr.d : null; }
  // how much better is the attacker than the one marking him
  function edge(w, a) {
    var m = markerOf(w, a);
    if (!m) { return threat(a) + 0.35; }
    return threat(a) - (m.s.def * 0.6 + m.s.spd * 0.4);
  }

  // ---- shapes ----
  var SOFT = false; // calm start layout (idle and the opening moves): shapes keep clear of each other
  function shapeUV(p, phase, bu, bv, line, wf, ak) {
    var b = p.b[phase], r = p.role;
    var u = b.u + (bu - 0.5) * LAT[r];
    var v = b.v + (bv - 0.45) * ADV[r] * (ak || 1) + (r === "GK" ? 0 : line);
    u = 0.5 + (u - 0.5) * wf;
    return [clamp(u, 0.06, 0.94), clamp(v, r === "GK" ? 0.03 : 0.07, r === "GK" ? 0.4 : (phase === "d" ? (SOFT ? 0.58 : 0.78) : 0.88))];
  }
  function nearest(list, x, y, n) {
    return list.slice().sort(function (p, q) { return dxy(p.x, p.y, x, y) - dxy(q.x, q.y, x, y); }).slice(0, n);
  }
  function put(w, p, pt, sp) { p.tx = clamp(pt[0], 1, w.W - 1); p.ty = clamp(pt[1], 0.6, w.L - 0.6); if (sp) { p.sp = sp; } }
  function dirOwnGoal(w, ds) { var g = toAbs(w, ds, 0.5, 0); return g; }
  function unit(x, y) { var d = hyp(x, y) || 1; return [x / d, y / d]; }

  // calm start only: players on the same line keep a readable lateral gap instead of stacking in the middle
  function spreadLines(w, s) {
    var bands = {}, list = w.side[s].filter(function (p) { return !p.gk; });
    list.forEach(function (p) { var uv = toUV(w, s, p.tx, p.ty), k = Math.round(uv[1] / 0.1); (bands[k] = bands[k] || []).push({ p: p, u: uv[0], v: uv[1] }); });
    Object.keys(bands).forEach(function (k) {
      var g = bands[k], n = g.length; if (n < 2) { return; }
      g.sort(function (x, y) { return x.u - y.u; });
      var c = 0; g.forEach(function (x) { c += x.u / n; });
      var sp = Math.min(0.78 / (n - 1), Math.max(0.24, (g[n - 1].u - g[0].u) / (n - 1)));
      g.forEach(function (x, i) {
        var u = clamp(c + (i - (n - 1) / 2) * sp, 0.08, 0.92), pt = toAbs(w, s, u, x.v);
        x.p.tx = clamp(pt[0], 1, w.W - 1); x.p.ty = clamp(pt[1], 0.6, w.L - 0.6);
      });
    });
  }
  var RF = { DEF: 0.8, MID: 1, WNG: 1, ST: 0.7, GK: 0 }, VFLOOR = { DEF: 0.24, MID: 0.34, WNG: 0.4, ST: 0.46, GK: 0 };
  function defaults(w) {
    var as = w.att, ds = 1 - as, bx = w.ball.x, by = w.ball.y, i;
    var bua = toUV(w, as, bx, by), bud = toUV(w, ds, bx, by);
    var tempo = clamp((w.S[as].p.tempo || 1), 0.6, 1.3), adv = w.adv || 0;
    SOFT = !!(w.idle || (w.beat && w.beat.intro));
    var dak = SOFT ? 1.15 : 1.5;
    // defenders first: the block follows the ball (and its own strategy shape)
    var prm = w.S[ds].p, line = prm.line || 0, wf = prm.w || 1;
    var defs = w.side[ds];
    for (i = 0; i < defs.length; i++) {
      var d = defs[i];
      var duv = shapeUV(d, "d", bud[0], bud[1], line * 2.3, wf, dak);
      put(w, d, toAbs(w, ds, duv[0], duv[1]), 0.78);
    }
    var dpf = DPF[w.S[ds].dp];
    if (dpf) { dpf(w, ds, prm, bud); }
    if (w.S[ds].dp !== "mark" && !w.idle) { softMarks(w, ds); }
    var dmin = 9, dmax = 0, uvd;
    if (SOFT) {
      // calm start: with the ball far away the block holds a sensible depth, and never spreads past the half line
      var need = 0.1 + 0.22 * clamp(bud[1], 0, 1);
      for (i = 0; i < defs.length; i++) { if (!defs[i].gk) { uvd = toUV(w, ds, defs[i].tx, defs[i].ty); if (uvd[1] < dmin) { dmin = uvd[1]; } } }
      var up = dmin < need ? need - dmin : 0, a0 = dmin + up, b0 = 0, vv = [];
      for (i = 0; i < defs.length; i++) { if (!defs[i].gk) { uvd = toUV(w, ds, defs[i].tx, defs[i].ty); if (uvd[1] + up > b0) { b0 = uvd[1] + up; } } }
      // squeeze the depth of the block (keeping its order and spacing) instead of flattening it into one line
      var hi = 0.52, lo = Math.min(a0, hi - 0.14), k0 = b0 > hi ? (hi - lo) / Math.max(0.01, b0 - a0) : 1;
      for (i = 0; i < defs.length; i++) {
        if (defs[i].gk) { continue; }
        uvd = toUV(w, ds, defs[i].tx, defs[i].ty);
        var nv = b0 > hi ? lo + (uvd[1] + up - a0) * k0 : uvd[1] + up;
        var pp = toAbs(w, ds, uvd[0], nv);
        defs[i].tx = clamp(pp[0], 1, w.W - 1); defs[i].ty = clamp(pp[1], 0.6, w.L - 0.6);
      }
      dmax = 0;
      for (i = 0; i < defs.length; i++) { if (!defs[i].gk) { uvd = toUV(w, ds, defs[i].tx, defs[i].ty); if (uvd[1] > dmax) { dmax = uvd[1]; } } }
    }
    // attackers: structure steps up as the build-up starts (adv), but never runs far ahead of the ball
    var auv = [], maxV = 0;
    for (i = 0; i < w.side[as].length; i++) {
      var p = w.side[as][i];
      var uv = shapeUV(p, "a", bua[0], bua[1], 0, 1);
      if (!p.gk) { uv[1] = clamp(uv[1] + adv * RF[p.role], 0.07, 0.88); if (uv[1] > maxV) { maxV = uv[1]; } }
      auv.push(uv);
    }
    var cap = clamp(bua[1] + 0.45 + adv, 0.5, 0.9);
    // calm start: the front line stays behind the most advanced opponent, so the two teams never sit on top of each other
    if (SOFT) { cap = Math.min(cap, Math.max(0.3, 1 - dmax - 0.06)); }
    var shiftA = Math.max(0, maxV - cap);
    for (i = 0; i < w.side[as].length; i++) {
      var pa = w.side[as][i], ua = auv[i], fl = Math.min(VFLOOR[pa.role] || 0.07, cap - 0.02);
      if (pa.gk && SOFT) { ua = [ua[0], Math.min(ua[1], 0.1)]; }
      put(w, pa, toAbs(w, as, ua[0], pa.gk ? ua[1] : Math.max(fl, ua[1] - shiftA)), clamp(0.74 * tempo, 0.55, 1));
    }
    if (SOFT) { spreadLines(w, as); spreadLines(w, ds); }
  }
  // the two most dangerous attackers always get their matched defender: far from the fast one, with cover for the dribbler, tight on the technically weak
  function softMarks(w, ds) {
    var mm = w.mm[ds]; if (!mm) { return; }
    var ranked = mm.pairs.slice().sort(function (x, y) { return threat(y.a) - threat(x.a); }).slice(0, 2);
    ranked.forEach(function (pr) {
      if (w.ball.owner === pr.a) { return; }
      var gap = pr.mode === "space" ? 4.4 : (pr.mode === "press" ? 2.3 : (pr.mode === "cover" ? 2.3 : 2.0));
      var tp = goalSide(w, ds, pr.a.x, pr.a.y, gap);
      pr.d.tx = pr.d.tx * 0.4 + tp[0] * 0.6; pr.d.ty = pr.d.ty * 0.4 + tp[1] * 0.6;
      if (pr.cover) { var cp = goalSide(w, ds, pr.d.tx, pr.d.ty, 5); pr.cover.tx = pr.cover.tx * 0.5 + cp[0] * 0.5; pr.cover.ty = pr.cover.ty * 0.5 + cp[1] * 0.5; }
    });
  }

  var DPF = {};
  function pressers(w, ds, n) { return nearest(outfield(w.side[ds]), w.ball.x, w.ball.y, n); }
  function goalSide(w, ds, x, y, d) { // a point d metres from (x,y) towards the defenders' own goal
    var g = dirOwnGoal(w, ds), u = unit(g[0] - x, g[1] - y);
    return [x + u[0] * d, y + u[1] * d];
  }
  DPF.press = function (w, ds, prm) {
    var np = pressers(w, ds, 2), b = w.ball;
    var soft = prm.soft ? 0.82 : 1;
    if (np[0]) { put(w, np[0], goalSide(w, ds, b.x, b.y, 2.4), soft); }
    if (np[1]) {
      var others = outfield(w.side[1 - ds]).filter(function (a) { return !w.ball.owner || a.id !== w.ball.owner.id; });
      var na = nearest(others, b.x, b.y, 1)[0];
      if (na) { put(w, np[1], [b.x + (na.x - b.x) * 0.45, b.y + (na.y - b.y) * 0.45], soft); }
    }
  };
  DPF.counterpress = function (w, ds) {
    var np = pressers(w, ds, 3), b = w.ball, i;
    var base = ds === 0 ? -Math.PI / 2 : Math.PI / 2;
    for (i = 0; i < np.length; i++) {
      var ang = base + (i - 1) * 1.25;
      put(w, np[i], [b.x + Math.cos(ang) * 2.5, b.y + Math.sin(ang) * 2.5], 1);
    }
  };
  DPF.block = function (w, ds, prm) {
    var defs = w.side[ds], i, g = dirOwnGoal(w, ds);
    for (i = 0; i < defs.length; i++) {
      var d = defs[i];
      if (d.gk) { continue; }
      put(w, d, [0.5 * w.W + (d.tx - 0.5 * w.W) * (prm.w ? 1 : 0.8), g[1] + (d.ty - g[1]) * 0.8]);
    }
    var nd = pressers(w, ds, 1)[0];
    if (nd && dxy(nd.x, nd.y, w.ball.x, w.ball.y) < 14) { put(w, nd, goalSide(w, ds, w.ball.x, w.ball.y, 3.4), 0.9); }
  };
  DPF.zone = function (w, ds) {
    var nd = pressers(w, ds, 1)[0];
    if (nd && dxy(nd.x, nd.y, w.ball.x, w.ball.y) < 10) { put(w, nd, goalSide(w, ds, w.ball.x, w.ball.y, 3.2), 0.92); }
  };
  DPF.funnel = function (w, ds) {
    var b = w.ball, np = pressers(w, ds, 2);
    var side = b.x < w.W / 2 ? -1 : 1, inward = -side;
    if (np[0]) { put(w, np[0], [b.x + inward * 2.3, goalSide(w, ds, b.x, b.y, 1.2)[1]], 0.95); }
    if (np[1]) { put(w, np[1], [w.W / 2 + side * (w.W / 2 - 3.6), goalSide(w, ds, b.x, b.y, 6)[1]], 0.9); }
  };
  DPF.trap = function (w, ds) {
    var b = w.ball, bud = toUV(w, ds, b.x, b.y);
    if (bud[1] < 0.28 || bud[1] > 0.78) { DPF.zone(w, ds); return; }
    var np = pressers(w, ds, 3), i;
    var fwd = ds === 0 ? -1 : 1;
    var offs = [[-4.2, 0.4 * fwd * 4], [4.2, 0.4 * fwd * 4], [0, -fwd * 4.2]];
    for (i = 0; i < np.length; i++) { put(w, np[i], [b.x + offs[i][0], b.y + offs[i][1]], 0.95); }
  };
  DPF.mark = function (w, ds) {
    var pr = w.mm[ds].pairs, i, g = dirOwnGoal(w, ds);
    for (i = 0; i < pr.length; i++) {
      var q = pr[i], a = q.a, d = q.d;
      var dist0 = q.mode === "space" ? 4.6 : (q.mode === "press" ? 2.3 : (q.mode === "cover" ? 2.2 : 2.0));
      put(w, d, goalSide(w, ds, a.x, a.y, dist0), q.mode === "press" ? 1 : 0.9);
      if (q.cover) { put(w, q.cover, goalSide(w, ds, d.x === undefined ? a.x : a.x, a.y, 7), 0.85); }
    }
    w.mm[ds].spare.forEach(function (sp) { if (!sp.coverFor) { put(w, sp, toAbs(w, ds, 0.5, 0.2), 0.8); } });
  };
  DPF.offside = function (w, ds) {
    var defs = outfield(w.side[ds]), bud = toUV(w, ds, w.ball.x, w.ball.y);
    var lv = clamp(0.5 + (bud[1] - 0.5) * 0.3, 0.4, 0.58), i;
    for (i = 0; i < defs.length; i++) {
      var d = defs[i];
      if (d.role === "DEF") { put(w, d, toAbs(w, ds, toUV(w, ds, d.tx, d.ty)[0], lv), 0.9); }
      else if (d.role === "MID") { put(w, d, toAbs(w, ds, toUV(w, ds, d.tx, d.ty)[0], lv + 0.12), 0.9); }
    }
  };
  DPF.physical = function (w, ds) {
    var nd = pressers(w, ds, 1)[0];
    if (nd && dxy(nd.x, nd.y, w.ball.x, w.ball.y) < 12) { put(w, nd, goalSide(w, ds, w.ball.x, w.ball.y, 2.3), 1); }
  };
  DPF.libero = function (w, ds) {
    var defs = outfield(w.side[ds]).filter(function (d) { return d.role === "DEF"; });
    if (!defs.length) { defs = outfield(w.side[ds]); }
    var sw = defs.slice().sort(function (p, q) { return q.s.def - p.s.def; })[0];
    if (!sw) { return; }
    var bud = toUV(w, ds, w.ball.x, w.ball.y);
    put(w, sw, toAbs(w, ds, clamp(0.5 + (bud[0] - 0.5) * 0.4, 0.3, 0.7), 0.15), 0.9);
    defs.forEach(function (d) { if (d !== sw) { var uv = toUV(w, ds, d.tx, d.ty); put(w, d, toAbs(w, ds, uv[0], clamp(uv[1], 0.26, 0.4))); } });
  };
  DPF.trigger = function (w, ds) {
    if (w.trig) { DPF.press(w, ds, {}); DPF.counterpress(w, ds); return; }
    var nd = pressers(w, ds, 1)[0];
    if (nd && dxy(nd.x, nd.y, w.ball.x, w.ball.y) < 6) { put(w, nd, goalSide(w, ds, w.ball.x, w.ball.y, 4.5), 0.85); }
  };

  // ---------------- runtime: movement, ball, beats ----------------
  var AN = ["מהירות", "הגנה", "מסירות", "בעיטה", "כדרור", "סיבולת", "כוח פיזי", "ראיית משחק"];
  function nm(p) { return p.name; }
  function topAttr(p, idx) { var bi = idx[0]; idx.forEach(function (i) { if (p.raw[i] > p.raw[bi]) { bi = i; } }); return AN[bi]; }
  function rp(w, f) { return typeof f === "function" ? f(w) : f; }
  function U(w, s, u, v) { return toAbs(w, s, u, v); }
  function goalPt(w, s, off) { // the goal that side s attacks
    var y = s === 0 ? 0 : w.L;
    return [w.W / 2 + (off || 0), y];
  }
  function giveBall(w, p) {
    var b = w.ball; b.owner = p; b.mode = "owned"; b.z = 0; b.to = null; w.holder = p;
    if (p.side !== w.att) { w.att = p.side; w.trig = false; assignMarks(w, 1 - w.att); }
  }
  function nearestTo(list, x, y, skip) {
    var best = null, bd = 1e9;
    list.forEach(function (p) { if (skip && skip.indexOf(p) >= 0) { return; } var d = dxy(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function maxBy(list, f, skip) {
    var best = null, bv = -1e9;
    list.forEach(function (p) { if (skip && skip.indexOf(p) >= 0) { return; } var v = f(p); if (v > bv) { bv = v; best = p; } });
    return best;
  }
  function oth(w, p) { return outfield(w.side[p.side]).filter(function (q) { return q !== p; }); }

  function resetRuns(w) { w.runs = []; }
  function addRun(w, p, pt) { w.runs.push({ id: p.id, x0: p.x, y0: p.y, x1: pt[0], y1: pt[1] }); }

  function movePlayers(w, dt) {
    var i, j, P = w.players;
    for (i = 0; i < P.length; i++) {
      var p = P[i];
      var dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy);
      var vm = p.vmax * p.sp * (p.stun > 0 ? 0.35 : 1);
      var sp = d < 0.04 ? 0 : Math.min(vm, Math.sqrt(2 * p.acc * 0.8 * d));
      var wx = d > 0 ? dx / d * sp : 0, wy = d > 0 ? dy / d * sp : 0;
      var ax = wx - p.vx, ay = wy - p.vy, am = hyp(ax, ay), lim = p.acc * dt * (sp < hyp(p.vx, p.vy) ? 1.5 : 1);
      if (am > lim) { ax = ax / am * lim; ay = ay / am * lim; }
      p.vx += ax; p.vy += ay;
      if (p.stun > 0) { p.stun -= dt; }
    }
    for (i = 0; i < P.length; i++) {
      for (j = i + 1; j < P.length; j++) {
        var a = P[i], b = P[j], ddx = b.x - a.x, ddy = b.y - a.y, dd = hyp(ddx, ddy), R = SOFT ? 3.2 : 2.05;
        if (dd < R) {
          if (dd < 0.01) { ddx = 0.01 * (i + 1); ddy = 0.01; dd = hyp(ddx, ddy); }
          var push = (R - dd) / R * 7.5 * dt, ux = ddx / dd, uy = ddy / dd;
          var ma = a.gk ? 0.5 : 1, mb = b.gk ? 0.5 : 1;
          var wa = w.ball.owner === a ? 0.6 : 1, wb = w.ball.owner === b ? 0.6 : 1;
          a.vx -= ux * push * 6 * ma * wa; a.vy -= uy * push * 6 * ma * wa;
          b.vx += ux * push * 6 * mb * wb; b.vy += uy * push * 6 * mb * wb;
        }
      }
    }
    for (i = 0; i < P.length; i++) {
      var q = P[i], spd = hyp(q.vx, q.vy);
      q.x = clamp(q.x + q.vx * dt, 0.8, w.W - 0.8); q.y = clamp(q.y + q.vy * dt, 0.8, w.L - 0.8);
      if (spd > 0.8) { var k = Math.min(1, dt * 9); q.fx = (q.fx || 0) + (q.vx / spd - (q.fx || 0)) * k; q.fy = (q.fy || 0) + (q.vy / spd - (q.fy || 0)) * k; }
      else if (q.fx === undefined) { q.fx = 0; q.fy = q.side === 0 ? -1 : 1; }
      q.run = (q.run || 0) + spd * dt;
    }
  }

  function updateBall(w, dt) {
    var b = w.ball;
    if (b.mode === "owned" && b.owner) {
      var o = b.owner, fl = hyp(o.fx || 0, o.fy || 0) || 1, sp = hyp(o.vx, o.vy);
      var off = 0.66 + (sp > 1 ? 0.1 * Math.sin(o.run * 2.6) : 0);
      b.x = o.x + (o.fx || 0) / fl * off; b.y = o.y + (o.fy || 0) / fl * off; b.z = 0;
    } else if (b.mode === "fly") {
      if (b.to && !b.free) { b.tx = b.to.x + b.to.vx * 0.25; b.ty = b.to.y + b.to.vy * 0.25; }
      if (b.k < 1) { b.k = Math.min(1, b.k + dt / b.dur); }
      var e = b.k; // linear speed (a ball does not accelerate in flight)
      b.x = b.fx + (b.tx - b.fx) * e; b.y = b.fy + (b.ty - b.fy) * e;
      b.z = b.loft ? 4 * (b.arc || 1.6) * e * (1 - e) : 0;
      if (b.k >= 1) {
        var tgt = b.to; b.z = 0;
        if (b.kind === "shot") { b.mode = b.endMode || "net"; b.vx = 0; b.vy = 0; b.sk = 0; return; }
        if (tgt && dxy(tgt.x, tgt.y, b.x, b.y) < 2.2) { giveBall(w, tgt); b.kind = ""; b.pick = null; }
        else {
          b.mode = "loose"; b.pick = tgt || null;
          var dd = hyp(b.tx - b.fx, b.ty - b.fy) || 1, sp0 = (dd / b.dur) * (tgt ? 0.12 : 0.3);
          b.vx = (b.tx - b.fx) / dd * sp0; b.vy = (b.ty - b.fy) / dd * sp0;
        }
      }
    } else if (b.mode === "loose") {
      b.x += b.vx * dt; b.y += b.vy * dt;
      var dec = Math.max(0, 1 - 2.4 * dt); b.vx *= dec; b.vy *= dec;
      if (b.pick) { b.pick.tx = b.x; b.pick.ty = b.y; b.pick.sp = 1; }
      if (b.pick && dxy(b.pick.x, b.pick.y, b.x, b.y) < 2.2) { var pk = b.pick; b.pick = null; giveBall(w, pk); b.kind = ""; return; }
      b.x = clamp(b.x, -5, w.W + 5); b.y = clamp(b.y, -6, w.L + 6);
    } else if (b.mode === "net") {
      b.sk = (b.sk || 0) + dt; // ball settles inside the net
      var gy = b.ty < w.L / 2 ? 0 : w.L, dir = gy === 0 ? -1 : 1, cur = Math.abs(b.y - gy);
      b.y = gy + dir * Math.min(1.05, cur + 0.4 * dt);
      b.z = 0;
    }
  }

  // ---- passing and shooting primitives ----
  function startPass(w, from, to, o) {
    o = o || {};
    var b = w.ball, pt = o.pt || [to.x, to.y];
    b.mode = "fly"; b.owner = null; b.fx = b.x; b.fy = b.y; b.tx = pt[0]; b.ty = pt[1];
    var d = dxy(b.fx, b.fy, b.tx, b.ty);
    var spd = (10 + 6 * from.s.pass) * (o.fast ? 1.18 : 1) * (o.loft ? 1.08 : 1);
    b.dur = Math.max(0.4, d / spd); b.k = 0; b.loft = !!o.loft; b.arc = o.arc || (o.loft ? 1.8 : 0); b.kind = "pass";
    b.to = o.free ? (o.catcher || null) : to; b.free = !!o.free; b.wait = 0;
    w.paths.push({ x0: b.fx, y0: b.fy, x1: pt[0], y1: pt[1], t: w.t, kind: o.loft ? "loft" : "pass", s: from.side });
    if (w.paths.length > 4) { w.paths.shift(); }
    w.lastFrom = from;
    (w.plog = w.plog || []).push({ f: from, loft: !!o.loft, fast: !!o.fast, free: !!o.free });
  }
  function startShot(w, p, tx, ty, o) {
    o = o || {};
    var b = w.ball;
    w.shooter = p; b.mode = "fly"; b.owner = null; b.fx = b.x; b.fy = b.y; b.tx = tx; b.ty = ty; b.to = null; b.free = true;
    var d = dxy(b.fx, b.fy, tx, ty);
    b.dur = Math.max(0.35, d / (15 + 8 * p.s.shot)); b.k = 0; b.loft = !!o.loft; b.arc = o.arc || 1.2; b.kind = "shot"; b.endMode = o.end || "net";
    w.paths.push({ x0: b.fx, y0: b.fy, x1: tx, y1: ty, t: w.t, kind: "shot", s: p.side });
    if (w.paths.length > 4) { w.paths.shift(); }
  }
  function setEv(w, type, txt, x, y) { w.ev = { type: type, txt: txt, x: x, y: y, t: w.t }; }

  // ---- beat builders ----
  // every step is function(w) -> beat or null; a beat = { txt, why, max, start, tick(w) -> done }
  function applyRuns(w, rr) {
    rr.forEach(function (r) { r.p.tx = clamp(r.pt[0], 1, w.W - 1); r.p.ty = clamp(r.pt[1], 0.8, w.L - 0.8); r.p.sp = r.sp || 0.95; });
  }
  function prepRuns(w, defs) {
    var out = [];
    if (typeof defs === "function") { defs = defs(w); }
    (defs || []).forEach(function (d) {
      var p = typeof d[0] === "function" ? d[0](w) : d[0];
      if (!p) { return; }
      var pt = rp(w, d[1]);
      if (!pt) { return; }
      out.push({ p: p, pt: pt, sp: d[2] });
      if (dxy(p.x, p.y, pt[0], pt[1]) > 3) { addRun(w, p, pt); }
    });
    return out;
  }
  function T(w) { return w.att; }

  function sCarry(ptf, text, o) {
    o = o || {};
    return function (w) {
      var p = w.ball.owner; if (!p || p.gk) { return null; }
      var b = { max: 7, done: false };
      b.start = function (w) {
        resetRuns(w); b.pt = rp(w, ptf); b.rr = prepRuns(w, o.runs);
        b.max = Math.max(7, dxy(p.x, p.y, b.pt[0], b.pt[1]) / (p.vmax * (o.sp || 0.86) * 0.5) + 2);
        var t = text(w, p); b.txt = t[0]; b.why = t[1];
        if (o.avoid) { b.cut = o.avoid(w, p, b.pt); }
      };
      b.tick = function (w) {
        var pt = b.pt, sp = o.sp || (0.86 + 0.1 * p.s.drib);
        if (b.cut) { b.cut(w, b); }
        p.tx = pt[0]; p.ty = pt[1]; p.sp = sp;
        applyRuns(w, b.rr);
        if (o.on) { o.on(w, b, p); }
        return dxy(p.x, p.y, pt[0], pt[1]) < 1.1;
      };
      return b;
    };
  }
  function sHold(sec, text, o) {
    o = o || {};
    return function (w) {
      var p = w.ball.owner;
      var b = { max: sec };
      b.start = function (w) { resetRuns(w); var t = text(w, p); b.txt = t[0]; b.why = t[1]; b.rr = prepRuns(w, o.runs); };
      b.tick = function (w) { if (p) { p.tx = p.x; p.ty = p.y; p.sp = 0.3; if (o.face) { var f = rp(w, o.face); p.fx = (f[0] - p.x) / 10; p.fy = (f[1] - p.y) / 10; } } applyRuns(w, b.rr); if (o.on) { o.on(w, b, p); } return b.t >= sec; };
      return b;
    };
  }
  // toF(w, from) -> receiver. o: thru(w,from,to)->pt, loft, fast, go(w,from)->pt, runs, text(w,from,to)->[txt,why]
  function sPass(toF, text, o) {
    o = o || {};
    return function (w) {
      var from = w.ball.owner; if (!from) { return null; }
      var to = toF(w, from); if (!to || to === from) { return null; }
      var b = { max: 6, sent: false };
      b.start = function (w) {
        resetRuns(w); var t = text(w, from, to); b.txt = t[0]; b.why = t[1];
        b.pt = o.thru ? o.thru(w, from, to) : null; b.rr = prepRuns(w, o.runs);
        if (b.pt) { addRun(w, to, b.pt); }
        b.wind = o.wind !== undefined ? o.wind : 0.24;
      };
      b.tick = function (w) {
        if (!b.sent) {
          from.tx = from.x; from.ty = from.y; from.sp = 0.3;
          from.fx = (to.x - from.x) / 12; from.fy = (to.y - from.y) / 12;
          if (b.pt) { to.tx = b.pt[0]; to.ty = b.pt[1]; to.sp = 1; }
          applyRuns(w, b.rr);
          if (b.t >= b.wind) {
            b.sent = true;
            startPass(w, from, to, { pt: b.pt || null, free: !!b.pt, catcher: to, loft: o.loft, fast: o.fast, arc: o.arc });
            if (b.pt) { w.ball.to = to; w.ball.free = true; }
          }
          return false;
        }
        applyRuns(w, b.rr);
        if (b.pt) { to.tx = b.pt[0]; to.ty = b.pt[1]; to.sp = 1; }
        else { to.tx = to.x + (from.x - to.x) * 0.012; to.ty = to.y + (from.y - to.y) * 0.012; to.sp = 0.55; }
        if (o.go && !b.goPt) { b.goPt = o.go(w, from); }
        if (b.goPt) { from.tx = b.goPt[0]; from.ty = b.goPt[1]; from.sp = 1; addRunOnce(w, from, b.goPt, b); }
        return w.ball.mode === "owned" && w.ball.owner === to;
      };
      return b;
    };
  }
  function addRunOnce(w, p, pt, b) { if (!b.ra) { b.ra = true; addRun(w, p, pt); } }

  function postFor(w, s, off) { return goalPt(w, s, off); }
  // shoot at goal. o.out: "goal" | "miss" | "block"
  function sShot(text, o) {
    return function (w) {
      var p0 = w.ball.owner; if (!p0 || p0.gk) { return null; }
      return sShotCore(text, typeof o === "function" ? o(w, p0) : (o || {}))(w);
    };
  }
  function sShotCore(text, o) {
    return function (w) {
      var p = w.ball.owner; if (!p) { return null; }
      var b = { max: 5, sent: false };
      b.start = function (w) {
        resetRuns(w); var t = text(w, p); b.txt = t[0]; b.why = t[1];
        var s = p.side, gk = w.side[1 - s][0];
        var side = (gk.x < w.W / 2 ? 1 : -1);
        b.side = o.far ? (p.x < w.W / 2 ? 1 : -1) : side;
        b.aim = o.aim !== undefined ? o.aim : b.side * (1.2 + 0.4 * p.s.shot);
        b.rr = prepRuns(w, o.runs);
      };
      b.tick = function (w) {
        var s = p.side, gk = w.side[1 - s][0];
        if (!b.sent) {
          p.tx = p.x; p.ty = p.y; p.sp = 0.25;
          var g = goalPt(w, s, 0); p.fx = (g[0] - p.x) / 12; p.fy = (g[1] - p.y) / 12;
          applyRuns(w, b.rr);
          if (o.blocker) { var gg = goalPt(w, s, 0), uu = unit(gg[0] - p.x, gg[1] - p.y); o.blocker.tx = p.x + uu[0] * 2.3; o.blocker.ty = p.y + uu[1] * 2.3; o.blocker.sp = 1; }
          if (b.t >= 0.28) {
            b.sent = true;
            var dir = s === 0 ? -1 : 1, gy = s === 0 ? 0 : w.L;
            if (o.out === "miss") {
              var off = (o.missSide || b.side) * (3.4 + 1.2 * (1 - p.s.shot)); b.gkX = w.W / 2 + b.side * 1.2;
              startShot(w, p, w.W / 2 + off, gy + dir * 3.2, { end: "loose", arc: 1.5, loft: !!o.loft });
            } else if (o.out === "save") {
              var ax = clamp(gk.x + (gk.x < w.W / 2 ? 0.7 : -0.7), w.W / 2 - 2, w.W / 2 + 2);
              startShot(w, p, ax, gy - dir * 0.9, { end: "loose", arc: 0.8 }); w.ball.pick = gk; b.gkX = ax;
            } else if (o.out === "block" && o.blocker) {
              var bl = o.blocker, bx = bl.x, by = bl.y;
              startShot(w, p, bx, by, { end: "loose", arc: 0.6 }); w.ball.to = null; b.gkX = w.W / 2;
            } else {
              startShot(w, p, w.W / 2 + b.aim, gy + dir * 0.9, { end: "net", arc: 1.1, loft: !!o.loft });
              b.gkX = w.W / 2 - b.aim * 0.35;
            }
          }
          return false;
        }
        if (!gk.gk) { return true; }
        gk.tx = clamp(b.gkX, w.W / 2 - 2.3, w.W / 2 + 2.3); gk.ty = gk.y; gk.sp = 1;
        applyRuns(w, b.rr);
        if (o.out === "block" && o.blocker) {
          var bl2 = o.blocker; bl2.tx = bl2.x; bl2.ty = bl2.y;
        }
        return w.ball.mode !== "fly";
      };
      b.end = function (w) {
        var s = p.side, gy = s === 0 ? 0 : w.L;
        if (o.out === "goal" || !o.out) { setEv(w, "goal", "גול!", w.W / 2, gy); }
        else if (o.out === "miss") { setEv(w, "miss", o.evTxt || "החטאה", w.ball.x, w.ball.y); }
        else if (o.out === "block") { setEv(w, "block", "נחסם", w.ball.x, w.ball.y); }
        else if (o.out === "save") { setEv(w, "save", "הצלה", w.ball.x, w.ball.y); }
        w.done = true; w.doneT = w.t; w.queue = [];
      };
      return b;
    };
  }
  function sWait(sec, text, o) { return sHold(sec, text, o); }

  // ---- defensive actions ----
  function evEnd(w, type, txt, x, y, final) {
    setEv(w, type, txt, x, y);
    if (final) { w.done = true; w.doneT = w.t; w.queue = []; }
  }
  // defF(w, holder) -> tackler; helpers(w, tackler, holder) -> [[player, pt]]
  function sTackle(defF, text, o) {
    o = o || {};
    return function (w) {
      var h = w.ball.owner; if (!h) { return null; }
      var d = defF(w, h); if (!d) { return null; }
      var b = { max: 12 };
      b.start = function (w) {
        resetRuns(w); var t = text(w, h, d); b.txt = t[0]; b.why = t[1];
        b.hp = o.hold || 0.5;
        if (o.on) { o.on(w, b, h, d); }
      };
      b.tick = function (w) {
        var gp = goalPt(w, h.side, 0), un = unit(gp[0] - h.x, gp[1] - h.y);
        h.tx = h.x + un[0] * 6; h.ty = h.y + un[1] * 6;
        h.sp = dxy(d.x, d.y, h.x, h.y) > 7 ? 0.28 : Math.min(0.6, 0.55 * d.vmax / h.vmax);
        d.tx = h.x; d.ty = h.y; d.sp = 1;
        if (o.help) { o.help(w, b, h, d); }
        if (b.stolen) { d.tx = d.x; d.ty = d.y; d.sp = 0.3; h.tx = h.x; h.ty = h.y; h.sp = 0.2; return w.ball.owner === d; }
        if (dxy(d.x, d.y, h.x, h.y) < 2.2 && b.t > 0.4) {
          b.stolen = true; h.stun = 0.9;
          var bl = w.ball; bl.mode = "fly"; bl.owner = null; bl.fx = bl.x; bl.fy = bl.y; bl.tx = d.x; bl.ty = d.y; bl.k = 0; bl.dur = 0.2; bl.loft = false; bl.kind = "steal"; bl.to = d; bl.free = false; bl.wait = 0;
        }
        return false;
      };
      b.end = function (w) { evEnd(w, "steal", o.evTxt || "חטיפה", d.x, d.y, o.final !== false); };
      return b;
    };
  }
  // the holder passes to a receiver; a defender reads the lane and intercepts
  function sIntercept(toF, defF, text, evTxt) {
    return function (w) {
      var from = w.ball.owner; if (!from) { return null; }
      var to = toF(w, from); if (!to || to === from) { return null; }
      var d = defF(w, from, to); if (!d) { return null; }
      var b = { max: 6, sent: false };
      b.start = function (w) {
        resetRuns(w); var t = text(w, from, to, d); b.txt = t[0]; b.why = t[1];
        b.pt = [from.x + (to.x - from.x) * 0.55, from.y + (to.y - from.y) * 0.55];
      };
      b.tick = function (w) {
        d.tx = b.pt[0]; d.ty = b.pt[1]; d.sp = 1;
        if (!b.sent) {
          from.tx = from.x; from.ty = from.y; from.sp = 0.3;
          from.fx = (to.x - from.x) / 12; from.fy = (to.y - from.y) / 12;
          if (b.t >= 0.26) { b.sent = true; startPass(w, from, to, { pt: [b.pt[0], b.pt[1]], free: true, catcher: d, fast: true }); w.ball.to = d; w.ball.free = true; addRun(w, d, b.pt); }
          return false;
        }
        return w.ball.mode === "owned" && w.ball.owner === d;
      };
      b.end = function (w) { evEnd(w, "steal", evTxt || "יירוט", d.x, d.y, true); };
      return b;
    };
  }
  // cross into the box; a defender wins it and clears
  function sCrossClear(clearerF, text) {
    return function (w) {
      var h = w.ball.owner; if (!h) { return null; }
      var cl = clearerF(w, h); if (!cl) { return null; }
      var b = { max: 11, ph: 0 };
      b.start = function (w) {
        resetRuns(w); var t = text(w, h, cl); b.txt = t[0]; b.why = t[1];
        var as = h.side; b.pt = U(w, as, 0.5 + (h.x < w.W / 2 ? 0.07 : -0.07), 0.86);
      };
      b.tick = function (w) {
        if (b.ph === 0) {
          h.tx = h.x; h.ty = h.y; h.sp = 0.3; h.fx = (b.pt[0] - h.x) / 12; h.fy = (b.pt[1] - h.y) / 12;
          cl.tx = b.pt[0]; cl.ty = b.pt[1]; cl.sp = 0.8;
          if (b.t >= 0.3) { b.ph = 1; startPass(w, h, cl, { pt: [b.pt[0], b.pt[1]], loft: true, free: true, catcher: cl, arc: 2.4 }); w.ball.to = cl; w.ball.free = true; addRun(w, cl, b.pt); }
          return false;
        }
        cl.tx = b.pt[0]; cl.ty = b.pt[1]; cl.sp = 1;
        if (b.ph === 1) {
          if (w.ball.mode === "owned" && w.ball.owner === cl) { b.ph = 2; b.t2 = b.t; }
          return false;
        }
        cl.tx = cl.x; cl.ty = cl.y; cl.sp = 0.3;
        if (b.t - b.t2 >= 0.22) {
          var ds = cl.side, tgt = U(w, ds, cl.x < w.W / 2 ? 0.85 : 0.15, 0.62);
          startPass(w, cl, null, { pt: tgt, loft: true, free: true, arc: 2.6 });
          w.ball.to = null; b.ph = 3;
        }
        return false;
      };
      b.tick2 = null;
      var base = b.tick;
      b.tick = function (w) {
        if (b.ph === 3) { return w.ball.mode !== "fly"; }
        return base(w);
      };
      b.end = function (w) { evEnd(w, "clear", "הרחקה", w.ball.x, w.ball.y, true); };
      return b;
    };
  }

  // ---------------- selectors ----------------
  function outs(w, s) { return outfield(w.side[s]); }
  function byRole(w, s, r) { var l = outs(w, s).filter(function (p) { return r.indexOf(p.role) >= 0; }); return l.length ? l : outs(w, s); }
  function vOf(w, p) { return toUV(w, p.side, p.x, p.y)[1]; }
  function uvOf(w, p) { return toUV(w, p.side, p.x, p.y); }
  function ahead(w, p, dv, du) { var uv = uvOf(w, p); return U(w, p.side, clamp(uv[0] + (du || 0), 0.08, 0.92), clamp(uv[1] + dv, 0.08, 0.8)); }
  function lastPasser(w) { return w.lastFrom ? [w.lastFrom] : []; }
  function selBack(w, from) {
    var l = byRole(w, from.side, ["DEF"]).filter(function (p) { return p !== from; });
    if (!l.length) { l = oth(w, from); }
    return maxBy(l, function (p) { return p.s.pass + 0.4 * p.s.vis; });
  }
  function selMid(w, from) {
    var l = byRole(w, from.side, ["MID"]).filter(function (p) { return p !== from; });
    if (!l.length) { l = oth(w, from); }
    return maxBy(l, function (p) { return p.s.pass + 0.5 * p.s.vis; }, lastPasser(w)) || maxBy(l, function (p) { return p.s.pass; });
  }
  function selEdge(w, from) {
    var l = oth(w, from);
    return maxBy(l, function (a) { var f = a.role === "ST" || a.role === "WNG" ? 0.15 : 0; return edge(w, a) + 0.3 * vOf(w, a) + f; }, lastPasser(w).length > 1 ? lastPasser(w) : []);
  }
  function selFastest(w, from) {
    return maxBy(oth(w, from), function (a) { return a.s.spd + (a.role === "ST" || a.role === "WNG" ? 0.2 : 0) + 0.2 * vOf(w, a); });
  }
  function selWing(w, from) {
    var l = byRole(w, from.side, ["WNG"]).filter(function (p) { return p !== from; });
    if (!l.length) { l = oth(w, from); }
    return maxBy(l, function (p) { return Math.abs(p.x - w.W / 2) + 4 * p.s.spd; });
  }
  function selST(w, from) {
    var l = byRole(w, from.side, ["ST"]).filter(function (p) { return p !== from; });
    if (!l.length) { l = oth(w, from); }
    return maxBy(l, function (p) { return p.s.str * 0.6 + p.s.shot * 0.4; });
  }
  function selNear(w, from) {
    return maxBy(oth(w, from), function (p) { return -dxy(p.x, p.y, from.x, from.y) + 2.5 * (vOf(w, p) - vOf(w, from)) + (p === w.lastFrom ? -6 : 0); });
  }
  function shootSpot(w) {
    var p = w.ball.owner, uv = uvOf(w, p);
    return U(w, p.side, 0.5 + (uv[0] - 0.5) * 0.55, 0.8);
  }
  function modeWhy(pr) {
    var a = pr.a, d = pr.d;
    if (pr.mode === "space") { return nm(a) + " מהיר מ" + nm(d) + " (" + a.raw[0] + " מול " + d.raw[0] + ") — שומרים ממרחק כדי שלא ייפתח לספרינט"; }
    if (pr.mode === "cover") { return nm(a) + " מכדרר טוב (" + a.raw[4] + ") — " + nm(d) + " שומר בזהירות" + (pr.cover ? " ו" + nm(pr.cover.name ? pr.cover : pr.cover) + " מכסה מאחור" : ""); }
    if (pr.mode === "press") { return nm(a) + " חלש טכנית (מסירה " + a.raw[2] + ", כדרור " + a.raw[4] + ") — " + nm(d) + " לוחץ עליו צמוד"; }
    return nm(d) + " צמוד ל" + nm(a);
  }
  function whyEdge(w, a) {
    var m = markerOf(w, a);
    if (!m) { return nm(a) + " חופשי — אף אחד לא שומר עליו"; }
    var c = [[a.s.spd - m.s.spd, nm(a) + " מהיר מ" + nm(m) + " (" + a.raw[0] + " מול " + m.raw[0] + ")"],
      [a.s.drib - m.s.def, nm(a) + " מכדרר (" + a.raw[4] + ") מול הגנה " + m.raw[1] + " של " + nm(m)],
      [a.s.str - m.s.str, nm(a) + " חזק פיזית מ" + nm(m) + " (" + a.raw[6] + " מול " + m.raw[6] + ")"],
      [a.s.shot - m.s.def, nm(a) + " בועט טוב (" + a.raw[3] + ") מול הגנה " + m.raw[1] + " של " + nm(m)]];
    c.sort(function (x, y) { return y[0] - x[0]; });
    return c[0][1];
  }

  // ---------------- attack patterns: { start(w, s) -> player, pre: [steps], fin: [steps] } ----------------
  function tPass(w, f, t, why) {
    var pre = f.gk ? "הוצאה מהשוער ל" : "מסירה ל";
    return [pre + nm(t), why || (nm(t) + " עם ציון גבוה ב" + topAttr(t, [2, 7]))];
  }
  function tEdge(w, f, t) { return ["מסירה ל" + nm(t) + " — היתרון שלנו", whyEdge(w, t)]; }
  function tShot(w, p) {
    var gk = w.side[1 - p.side][0];
    return [nm(p) + " בועט", "בעיטה " + p.raw[3] + " מול השוער " + nm(gk)];
  }
  function tToSpot(w, p) { return [nm(p) + " נכנס לעמדת בעיטה", "הולך למרכז כדי לפתוח זווית"]; }
  function branch(fn) {
    return function (w) {
      var steps = fn(w).slice(); if (!steps.length) { return null; }
      var first = steps.shift(); w.queue = steps.concat(w.queue);
      return first(w);
    };
  }
  function sSwap() {
    return function (w) {
      var o = w.ball.owner; if (!o || o.gk) { return null; }
      var c = maxBy(oth(w, o), function (p) { return p.s.shot - 0.012 * dxy(p.x, p.y, o.x, o.y) + 0.2 * vOf(w, p); });
      if (!c || c.s.shot - o.s.shot < 0.15 || o.s.shot >= 0.7 || vOf(w, c) < 0.45) { return null; }
      return sPass(function () { return c; }, function (w, f, t) { return ["מעביר ל" + nm(t) + ", הבועט הטוב יותר", nm(f) + " בועט " + f.raw[3] + " ו" + nm(t) + " בועט " + t.raw[3]]; }, { wind: 0.14 })(w);
    };
  }
  var FIN = function () { return [sSwap(), sCarry(shootSpot, tToSpot), sShot(tShot, { out: "goal" })]; };
  function gkOwner(w, s) { return w.side[s][0]; }
  function deepDef(w, s) { return maxBy(byRole(w, s, ["DEF"]), function (p) { return -vOf(w, p) + 0.5 * p.s.pass; }); }
  function bestOf(w, s, f) { return maxBy(outs(w, s), f); }
  var gkBuild = function () { return sPass(selBack, function (w, f, t) { return tPass(w, f, t, "בונים מאחור — " + nm(t) + " מוריד לחץ (מסירה " + t.raw[2] + ")"); }); };
  var midPass = function (why) { return sPass(selMid, function (w, f, t) { return tPass(w, f, t, why ? why(w, f, t) : null); }); };
  var edgePass = function (runs) { return sPass(selEdge, tEdge, { runs: runs }); };

  function sMove() {
    var f1 = function (w) { return selFastest(w, w.ball.owner); };
    var f2 = function (w) { var a = f1(w); return maxBy(oth(w, w.ball.owner), function (p) { return p === a ? -9 : p.s.shot + 0.5 * p.s.str; }); };
    return sHold(1.4, function (w, p) {
      var a = f1(w), b = f2(w), m = a ? markerOf(w, a) : null;
      if (!a) { return ["" + nm(p) + " מחזיק, מחכים לפתיחה", "אין מי שפורץ"]; }
      return ["ריצות בלי כדור: " + nm(a) + (b ? " ו" + nm(b) : "") + " פורצים", m ? nm(m) + " שומר על " + nm(a) + " ונמשך אחריו — נפתח מרחב" : "בלי שומר צמוד — המרחב פתוח"];
    }, {
      runs: [[f1, function (w) { var a = f1(w); return a ? U(w, a.side, a.x < w.W / 2 ? 0.8 : 0.2, 0.76) : null; }, 1],
        [f2, function (w) { var b = f2(w); return b ? U(w, b.side, 0.5, 0.7) : null; }, 1]]
    });
  }
  // a long ball only from someone who passes well; otherwise a short pass to the best passer with vision, who plays it
  function sLong(toF, text, o) {
    return function (w) {
      var from = w.ball.owner; if (!from) { return null; }
      if (from.s.pass >= 0.55) { return sPass(toF, text, o)(w); }
      var cands = oth(w, from).filter(function (p) { return p.s.pass > from.s.pass; });
      var d = maxBy(cands, function (p) { return p.s.pass + 0.5 * p.s.vis - 0.012 * dxy(p.x, p.y, from.x, from.y) + (p.role === "DEF" || p.role === "MID" ? 0.15 : 0); });
      if (!d) { return sPass(toF, text, o)(w); }
      w.queue.unshift(sPass(toF, text, o));
      return sPass(function () { return d; }, function (w, f, t) {
        return ["מסירה קצרה ל" + nm(t) + " במקום כדור ארוך", nm(f) + " עם מסירה " + f.raw[2] + " — לא משחק ארוך. " + nm(t) + " (מסירה " + t.raw[2] + ", ראיית משחק " + t.raw[7] + ") ימסור"];
      }, { wind: 0.2 })(w);
    };
  }
  var APS = {};
  APS.build = function () {
    return {
      start: gkOwner,
      pre: [gkBuild(), midPass(function (w, f, t) { return nm(t) + " הכי טוב במסירות באמצע (" + t.raw[2] + ")"; })],
      fin: [sMove(), edgePass(function () { return [[function (w) { return selFastest(w, w.ball.owner); }, function (w) { var p = selFastest(w, w.ball.owner); return p ? ahead(w, p, 0.12) : null; }, 0.9]]; })].concat(FIN())
    };
  };
  APS.tri = function (w, s) {
    var r = clamp(w.S[s].p.r || 3, 3, 4), pre = [gkBuild()], i;
    var hubF = w.S[s].p.hub === "vis" ? function (p) { return p.s.vis + 0.3 * p.s.pass; } : function (p) { return p.s.pass + 0.3 * p.s.vis; };
    for (i = 0; i < r; i++) {
      pre.push(sPass(function (w, from) {
        var hub = maxBy(oth(w, from), hubF);
        var cand = oth(w, from);
        var near = cand.slice().sort(function (a, b) { return dxy(a.x, a.y, from.x, from.y) - dxy(b.x, b.y, from.x, from.y); });
        var pick = near.filter(function (p) { return p !== w.lastFrom; });
        return (w.S[s].p.hubTurn = !w.S[s].p.hubTurn) && hub !== from && hub !== w.lastFrom ? hub : (pick[0] || near[0]);
      }, function (w, f, t) { return ["מסירה קצרה ל" + nm(t), "משולש קצר — מחזיקים כדור ופותחים זווית (" + nm(t) + ", מסירה " + t.raw[2] + ")"]; },
        { wind: 0.18, go: w.S[s].p.swap ? function (w, f) { return ahead(w, f, 0.14, f.x < w.W / 2 ? 0.1 : -0.1); } : null }));
    }
    return { start: gkOwner, pre: pre, fin: [sMove(), edgePass()].concat(FIN()) };
  };
  APS.counter = function () {
    return {
      start: function (w, s) { return deepDef(w, s); },
      pre: [
        sLong(selFastest, function (w, f, t) { return ["כדור ארוך לריצה של " + nm(t), nm(t) + " הכי מהיר (" + t.raw[0] + ") — לא נותנים להם לחזור"]; },
          { fast: true, thru: function (w, f, t) { return ahead(w, t, 0.3); }, wind: 0.22 }),
        sCarry(function (w) { return ahead(w, w.ball.owner, 0.22); }, function (w, p) { return [nm(p) + " בורח עם הכדור", "מתפרצים מהר לפני שהם מתארגנים"]; })
      ],
      fin: FIN()
    };
  };
  APS.wings = function () {
    return {
      start: gkOwner,
      pre: [gkBuild(), midPass(),
        sPass(selWing, function (w, f, t) { return ["פתיחה לאגף ל" + nm(t), nm(t) + " רחב ומהיר (" + t.raw[0] + ")"]; }, { loft: false })],
      fin: [
        sCarry(function (w) { var p = w.ball.owner; var uv = uvOf(w, p); return U(w, p.side, uv[0] < 0.5 ? 0.1 : 0.9, 0.84); }, function (w, p) { return [nm(p) + " דוהר על הקו", "אגף = מרחב; הכדרור/מהירות שלו שוברים את השמירה"]; },
          { runs: [[function (w) { return selST(w, w.ball.owner); }, function (w) { return U(w, w.ball.owner.side, 0.5, 0.82); }, 0.95]] }),
        branch(function (w) {
          var p = w.ball.owner;
          if (p && ((p.s.shot >= 0.6 && p.s.drib >= 0.5) || (p.s.pass < 0.4 && p.s.shot >= 0.4))) {
            return [sCarry(function (w) { return U(w, p.side, p.x < w.W / 2 ? 0.34 : 0.66, 0.8); }, function (w, q) { return [nm(q) + " חותך פנימה", q.s.pass < 0.4 ? "מסירה " + q.raw[2] + " — לא מרים לרחבה, בועט בעצמו" : "בעיטה " + q.raw[3] + " וכדרור " + q.raw[4] + " — עדיף לבעוט בעצמו מאשר להרים"]; }, { sp: 1 }),
              sShot(tShot, { out: "goal" })];
          }
          return [sPass(selST, function (w, f, t) { return ["הרמה לרחבה ל" + nm(t), nm(t) + " חזק פיזית (" + t.raw[6] + ") ובועט (" + t.raw[3] + ")"]; }, { loft: true, arc: 2.2, wind: 0.3 }), sShot(tShot, { out: "goal" })];
        })
      ]
    };
  };
  APS.direct = function () {
    return {
      start: gkOwner,
      pre: [sLong(selST, function (w, f, t) { return ["כדור ארוך ל" + nm(t), nm(t) + " חזק פיזית (" + t.raw[6] + ") — מחזיק את הכדור"]; }, { loft: true, arc: 2.6, wind: 0.3, fast: true }),
        sHold(0.9, function (w, p) { return [nm(p) + " מחזיק עם הגב לשער", "ממתין שהחברים יעלו"]; }, { runs: [[function (w) { return selFastest(w, w.ball.owner); }, function (w) { return ahead(w, selFastest(w, w.ball.owner), 0.14); }, 0.9]] })],
      fin: [sPass(selNear, function (w, f, t) { return ["הנחה ל" + nm(t), nm(t) + " מגיע מאחור לבעיטה"]; }, { wind: 0.15 })].concat(FIN())
    };
  };
  APS.long = function (w, s) {
    var sh = w.S[s].p.shooters || 1;
    return {
      start: gkOwner,
      pre: [gkBuild(), sPass(function (w, f) { return maxBy(oth(w, f), function (p) { return p.s.shot + 0.2 * vOf(w, p); }); }, function (w, f, t) { return ["מסירה ל" + nm(t), nm(t) + " הבועט הכי טוב שלנו (" + t.raw[3] + ")"]; })],
      fin: [sCarry(function (w) { var p = w.ball.owner; return U(w, p.side, 0.5 + (uvOf(w, p)[0] - 0.5) * 0.5, 0.6); }, function (w, p) { return [nm(p) + " מתקדם לבעיטה מרחוק", sh > 1 ? "שתי אפשרויות בעיטה, השוער לא יודע" : "בעיטה מרחוק, בלי להיכנס לרחבה"]; }),
        sShot(function (w, p) { return [nm(p) + " בועט מרחוק", "בעיטה " + p.raw[3] + " — מנצלים את החוזק שלנו"]; }, { out: "goal", loft: false })]
    };
  };
  APS.pressWin = function (w, s) {
    return {
      start: function (w, s) { return w.side[1 - s][0]; },
      pre: [
        sPass(function (w, f) { return maxBy(outs(w, f.side), function (p) { return -vOf(w, p); }); }, function (w, f, t) { return ["הם מוציאים ל" + nm(t), "אנחנו כבר בלחץ גבוה"]; }, { wind: 0.2 }),
        function (w) {
          var h = w.ball.owner; if (!h) { return null; }
          var as = 1 - h.side, pr = nearest(outs(w, as), h.x, h.y, 2);
          return sTackle(function () { return maxBy(pr, function (p) { return p.s.def + p.s.spd; }); },
            function (w, h, d) { return ["לוחצים: " + nm(d) + " חוטף", nm(d) + " הכי מהיר/חזק בהגנה בין הקרובים; חבר סוגר את המסירה"]; },
            { evTxt: "חטיפה", final: false, help: function (w, b, h, d) { var o2 = pr.filter(function (p) { return p !== d; })[0]; if (o2) { o2.tx = h.x + (o2.x < h.x ? -3 : 3); o2.ty = h.y + (h.side === 0 ? 3 : -3); o2.sp = 1; } } })(w);
        }
      ],
      fin: [sPass(selEdge, tEdge, { wind: 0.15 })].concat(FIN())
    };
  };
  APS.iso = function (w, s) {
    return {
      start: gkOwner,
      pre: [gkBuild(), sPass(function (w, f) { return maxBy(oth(w, f), function (p) { return p.s.drib + (w.S[s].p.star ? p.s.shot * 0.6 : 0) + 0.2 * edge(w, p); }); },
        function (w, f, t) { return ["מסירה ל" + nm(t), nm(t) + " הכדרן שלנו (" + t.raw[4] + ") — פותחים לו מקום"]; },
        { runs: [[function (w) { return selFastest(w, w.ball.owner); }, function (w) { return U(w, w.ball.owner.side, w.ball.owner.x < w.W / 2 ? 0.88 : 0.12, 0.7); }, 0.9]] })],
      fin: [
        sCarry(function (w) { var p = w.ball.owner, m = markerOf(w, p); var g = goalPt(w, p.side, 0); var uu = unit(g[0] - p.x, g[1] - p.y); return [p.x + uu[0] * 8 + (p.x < w.W / 2 ? 2.2 : -2.2), p.y + uu[1] * 8]; },
          function (w, p) { var m = markerOf(w, p); return [nm(p) + " נכנס לאחד על אחד", m ? "כדרור " + p.raw[4] + " מול הגנה " + m.raw[1] + " של " + nm(m) : "אין שומר צמוד"]; },
          { sp: 1, on: function (w, b, p) { var m = markerOf(w, p); if (m) { var g = goalPt(w, p.side, 0); var uu = unit(g[0] - p.x, g[1] - p.y); m.tx = p.x + uu[0] * 2 - uu[1] * 0.0; m.ty = p.y + uu[1] * 2; m.sp = 0.75; } } })
      ].concat(FIN())
    };
  };
  APS.overload = function (w, s) {
    var crowd = w.S[s].p.crowd;
    return {
      start: gkOwner,
      pre: [gkBuild(),
        sPass(selNear, function (w, f, t) { return ["מסירה ל" + nm(t) + " לצד " + (t.x < w.W / 2 ? "שמאל" : "ימין"), crowd ? "מכניסים עומס לצד אחד — מושכים אליו את ההגנה" : "פורסים רוחב"]; }, { wind: 0.18 })]
        .concat(crowd ? [sPass(selNear, function (w, f, t) { return ["עוד מסירה קצרה ל" + nm(t), "מעלים עוד שחקן לאותו צד"]; }, { wind: 0.16 })] : []),
      fin: [
        sLong(function (w, f) {
          var l = oth(w, f).filter(function (p) { return (p.x < w.W / 2) !== (f.x < w.W / 2); });
          if (!l.length) { l = oth(w, f); }
          return maxBy(l, function (a) { return edge(w, a) + 0.3 * vOf(w, a); });
        }, function (w, f, t) { return ["מעבירים לצד השני ל" + nm(t), whyEdge(w, t)]; }, { loft: true, arc: 2.4, wind: 0.3, thru: function (w, f, t) { return ahead(w, t, 0.1); } })
      ].concat(FIN())
    };
  };
  APS.wall = function () {
    return {
      start: gkOwner,
      pre: [gkBuild(), midPass(),
        sCarry(function (w) { return ahead(w, w.ball.owner, 0.12); }, function (w, p) { return [nm(p) + " מתקדם", "מושך אליו את השומר"]; })],
      fin: [
        sPass(function (w, f) { return maxBy(oth(w, f), function (p) { return p.s.pass + p.s.str * 0.5 + 0.3 * vOf(w, p); }); },
          function (w, f, t) { return ["מסירה ל" + nm(t) + " (הקיר)", nm(t) + " מחזיק ומחזיר ממגע — מסירה " + t.raw[2]]; },
          { wind: 0.16, go: function (w, f) { return ahead(w, f, 0.2, f.x < w.W / 2 ? 0.08 : -0.08); } }),
        sPass(function (w) { return w.lastFrom; }, function (w, f, t) { return ["החזרה ממגע ל" + nm(t) + " שפורץ", "קיר ופריצה — השומר נשאר מאחור"]; },
          { wind: 0.1, fast: true, thru: function (w, f, t) { return ahead(w, t, 0.16); } })
      ].concat(FIN())
    };
  };
  APS.through = function () {
    return {
      start: gkOwner,
      pre: [gkBuild(), sPass(function (w, f) { return maxBy(oth(w, f), function (p) { return p.s.vis + p.s.pass; }); }, function (w, f, t) { return ["מסירה ל" + nm(t) + " שעומד בין הקווים", nm(t) + " עם ראיית משחק " + t.raw[7]]; })],
      fin: [
        sLong(function (w, f) { return maxBy(oth(w, f), function (p) { return p.s.spd + 0.3 * edge(w, p) + 0.2 * vOf(w, p); }); },
          function (w, f, t) { return ["כדור עומק ל" + nm(t), nm(f) + " רואה את הריצה של " + nm(t) + " (מהירות " + t.raw[0] + ")"]; },
          { fast: true, wind: 0.28, thru: function (w, f, t) { return ahead(w, t, 0.26); } })
      ].concat(FIN())
    };
  };
  APS.stepup = function () {
    return {
      start: gkOwner,
      pre: [sPass(function (w, f) { return maxBy(byRole(w, f.side, ["DEF"]), function (p) { return p.s.pass + p.s.def * 0.4; }); }, function (w, f, t) { return ["הוצאה ל" + nm(t), nm(t) + " הבלם הכי טוב בכדור (" + t.raw[2] + ")"]; }),
        sCarry(function (w) { return U(w, w.ball.owner.side, 0.5, 0.58); }, function (w, p) { return [nm(p) + " עולה עם הכדור", "בלם שעולה יוצר עודף באמצע — מושך שחקן מהם אליו"]; })],
      fin: [sMove(), edgePass()].concat(FIN())
    };
  };
  APS.decoy = function () {
    return {
      start: gkOwner,
      pre: [gkBuild(), midPass()],
      fin: [
        sHold(1.4, function (w, p) { return [nm(p) + " ממתין, שני חברים רצים למשוך שומרים", "ריצות מסיחות — השומרים עוקבים, נפתח מקום"]; }, {
          runs: [
            [function (w) { return selFastest(w, w.ball.owner); }, function (w) { var p = selFastest(w, w.ball.owner); return U(w, p.side, p.x < w.W / 2 ? 0.85 : 0.15, 0.76); }, 1],
            [function (w) { var f = selFastest(w, w.ball.owner); return maxBy(oth(w, w.ball.owner), function (p) { return p === f ? -9 : p.s.spd; }); },
              function (w) { var f = selFastest(w, w.ball.owner), q = maxBy(oth(w, w.ball.owner), function (p) { return p === f ? -9 : p.s.spd; }); return q ? U(w, q.side, q.x < w.W / 2 ? 0.6 : 0.4, 0.72) : null; }, 1]
          ],
          on: function (w, b, p) {
            b.rr.forEach(function (r) { var m = markerOf(w, r.p); if (m) { m.tx = r.p.x + (m.x - r.p.x) * 0.35; m.ty = r.p.y + (m.y - r.p.y) * 0.35; m.sp = 0.9; } });
          }
        }),
        sPass(function (w, f) {
          var l = oth(w, f); return maxBy(l, function (p) { return edge(w, p) + 0.3 * vOf(w, p) + (p.role === "ST" ? 0.1 : 0); });
        }, function (w, f, t) { return ["מסירה ל" + nm(t) + " החופשי", whyEdge(w, t)]; }, { thru: function (w, f, t) { return ahead(w, t, 0.1); } })
      ].concat(FIN())
    };
  };

  // ---------------- defence endings: steps run from the attacker's current state ----------------
  function gkQ(g) { return g.s.def * 0.45 + g.s.spd * 0.3 + g.s.vis * 0.25; }
  // a miss is only allowed for a weak shooter; a strong one scores or the keeper saves, by the real numbers
  function shotResult(w, p, gk, hard) {
    var q = gkQ(gk) + (hard ? 0.18 : 0);
    if (p.s.shot < 0.5) { return { out: "miss", evTxt: "החטאה, בעיטה " + p.raw[3] }; }
    if (p.s.shot > q + 0.2) { return { out: "goal" }; }
    return { out: "save" };
  }
  var DE = {}, CUT = { press: 1, trigger: 1, counterpress: 2, trap: 2, zone: 2, physical: 2, mark: 2, block: 99, funnel: 99, offside: 99, libero: 99 };
  function presserFor(w, ds, n) { return function (w, h) { var pr = nearest(outs(w, ds), h.x, h.y, n || 2); return maxBy(pr, function (p) { return p.s.def + 0.5 * p.s.spd + 0.3 * p.s.str; }); }; }
  function helperMove(ds) {
    return function (w, b, h, d) {
      var o2 = nearest(outs(w, ds), h.x, h.y, 3).filter(function (p) { return p !== d; })[0];
      if (o2) { var g = dirOwnGoal(w, ds); o2.tx = h.x + (o2.x < h.x ? -3.2 : 3.2); o2.ty = h.y + (g[1] - h.y) * 0.18; o2.sp = 1; }
    };
  }
  DE.press = function (w, ds) {
    return [sTackle(presserFor(w, ds, 2), function (w, h, d) { return ["לחץ גבוה: " + nm(d) + " חוטף", nm(d) + " הכי חזק בהגנה (" + d.raw[1] + ") מבין הקרובים, חבר סוגר לו את המסירה"]; }, { help: helperMove(ds) })];
  };
  DE.counterpress = function (w, ds) {
    return [sTackle(presserFor(w, ds, 3), function (w, h, d) { return ["איבדנו כדור — לחץ מיידי של " + nm(d), "כולם סוגרים על הכדור ב-3 השניות הראשונות, " + nm(d) + " (סיבולת " + d.raw[5] + ") מגיע ראשון"]; }, { help: helperMove(ds), evTxt: "חטיפה מיידית" })];
  };
  DE.zone = function (w, ds) {
    return [sTackle(presserFor(w, ds, 1), function (w, h, d) { return ["האזור: " + nm(h) + " נכנס לתחום של " + nm(d), nm(d) + " סוגר כשמישהו נכנס לאזור שלו — לא רודפים אחרי שחקנים"]; }, { help: helperMove(ds) })];
  };
  DE.trap = function (w, ds) {
    return [sTackle(presserFor(w, ds, 3), function (w, h, d) { return ["מלכודת באמצע: " + nm(h) + " מוקף", "שלושה שחקנים סוגרים מכל כיוון, " + nm(d) + " גומר (הגנה " + d.raw[1] + ")"]; },
      { help: helperMove(ds), evTxt: "מלכודת" })];
  };
  DE.physical = function (w, ds) {
    return [sTackle(presserFor(w, ds, 2), function (w, h, d) { return ["מגע פיזי: " + nm(d) + " נכנס חזק", nm(d) + " חזק (" + d.raw[6] + ") מול " + nm(h) + " (" + h.raw[6] + ")"]; }, { evTxt: "חטיפה בכוח" })];
  };
  DE.trigger = function (w, ds) {
    return [
      sPass(function (w, f) { return maxBy(oth(w, f), function (p) { return -(p.s.pass + p.s.drib) + 0.3 * (p.role === "GK" ? 0 : 1) - 0.4 * vOf(w, p); }); },
        function (w, f, t) { w.trig = true; return ["הטריגר: מסירה ל" + nm(t), nm(t) + " חלש טכנית (מסירה " + t.raw[2] + ", כדרור " + t.raw[4] + ") — זה הסימן ללחוץ"]; }, { wind: 0.2 }),
      sTackle(presserFor(w, ds, 3), function (w, h, d) { return ["כולם קופצים: " + nm(d) + " חוטף", "הלחץ מתחיל רק על הטריגר, לא כל הזמן — חוסך כוח"]; }, { help: helperMove(ds) })
    ];
  };
  DE.mark = function (w, ds) {
    return [sIntercept(selEdge, function (w, f, t) { return markerOf(w, t) || nearest(outs(w, ds), t.x, t.y, 1)[0]; },
      function (w, f, t, d) { return ["מסירה ל" + nm(t) + " — נקטעת", nm(d) + " צמוד ל" + nm(t) + " וקורא את המסירה (הגנה " + d.raw[1] + ")"]; }, "יירוט")];
  };
  DE.libero = function (w, ds) {
    return [sLong(selFastest, function (w, f, t) { return ["כדור עומק ל" + nm(t), "מנסים לעבור את הקו"]; }, { fast: true, wind: 0.2, thru: function (w, f, t) { return ahead(w, t, 0.2); } }),
      sTackle(function (w) { return maxBy(byRole(w, ds, ["DEF"]), function (p) { return p.s.def + p.s.spd * 0.4; }); },
        function (w, h, d) { return ["הליברו " + nm(d) + " מנקה", nm(d) + " שומר על המרכז מאחור (הגנה " + d.raw[1] + ") ויוצא לכדור הפתוח"]; }, { evTxt: "ניקוי" })];
  };
  DE.block = function (w, ds) {
    return [
      sCarry(function (w) { var p = w.ball.owner; return U(w, p.side, 0.5 + (uvOf(w, p)[0] - 0.5) * 0.5, 0.7); }, function (w, p) { return [nm(p) + " מתקדם ומחפש בעיטה", "בלוק נמוך — לא נותנים לו להיכנס, רק לבעוט מרחוק"]; }),
      sShot(function (w, p) {
        var bl = nearest(outs(w, ds), (p.x + w.W / 2) / 2, (p.y + (p.side === 0 ? 0 : w.L)) / 2, 1)[0];
        w._bl = bl; var gk = w.side[ds][0], r = w._out || {};
        var why = r.out === "block" ? nm(bl) + " (הגנה " + bl.raw[1] + ") נכנס לקו הבעיטה" : (r.out === "miss" ? "בעיטה " + p.raw[3] + " בלבד — מחטיא" : (r.out === "goal" ? "בעיטה " + p.raw[3] + " חזקה מהשוער " + nm(gk) : "בעיטה " + p.raw[3] + ", השוער " + nm(gk) + " מספיק"));
        return [nm(p) + " בועט מרחוק", why];
      }, function (w, p) {
        var gk = w.side[ds][0], bl = nearest(outs(w, ds), (p.x + w.W / 2) / 2, (p.y + (p.side === 0 ? 0 : w.L)) / 2, 1)[0];
        var blocked = bl && (bl.s.def * 0.6 + bl.s.str * 0.2 + 0.25 > p.s.shot * 0.6 + w.rnd() * 0.35);
        var r = blocked ? { out: "block", blocker: bl } : shotResult(w, p, gk, false);
        w._out = r; return r;
      })
    ];
  };
  DE.funnel = function (w, ds) {
    return [
      sCarry(function (w) { var p = w.ball.owner; var wide = p.x < w.W / 2 ? 0.1 : 0.9; return U(w, p.side, wide, 0.74); },
        function (w, p) { return [nm(p) + " מוכוון לקו", "משאירים את האמצע סגור ומזמינים אותו לצד — שם הזווית צרה"]; },
        { on: function (w, b, p) { var d = nearest(outs(w, ds), p.x, p.y, 1)[0]; if (d) { var g = dirOwnGoal(w, ds); d.tx = p.x + (p.x < w.W / 2 ? 1.9 : -1.9); d.ty = p.y + (g[1] - p.y) * 0.1; d.sp = 0.98; } } }),
      function (w) {
        var h = w.ball.owner; if (!h) { return null; }
        if (h.s.shot >= 0.35) {
          var gk = w.side[ds][0], r = shotResult(w, h, gk, true); w._out = r;
          return sShot(function (w, p) { return [nm(p) + " בועט מזווית קשה", r.out === "miss" ? "הזווית צרה ובעיטה " + p.raw[3] + " לא מספיקה — מחטיא" : (r.out === "goal" ? "בעיטה " + p.raw[3] + " חזקה מספיק גם מהזווית" : "הזווית צרה, " + nm(gk) + " סוגר את הפינה")]; }, r)(w);
        }
        return sCrossClear(function (w, h2) { return maxBy(byRole(w, ds, ["DEF"]), function (p) { return p.s.def + p.s.str * 0.5 - 0.02 * dxy(p.x, p.y, w.W / 2, dirOwnGoal(w, ds)[1]); }); },
          function (w, h2, cl) { return [nm(h2) + " מרים לרחבה", nm(cl) + " חזק באוויר (" + cl.raw[6] + ") ומנקה"]; })(w);
      }
    ];
  };
  DE.offside = function (w, ds) {
    return [
      sLong(selFastest, function (w, f, t) { return ["כדור עומק ל" + nm(t), "הקו שלנו עולה יחד"]; }, { fast: true, wind: 0.28, thru: function (w, f, t) { return U(w, t.side, uvOf(w, t)[0], clamp(vOf(w, t) + 0.2, 0.7, 0.9)); } }),
      function (w) {
        var h = w.ball.owner; if (!h) { return null; }
        var b = { max: 1.2 };
        b.start = function (w) { resetRuns(w); b.txt = "נבדל!"; b.why = "הקו עלה בבת אחת ו" + nm(h) + " נשאר מאחוריו"; setEv(w, "offside", "נבדל", h.x, h.y); };
        b.tick = function (w) { h.tx = h.x; h.ty = h.y; h.sp = 0.2; return b.t >= 1.1; };
        b.end = function (w) { w.done = true; w.doneT = w.t; w.queue = []; };
        return b;
      }
    ];
  };

  // ---------------- scene ----------------
  function startFor(w, s, ap) { return ap === "pressWin" ? gkOwner(w, s) : (APS[ap](w, s).start || gkOwner)(w, s); }
  function sIntro(mode) {
    return function (w) {
      var b = { max: 3.2, intro: true };
      b.start = function (w) {
        resetRuns(w);
        var me = w.S[0], op = w.S[1], c0 = CAT[me.key], d = DESC[me.key] || ["", ""];
        var n0 = outs(w, 0).length, n1 = outs(w, 1).length;
        var cnt = n0 === n1 ? "" : (n0 > n1 ? " · יש לנו " + n0 + " שחקני שדה מול " + n1 + " — עודף שחקנים" : " · יש לנו " + n0 + " שחקני שדה מול " + n1 + " — חסר שחקן, אז סוגרים יותר");
        if (mode === "att") {
          var top = maxBy(outs(w, 0), function (p) { return edge(w, p); });
          b.txt = c0.n + ": " + d[0];
          b.why = (top ? "הכי מסוכן שלנו: " + whyEdge(w, top) : "") + cnt;
        } else {
          var prs = w.mm[0].pairs.slice().sort(function (x, y) { return threat(y.a) - threat(x.a); })[0];
          b.txt = c0.n + ": " + d[1];
          b.why = (prs ? modeWhy(prs) : "") + cnt;
        }
        b.why = b.why.replace(/^ · /, "");
      };
      b.tick = function () { w.adv = Math.min(0.18, b.t * 0.09); return b.t >= 3.0; };
      return b;
    };
  }
  function buildScene(w, mode) {
    var as = mode === "att" ? 0 : 1, ds = 1 - as, ap = w.S[as].ap;
    if (ap === "pressWin") { ap = "build"; }
    var pat = APS[ap](w, as), q = [sIntro(mode)];
    if (mode === "att") { q = q.concat(pat.pre, pat.fin); }
    else {
      var cut = Math.min(pat.pre.length, CUT[w.S[ds].dp] === undefined ? 2 : CUT[w.S[ds].dp]);
      q = q.concat(pat.pre.slice(0, cut), DE[w.S[ds].dp](w, ds));
    }
    return { q: q, start: gkOwner, as: as };
  }
  function resetBall(w, owner) {
    var b = w.ball;
    b.mode = "fly"; b.owner = null; b.fx = b.x; b.fy = b.y; b.tx = owner.x; b.ty = owner.y; b.k = 0; b.dur = 0.9; b.loft = false; b.kind = "reset"; b.to = owner; b.free = false; b.z = 0; b.wait = 0;
  }
  function settle(w) {
    function drop() { w.players.forEach(function (p) { p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0; p.sp = 0.78; p.fx = 0; p.fy = p.side === 0 ? -1 : 1; p.stun = 0; }); }
    defaults(w); drop();
    // the ball starts with its owner (the keeper): shapes must be built around that spot, not around the pitch corner
    if (w.ball.owner) { w.ball.x = w.ball.owner.x; w.ball.y = w.ball.owner.y; defaults(w); drop(); }
    for (var i = 0; i < 120; i++) { defaults(w); movePlayers(w, DT); }
  }
  function begin(w, mode, scene, instant) {
    var sc;
    if (scene) { sc = buildScene(w, mode); }
    else { sc = { q: [], as: mode === "att" ? 0 : 1, start: gkOwner }; }
    var st = sc.start(w, sc.as);
    w.adv = 0; w.mode = mode; w.att = sc.as; w.trig = false; w.done = false; w.ev = null; w.paths = []; w.runs = []; w.beat = null; w.cap = null; w.rnd = mk(w.cfg.seed || 1); w.lastFrom = null;
    w.queue = scene ? sc.q : []; w.idle = !scene;
    assignMarks(w, 1 - w.att);
    if (instant) {
      w.ball.x = st.x; w.ball.y = st.y; giveBall(w, st); w.att = sc.as; w.ball.owner = st; w.ball.mode = "owned";
      w.players.forEach(function (p) { p.fx = 0; p.fy = p.side === 0 ? -1 : 1; });
      settle(w);
    } else { resetBall(w, st); w.holderNext = st; }
    return w;
  }
  function step(w, dt) {
    w.t += dt;
    if (!w.idle && !w.beat && !w.done) {
      while (w.queue.length && !w.beat) {
        var f = w.queue.shift(), nb = f(w);
        if (nb) {
          w.beat = nb; nb.t = 0;
          if (nb.start) { nb.start(w); }
          w.cap = { txt: nb.txt || "", why: nb.why || "" };
          if (w.rec) { w.rec(w, "start"); }
        }
      }
      if (!w.beat && !w.queue.length && !w.done) { if (!w.ev) { setEv(w, "clear", "הרחקה", w.ball.x, w.ball.y); w.cap = { txt: "הכדור מורחק והתקפה נעצרת", why: "הסצנה נגמרה בלי בעיטה: ההגנה סגרה את הדרך לשער" }; } w.done = true; w.doneT = w.t; }
    }
    if (w.adv > 0 && !(w.beat && w.beat.intro)) { w.adv = Math.max(0, w.adv - dt * 0.1); }
    defaults(w);
    if (w.beat) {
      w.beat.t += dt;
      var fin = w.beat.tick(w, dt);
      if (!fin && w.beat.t > w.beat.max) { fin = true; w.forced = (w.forced || 0) + 1; (w.forcedCaps = w.forcedCaps || []).push(w.beat.txt); }
      if (fin) { var bb = w.beat; w.beat = null; if (bb.end) { bb.end(w); } if (w.rec) { w.rec(w, "end"); } }
    }
    movePlayers(w, dt);
    updateBall(w, dt);
  }
  function snap(w) {
    return { cap: w.cap, ev: w.ev ? { type: w.ev.type, txt: w.ev.txt, x: w.ev.x, y: w.ev.y } : null, ball: { x: w.ball.x, y: w.ball.y },
      pl: w.players.map(function (p) { return { id: p.id, x: p.x, y: p.y }; }), paths: w.paths.map(function (q) { return { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, kind: q.kind, s: q.s }; }),
      runs: w.runs.map(function (q) { return { id: q.id, x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }; }), att: w.att };
  }
  function snapshots(cfg, mode) {
    var w = create(cfg); begin(w, mode, true, true);
    var out = [], lastEnd = null;
    w.rec = function (w, kind) { if (kind === "end") { out.push(snap(w)); } };
    var n = 0;
    while (!w.done && n < 60 * 90) { step(w, DT); n++; }
    for (var i = 0; i < 20; i++) { step(w, DT); }
    out.push(snap(w));
    return out;
  }

  // ---------------- recommendation ----------------
  function means(T) {
    var list = [T.keeper.p].concat(T.starters.map(function (q) { return q.p; })), m = [0, 0, 0, 0, 0, 0, 0, 0];
    list.forEach(function (p) { for (var i = 0; i < 8; i++) { m[i] += p.a[i] / list.length; } });
    return m;
  }
  function recommend(T, O) {
    var m = means(T), o = means(O), res = [];
    KEYS.forEach(function (k) {
      var c = CAT[k], tw = 0, mine = 0, opp = 0, i;
      for (i = 0; i < 8; i++) { tw += c.w[i]; mine += c.w[i] * m[i]; opp += c.w[i] * o[i]; }
      mine /= tw; opp /= tw;
      var sc = mine + 0.5 * (mine - opp), parts = [];
      for (i = 0; i < 8; i++) { if (c.w[i] > 0.1) { parts.push({ i: i, v: c.w[i] * (m[i] - o[i]), m: m[i], o: o[i] }); } }
      parts.sort(function (x, y) { return y.v - x.v; });
      var why;
      if (parts.length && parts[0].v > 0) {
        var a = parts[0], b = parts[1] && parts[1].v > 0 ? parts[1] : null;
        why = "הממוצע שלכם ב" + AN[a.i] + " " + fmt(a.m) + " מול " + fmt(a.o) + (b ? " וב" + AN[b.i] + " " + fmt(b.m) + " מול " + fmt(b.o) : "");
      } else {
        var c2 = parts.slice().sort(function (x, y) { return y.m * c.w[y.i] - x.m * c.w[x.i]; })[0];
        why = c2 ? "הכי קרוב לחוזקות שלכם: " + AN[c2.i] + " " + fmt(c2.m) : "";
      }
      var fitA = clamp((mine - 3) / 5, 0, 1), fitE = clamp(0.5 + (mine - opp) / 6, 0, 1);
      res.push({ key: k, score: sc, why: why, fit: Math.round(100 * (0.6 * fitA + 0.4 * fitE)) });
    });
    res.sort(function (x, y) { return y.score - x.score; });
    return res;
  }


  // ---------------- custom tactic builder ----------------
  // attack options: w = attribute weights (same order as AN), need = checks against the real roster
  // check: { i: attribute, who: best|avg|line|gk, min: 1..10, lbl: what the role is called }
  var AO = {
    build: { n: "בנייה מאחור", d: "מהשוער דרך הבלמים והאמצע", w: [0, 0.15, 0.4, 0, 0.15, 0, 0, 0.3], need: [{ i: 2, who: "best", min: 6, lbl: "מוסר שמוביל את הבנייה" }, { i: 2, who: "gk", min: 5, lbl: "שוער שמתחיל משחק" }] },
    tri: { n: "משולשים והחזקה", d: "מסירות קצרות בסבלנות סביב המוסר הכי טוב", w: [0, 0, 0.4, 0, 0.2, 0, 0, 0.4], need: [{ i: 2, who: "avg", min: 5.5, lbl: "מסירות של כל הקבוצה" }, { i: 7, who: "best", min: 6, lbl: "קורא משחק" }] },
    counter: { n: "מתפרצות", d: "כדור ארוך מהיר לרץ המהיר ביותר ופיניש", w: [0.45, 0.15, 0, 0.3, 0, 0.1, 0, 0], need: [{ i: 0, who: "best", min: 7, lbl: "רץ מהיר לפתוח עליו" }, { i: 3, who: "best", min: 6, lbl: "מסיים מצבים" }, { i: 2, who: "best", min: 6, lbl: "מי שמוסר ארוך" }] },
    wings: { n: "משחק אגפים", d: "הכדור לכנף, ריצת תמיכה, מרכוז לרחבה", w: [0.3, 0, 0.2, 0.2, 0.3, 0, 0, 0], need: [{ i: 4, who: "best", min: 6, lbl: "כנף שעוקף" }, { i: 2, who: "best", min: 5.5, lbl: "מי שמרכז" }] },
    direct: { n: "כדור ישיר", d: "כדור ארוך לחלוץ החזק, הורדה ובעיטה", w: [0.2, 0, 0, 0.3, 0, 0.15, 0.35, 0], need: [{ i: 6, who: "best", min: 6.5, lbl: "חלוץ חזק למשענת" }, { i: 3, who: "best", min: 6, lbl: "מסיים מצבים" }] },
    long: { n: "בעיטות מבחוץ", d: "מושכים הגנה הצידה ובועטים מבחוץ", w: [0, 0, 0.1, 0.6, 0, 0, 0.1, 0.2], need: [{ i: 3, who: "best", min: 7, lbl: "בועט חזק" }, { i: 7, who: "best", min: 5, lbl: "מי שמוצא את הזווית" }] },
    iso: { n: "אחד על אחד", d: "מפנים צד ונותנים לדריבלן לקחת את המגן", w: [0.25, 0, 0, 0.15, 0.45, 0, 0.15, 0], need: [{ i: 4, who: "best", min: 7, lbl: "דריבלן" }] },
    overload: { n: "עומס בצד והעברה", d: "מצטופפים בצד אחד ואז אלכסוני לצד הרחוק", w: [0.1, 0, 0.35, 0, 0.2, 0.15, 0, 0.2], need: [{ i: 2, who: "best", min: 6.5, lbl: "מי שמחליף צד" }, { i: 5, who: "avg", min: 5, lbl: "סיבולת לריצות לצד" }] },
    wall: { n: "קיר ופריצה", d: "מסירה וריצה, וחוזרים עם כדור", w: [0.1, 0, 0.4, 0, 0.25, 0, 0, 0.25], need: [{ i: 2, who: "avg", min: 5.5, lbl: "מסירות של כולם" }, { i: 4, who: "best", min: 5.5, lbl: "מי שפורץ" }] },
    through: { n: "כדור עומק", d: "מסירה חכמה בין הבלמים לריצה אלכסונית", w: [0.3, 0, 0.3, 0.1, 0, 0, 0, 0.3], need: [{ i: 7, who: "best", min: 6.5, lbl: "ראיית משחק למסירת עומק" }, { i: 0, who: "best", min: 6.5, lbl: "רץ לעומק" }] },
    stepup: { n: "בלם עולה", d: "הבלם עולה עם הכדור כשחקן נוסף", w: [0, 0.25, 0.3, 0, 0, 0, 0.2, 0.25], need: [{ i: 2, who: "line", min: 5.5, lbl: "בלמים שיודעים למסור" }] },
    decoy: { n: "ריצות מסיחות", d: "הכוכב רץ לצד ומושך שומר, הנכנס אחריו מקבל חלל", w: [0.3, 0, 0, 0.2, 0.2, 0, 0, 0.3], need: [{ i: 7, who: "best", min: 6, lbl: "קורא משחק" }, { i: 0, who: "best", min: 6, lbl: "מהיר" }] }
  };
  var DO = {
    press: { n: "לחץ גבוה", d: "שני שחקנים סוגרים את הכדור וכולם עולים", w: [0.2, 0, 0, 0, 0, 0.5, 0.3, 0], need: [{ i: 5, who: "avg", min: 6, lbl: "סיבולת ללחץ" }, { i: 6, who: "avg", min: 5, lbl: "כוח לתקל" }] },
    counterpress: { n: "לחץ מיידי", d: "מיד אחרי איבוד שלושה שחקנים סוגרים", w: [0.25, 0.15, 0, 0, 0, 0.35, 0.25, 0], need: [{ i: 5, who: "avg", min: 6, lbl: "סיבולת ללחץ" }, { i: 0, who: "avg", min: 5.5, lbl: "מהירות לסגור" }] },
    block: { n: "בלוק נמוך", d: "שתי שורות צפופות קרוב לשער", w: [0, 0.5, 0, 0, 0, 0, 0.3, 0.2], need: [{ i: 1, who: "line", min: 6, lbl: "בלמים חזקים בהגנה" }, { i: 6, who: "avg", min: 5, lbl: "כוח פיזי" }] },
    zone: { n: "הגנה אזורית", d: "קווים שזזים עם הכדור, הקרוב יוצא", w: [0, 0.25, 0.2, 0, 0, 0.25, 0.15, 0.15], need: [{ i: 7, who: "avg", min: 5.5, lbl: "קריאת משחק של הקבוצה" }, { i: 1, who: "avg", min: 5.5, lbl: "הגנה של הקבוצה" }] },
    funnel: { n: "הכוונה לקו", d: "דוחפים את המחזיק לקו הצד ושם סוגרים", w: [0.2, 0.3, 0, 0, 0, 0.25, 0, 0.25], need: [{ i: 1, who: "line", min: 6, lbl: "בלמים שמכוונים" }, { i: 7, who: "best", min: 5.5, lbl: "מי שקורא את הכיוון" }] },
    trap: { n: "מלכודת באמצע", d: "סוגרים משולש על הכדור באמצע המגרש", w: [0.1, 0.25, 0, 0, 0, 0.2, 0.2, 0.25], need: [{ i: 1, who: "avg", min: 5.5, lbl: "הגנה של הקבוצה" }, { i: 7, who: "avg", min: 5.5, lbl: "קריאת משחק" }] },
    mark: { n: "שמירה צמודה", d: "כל מגן צמוד לשחקן שלו", w: [0.25, 0.3, 0, 0, 0, 0.25, 0.2, 0], need: [{ i: 0, who: "line", min: 5.5, lbl: "מגנים מהירים" }, { i: 1, who: "line", min: 6, lbl: "מגנים טובים" }, { i: 5, who: "avg", min: 5.5, lbl: "סיבולת" }] },
    offside: { n: "קו נבדל", d: "כל הקו עולה יחד ותופס נבדל", w: [0.3, 0.3, 0, 0, 0, 0.15, 0, 0.25], need: [{ i: 0, who: "line", min: 6, lbl: "קו הגנה מהיר" }, { i: 7, who: "line", min: 6, lbl: "בלמים שקוראים משחק" }] },
    physical: { n: "הגנה פיזית", d: "תיקולים חזקים בגוף", w: [0, 0.2, 0, 0.1, 0, 0.2, 0.5, 0], need: [{ i: 6, who: "avg", min: 6, lbl: "כוח פיזי" }] },
    libero: { n: "ליברו חופשי", d: "ליברו מאחורי הקו מנקה כל כדור עומק", w: [0.25, 0.35, 0.2, 0, 0, 0, 0.1, 0.1], need: [{ i: 1, who: "best", min: 7, lbl: "ליברו שקורא הגנה" }, { i: 0, who: "best", min: 6, lbl: "ליברו מהיר" }] },
    trigger: { n: "לחץ על טריגר", d: "בלוק אמצעי שלוחץ רק אחרי מסירה אחורה או נגיעה כבדה", w: [0.3, 0.1, 0, 0, 0, 0.4, 0, 0.2], need: [{ i: 5, who: "avg", min: 6, lbl: "סיבולת ללחץ" }, { i: 7, who: "best", min: 6, lbl: "מי שמזהה את הטריגר" }] }
  };
  var AKEYS = ["build", "tri", "counter", "wings", "direct", "long", "iso", "overload", "wall", "through", "stepup", "decoy"];
  var DKEYS = ["press", "counterpress", "block", "zone", "funnel", "trap", "mark", "offside", "physical", "libero", "trigger"];
  var LINE_V = { low: -0.08, mid: 0, high: 0.1 }, TEMPO_V = { slow: 0.85, norm: 1, fast: 1.15 }, WIDE_V = { narrow: 0.78, norm: 0, wide: 1.1 };
  function normW(w) { var t = 0, i; for (i = 0; i < 8; i++) { t += w[i]; } return w.map(function (x) { return t > 0 ? x / t : 0; }); }
  function bestOf(T, i) {
    var b = null; T.starters.forEach(function (q) { if (!b || q.p.a[i] > b.p.a[i]) { b = q; } }); return b ? b.p : T.keeper.p;
  }
  // one check against the real roster -> { ok, txt }
  function runCheck(T, c) {
    var v, who, ok, txt;
    if (c.who === "best") { var b = bestOf(T, c.i); v = b.a[c.i]; who = b.name; ok = v >= c.min;
      txt = ok ? c.lbl + ": " + who + " (" + AN[c.i] + " " + fmt(v) + ")" : "חסר " + c.lbl + ": הכי גבוה " + who + " עם " + AN[c.i] + " " + fmt(v) + " (צריך " + fmt(c.min) + " ומעלה)"; }
    else if (c.who === "gk") { v = T.keeper.p.a[c.i]; ok = v >= c.min;
      txt = ok ? c.lbl + ": " + T.keeper.p.name + " (" + AN[c.i] + " " + fmt(v) + ")" : "השוער " + T.keeper.p.name + " עם " + AN[c.i] + " " + fmt(v) + " בלבד, " + c.lbl + " צריך " + fmt(c.min) + " ומעלה"; }
    else {
      var list = c.who === "line" ? T.starters.filter(function (q) { return q.role === "DEF"; }) : [];
      if (!list.length) { list = T.starters; }
      v = 0; list.forEach(function (q) { v += q.p.a[c.i] / list.length; }); ok = v >= c.min;
      var scope = c.who === "line" ? "בהגנה" : "בקבוצה";
      txt = ok ? c.lbl + ": ממוצע " + AN[c.i] + " " + scope + " " + fmt(v) : c.lbl + ": ממוצע " + AN[c.i] + " " + scope + " " + fmt(v) + " בלבד (צריך " + fmt(c.min) + " ומעלה)";
    }
    return { ok: ok, txt: txt, gap: ok ? 0 : c.min - v };
  }
  function sideScore(T, O, w, checks) {
    var m = means(T), o = means(O), nw = normW(w), mine = 0, opp = 0, i;
    for (i = 0; i < 8; i++) { mine += nw[i] * m[i]; opp += nw[i] * o[i]; }
    var items = checks.map(function (c) { return runCheck(T, c); }), pass = 0;
    items.forEach(function (x) { if (x.ok) { pass++; } });
    var A = clamp((mine - 3) / 5, 0, 1), E = clamp(0.5 + (mine - opp) / 6, 0, 1), C = items.length ? pass / items.length : 1;
    return { score: Math.round(100 * (0.4 * A + 0.2 * E + 0.4 * C)), items: items, mine: mine, opp: opp };
  }
  function addNeed(list, c) { if (!list.some(function (x) { return x.i === c.i && x.who === c.who && x.min >= c.min; })) { list.push(c); } }
  function specChecks(spec) {
    var a = AO[spec.ap].need.slice(), d = DO[spec.dp].need.slice();
    if (spec.line === "high") { addNeed(d, { i: 0, who: "line", min: 6, lbl: "קו גבוה דורש הגנה מהירה" }); }
    if (spec.line === "low") { addNeed(a, { i: 0, who: "best", min: 6, lbl: "קו נמוך דורש רץ שיוצא מהר להתקפה" }); }
    if (spec.tempo === "fast") { addNeed(a, { i: 5, who: "avg", min: 6, lbl: "קצב גבוה דורש סיבולת" }); }
    if (spec.tempo === "slow") { addNeed(a, { i: 2, who: "avg", min: 5, lbl: "קצב איטי דורש מסירות נקיות" }); }
    return { a: a, d: d };
  }
  function specW(spec) {
    var a = normW(AO[spec.ap].w), d = normW(DO[spec.dp].w), w = [], i;
    for (i = 0; i < 8; i++) { w.push(0.5 * a[i] + 0.5 * d[i]); }
    if (spec.line === "high") { w[0] += 0.06; w[5] += 0.04; } if (spec.line === "low") { w[1] += 0.06; w[6] += 0.04; }
    if (spec.tempo === "fast") { w[5] += 0.06; w[0] += 0.04; } if (spec.tempo === "slow") { w[2] += 0.06; w[7] += 0.04; }
    return normW(w);
  }
  // fit of a built tactic to the team: score 0..100, per-side scores, stat-based reasons, better alternatives
  function evaluate(T, O, spec) {
    var ck = specChecks(spec), at = sideScore(T, O, normW(AO[spec.ap].w), ck.a), df = sideScore(T, O, normW(DO[spec.dp].w), ck.d);
    var score = Math.round((at.score + df.score) / 2), tier = score >= 75 ? "מתאים מאוד" : score >= 58 ? "מתאים" : score >= 42 ? "בינוני" : "לא מתאים";
    var items = at.items.map(function (x) { return { ok: x.ok, txt: x.txt, side: "att" }; }).concat(df.items.map(function (x) { return { ok: x.ok, txt: x.txt, side: "def" }; }));
    var alt = [];
    AKEYS.forEach(function (k) { if (k !== spec.ap) { var sc = sideScore(T, O, normW(AO[k].w), AO[k].need).score; alt.push({ kind: "att", key: k, n: AO[k].n, gain: sc - at.score }); } });
    DKEYS.forEach(function (k) { if (k !== spec.dp) { var sc = sideScore(T, O, normW(DO[k].w), DO[k].need).score; alt.push({ kind: "def", key: k, n: DO[k].n, gain: sc - df.score }); } });
    var altA = alt.filter(function (x) { return x.kind === "att"; }).sort(function (x, y) { return y.gain - x.gain; })[0];
    var altD = alt.filter(function (x) { return x.kind === "def"; }).sort(function (x, y) { return y.gain - x.gain; })[0];
    var tips = [];
    if (altA && altA.gain >= 8) { tips.push({ kind: "att", key: altA.key, txt: "בהתקפה הסגל שלכם מתאים יותר ל\"" + altA.n + "\" (ציון " + Math.min(100, at.score + altA.gain) + " במקום " + at.score + ")" }); }
    if (altD && altD.gain >= 8) { tips.push({ kind: "def", key: altD.key, txt: "בהגנה הסגל שלכם מתאים יותר ל\"" + altD.n + "\" (ציון " + Math.min(100, df.score + altD.gain) + " במקום " + df.score + ")" }); }
    var bad = items.filter(function (x) { return !x.ok; }), good = items.filter(function (x) { return x.ok; });
    var sum = !bad.length ? "כל הדרישות של הטקטיקה מכוסות בסגל שלכם." : bad.length === items.length ? "הסגל לא מכסה אף דרישה של הטקטיקה, כדאי לשקול משהו אחר." : "מכסים " + good.length + " מתוך " + items.length + " דרישות. הנקודה הכי חלשה: " + bad.sort(function (x, y) { return y.gap - x.gap; })[0].txt + ".";
    return { score: score, tier: tier, att: at.score, def: df.score, items: items, tips: tips, sum: sum, edge: Math.round(((at.mine - at.opp) + (df.mine - df.opp)) * 5) / 10 };
  }
  // the spec (attack, defence, line, tempo) behind any catalogue entry, so built-in tactics can be scored like custom ones
  function specOf(k) {
    var c = CAT[k]; if (!c) { return null; }
    if (c.spec) { return c.spec; }
    var p = c.p || {};
    return { ap: c.ap === "pressWin" ? "build" : c.ap, dp: c.dp, line: p.line > 0.05 ? "high" : (p.line < -0.05 ? "low" : "mid"), tempo: p.tempo >= 1.08 ? "fast" : (p.tempo <= 0.88 ? "slow" : "norm"), wide: "norm" };
  }
  var customN = 0;
  function addCustom(spec, name, key) {
    var k = key || "c" + (++customN);
    if (key) { var nn = parseInt(String(key).slice(1), 10); if (nn > customN) { customN = nn; } }
    var p = { tempo: TEMPO_V[spec.tempo] || 1 };
    if (spec.line && spec.line !== "mid") { p.line = LINE_V[spec.line]; }
    if (spec.wide && spec.wide !== "norm") { p.w = WIDE_V[spec.wide]; }
    CAT[k] = { n: name, ap: spec.ap, dp: spec.dp, p: p, w: specW(spec), custom: true, spec: JSON.parse(JSON.stringify(spec)) };
    DESC[k] = [AO[spec.ap].d, DO[spec.dp].d];
    return k;
  }
  function removeCustom(key) { if (CAT[key] && CAT[key].custom) { delete CAT[key]; delete DESC[key]; } }

  // list grouping for the strategy picker (every strategy appears once)
  var GROUPS = [
    { id: "press", n: "לחץ", keys: ["press", "counterpress", "trigger", "highline", "total"] },
    { id: "def", n: "הגנה", keys: ["defend", "midblock", "manmark", "libero", "funnel", "trap", "physical"] },
    { id: "build", n: "בנייה והחזקה", keys: ["possession", "buildup", "midfield", "playmaker", "wall", "stepup"] },
    { id: "fast", n: "מהיר וישיר", keys: ["counter", "direct", "targetman", "through", "longshot", "attack"] },
    { id: "wing", n: "אגפים ואחד על אחד", keys: ["wings", "switchplay", "overload", "dribble1v1", "star", "decoy"] }
  ];
  function idleSet(w, mode, instant) { return begin(w, mode, false, instant); }
  return { CAT: CAT, KEYS: KEYS, DESC: DESC, AN: AN, DT: DT, pitchSize: pitchSize, create: create, begin: begin, step: step, snapshots: snapshots, recommend: recommend, idleSet: idleSet, startFor: startFor, outfield: outfield, markerOf: markerOf, modeWhy: modeWhy, means: means, GROUPS: GROUPS, AO: AO, DO: DO, AKEYS: AKEYS, DKEYS: DKEYS, evaluate: evaluate, specOf: specOf, addCustom: addCustom, removeCustom: removeCustom };
})();
/* SIM:ENGINE END */
