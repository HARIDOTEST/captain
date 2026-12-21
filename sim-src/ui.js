/* SIM:UI BEGIN - tactical simulator screen: canvas drawing, controls, strategy list. Uses SIM (engine) and app helpers. */
var simUI = (function () {
  var pick = {};          // strategy chosen per team index, kept while the page stays open
  var S = null;           // state of the open simulator
  var CSS = null;         // colours read from the page tokens

  function css(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
  function palette() {
    return { grass: css("--grass", "#14522c"), grass2: css("--grass-2", "#114826"), line: "rgba(238,240,230,0.72)", paper: css("--paper", "#0a1610"),
      ink: css("--ink", "#eef0e6"), accent: css("--accent", "#c9dc50"), accentInk: css("--accent-ink", "#0b1407"), flag: css("--flag", "#ff8478"), hi: css("--hi", "#ffd43b") };
  }

  // ---- data from the app ----
  function teamData(ti) {
    var team = result.teams[ti], rot = result.rot[ti];
    var lu = lineup(team, rot.order[rot.pos], ti);
    return {
      name: TEAMS[ti].name, color: TEAMS[ti].color, ink: TEAMS[ti].ink,
      keeper: { p: lu.keeper, a: lu.phs.gk.a, d: lu.phs.gk.d },
      starters: lu.starters.map(function (s, i) { return { p: s.p, role: s.role, a: lu.phs.st[i].a, d: lu.phs.st[i].d }; })
    };
  }
  function oppOf(ti) { return (ti + 1) % result.teams.length; }
  function missing(td) {
    if (td.starters.length < 2) { return "צריך לפחות 2 שחקני שדה ב" + td.name + " כדי להריץ סימולטור"; }
    var all = [td.keeper.p].concat(td.starters.map(function (s) { return s.p; }));
    for (var i = 0; i < all.length; i++) { if (!all[i].a || all[i].a.length !== 8) { return "חסרים ציונים ל" + all[i].name + ", אז אי אפשר להריץ סימולטור"; } }
    return "";
  }
  function seedOf(a, b) {
    var h = 7, s = a.name + "|" + b.name + "|" + a.starters.map(function (x) { return x.p.name; }).join(",") + "|" + b.starters.map(function (x) { return x.p.name; }).join(",");
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; }
    return h || 1;
  }
  function recFor(ti) { return SIM.recommend(S.td[ti], S.td[oppOf(ti)]); }
  function stratOf(ti) { return pick[ti] || recFor(ti)[0].key; }

  // ---- world control ----
  function buildWorld() {
    var me = S.ti, op = oppOf(me);
    S.mine = S.td[me]; S.opp = S.td[op];
    var f = Math.max(S.mine.starters.length, S.opp.starters.length) + 1;
    S.w = SIM.create({ f: f, teams: [S.mine, S.opp], strat: [stratOf(me), stratOf(op)], seed: seedOf(S.mine, S.opp) });
    S.state = "idle"; S.settle = 0; S.cap = ""; S.loopAt = 0; S.acc = 0; S.snap = null;
    SIM.idleSet(S.w, S.mode, true);
    if (S.still) { buildSnaps(); }
  }
  function startScene(instant) {
    SIM.begin(S.w, S.mode, true, instant);
    S.total = S.w.queue.length; S.state = "play"; S.loopAt = 0; S.lastCapTxt = null;
  }
  function buildSnaps() {
    var me = S.ti, op = oppOf(me);
    var w0 = SIM.create({ f: S.w.cfg.f, teams: [S.mine, S.opp], strat: [stratOf(me), stratOf(op)], seed: S.w.cfg.seed });
    SIM.idleSet(w0, S.mode, true);
    var first = { cap: { txt: S.mode === "att" ? "המערך עם כדור" : "המערך בלי כדור", why: SIM.DESC[stratOf(me)][S.mode === "att" ? 0 : 1] }, ev: null, ball: { x: w0.ball.x, y: w0.ball.y, z: 0 },
      pl: w0.players.map(function (p) { return { id: p.id, x: p.x, y: p.y }; }), paths: [], runs: [], att: w0.att };
    S.snaps = [first].concat(SIM.snapshots(S.w.cfg, S.mode));
    S.si = 0; S.snapBase = w0;
  }

  // ---- drawing ----
  function layout() {
    var st = S.stage, cw = st.clientWidth, ch = st.clientHeight, dpr = window.devicePixelRatio || 1;
    S.cw = cw; S.ch = ch;
    S.canvas.width = Math.round(cw * dpr); S.canvas.height = Math.round(ch * dpr);
    S.canvas.style.width = cw + "px"; S.canvas.style.height = ch + "px";
    S.dpr = dpr;
    var W = S.w.W, L = S.w.L, mg = 2.4;
    S.mg = mg; S.k = Math.min(cw / (W + 2 * mg), ch / (L + 2 * mg));
    S.ox = (cw - W * S.k) / 2; S.oy = (ch - L * S.k) / 2;
  }
  function X(x) { return S.ox + x * S.k; }
  function Y(y) { return S.oy + y * S.k; }

  function drawPitch(c) {
    var w = S.w, W = w.W, L = w.L, k = S.k, i;
    c.fillStyle = CSS.paper; c.fillRect(0, 0, S.cw, S.ch);
    var n = 10, sh = L / n;
    for (i = 0; i < n; i++) { c.fillStyle = i % 2 ? CSS.grass2 : CSS.grass; c.fillRect(X(0), Y(i * sh), W * k, sh * k + 0.5); }
    c.strokeStyle = CSS.line; c.lineWidth = Math.max(1.2, 0.09 * k); c.lineJoin = "round";
    c.strokeRect(X(0), Y(0), W * k, L * k);
    c.beginPath(); c.moveTo(X(0), Y(L / 2)); c.lineTo(X(W), Y(L / 2)); c.stroke();
    c.beginPath(); c.arc(X(W / 2), Y(L / 2), 0.17 * W * k, 0, 6.2832); c.stroke();
    c.beginPath(); c.arc(X(W / 2), Y(L / 2), 0.3 * k, 0, 6.2832); c.fillStyle = CSS.line; c.fill();
    var pw = 0.62 * W, pd = 0.17 * L, gw = 0.32 * W, gd = 0.065 * L;
    [0, 1].forEach(function (e) {
      var y0 = e === 0 ? 0 : L, dr = e === 0 ? 1 : -1;
      c.strokeRect(X(W / 2 - pw / 2), Y(dr > 0 ? 0 : L - pd), pw * k, pd * k);
      c.strokeRect(X(W / 2 - gw / 2), Y(dr > 0 ? 0 : L - gd), gw * k, gd * k);
      c.beginPath(); c.arc(X(W / 2), Y(y0 + dr * pd * 0.68), 0.28 * k, 0, 6.2832); c.fill();
    });
  }
  var GOAL_W = 4.6, GOAL_D = 1.15;
  function drawGoal(c, end, age, hitX) {
    var w = S.w, k = S.k, y0 = end === 0 ? 0 : w.L, dir = end === 0 ? -1 : 1;
    var x0 = w.W / 2 - GOAL_W / 2, x1 = w.W / 2 + GOAL_W / 2, i, j;
    c.save();
    c.beginPath(); c.rect(X(x0) - 1, Math.min(Y(y0), Y(y0 + dir * GOAL_D)) - 1, GOAL_W * k + 2, GOAL_D * k + 2); c.fillStyle = "rgba(8,20,12,0.45)"; c.fill(); c.clip();
    var amp = age >= 0 ? Math.max(0, 1 - age / 1.1) : 0;
    c.strokeStyle = "rgba(238,240,230,0.5)"; c.lineWidth = 1;
    function off(px, py) {
      if (amp <= 0) { return 0; }
      var d = Math.hypot(px - hitX, py - y0) / (GOAL_W * 0.9);
      return Math.sin(age * 26 - d * 4) * amp * Math.max(0, 1 - d) * 0.55;
    }
    var nx = 9, ny = 4;
    for (i = 0; i <= nx; i++) {
      c.beginPath();
      for (j = 0; j <= ny; j++) {
        var px = x0 + (x1 - x0) * i / nx, py = y0 + dir * GOAL_D * j / ny, o = off(px, py);
        if (j === 0) { c.moveTo(X(px + o), Y(py + dir * o)); } else { c.lineTo(X(px + o), Y(py + dir * o)); }
      }
      c.stroke();
    }
    for (j = 1; j <= ny; j++) {
      c.beginPath();
      for (i = 0; i <= nx; i++) {
        var qx = x0 + (x1 - x0) * i / nx, qy = y0 + dir * GOAL_D * j / ny, o2 = off(qx, qy);
        if (i === 0) { c.moveTo(X(qx + o2), Y(qy + dir * o2)); } else { c.lineTo(X(qx + o2), Y(qy + dir * o2)); }
      }
      c.stroke();
    }
    c.restore();
    c.strokeStyle = CSS.ink; c.lineWidth = Math.max(2, 0.16 * k);
    c.beginPath(); c.moveTo(X(x0), Y(y0)); c.lineTo(X(x0), Y(y0 + dir * GOAL_D)); c.lineTo(X(x1), Y(y0 + dir * GOAL_D)); c.lineTo(X(x1), Y(y0)); c.stroke();
  }
  function arrow(c, x0, y0, x1, y1, col, dash, lw, alpha) {
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (d < 4) { return; }
    c.save(); c.globalAlpha = alpha; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.lineCap = "round";
    c.setLineDash(dash || []);
    var ux = dx / d, uy = dy / d, hx = x1 - ux * 4, hy = y1 - uy * 4;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(hx, hy); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * 8 - uy * 4, y1 - uy * 8 + ux * 4); c.lineTo(x1 - ux * 8 + uy * 4, y1 - uy * 8 - ux * 4); c.closePath(); c.fill();
    c.restore();
  }
  function drawBall(c, b) {
    var k = S.k, z = b.z || 0, r = Math.max(3.4, 0.46 * k) * (1 + z * 0.1);
    var bx = X(b.x), by = Y(b.y);
    if (z > 0.05) { c.fillStyle = "rgba(0,0,0,0.28)"; c.beginPath(); c.ellipse(bx, by + 1, r * 0.9, r * 0.55, 0, 0, 6.2832); c.fill(); by -= z * k * 0.38; }
    c.fillStyle = "#f7f8f2"; c.strokeStyle = "#0b1407"; c.lineWidth = 1.4;
    c.beginPath(); c.arc(bx, by, r, 0, 6.2832); c.fill(); c.stroke();
    c.fillStyle = "#0b1407"; c.beginPath(); c.arc(bx, by, r * 0.38, 0, 6.2832); c.fill();
  }
  function shortName(n) { return n.length > 8 ? n.slice(0, 7) + "…" : n; }
  function drawPlayer(c, p, x, y, holder) {
    var k = S.k, r = Math.max(8, 0.98 * k), col = p.side === 0 ? S.mine.color : S.opp.color, ink = p.side === 0 ? S.mine.ink : S.opp.ink;
    var px = X(x), py = Y(y);
    c.fillStyle = "rgba(0,0,0,0.22)"; c.beginPath(); c.ellipse(px, py + r * 0.7, r * 0.95, r * 0.45, 0, 0, 6.2832); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(px, py, r, 0, 6.2832); c.fill();
    c.lineWidth = p.gk ? 2.4 : 1.4; c.strokeStyle = p.gk ? CSS.hi : "rgba(238,240,230,0.85)"; c.stroke();
    if (holder) { c.lineWidth = 2; c.strokeStyle = CSS.accent; c.beginPath(); c.arc(px, py, r + 3, 0, 6.2832); c.stroke(); }
    c.fillStyle = ink; c.font = "700 " + Math.round(r * 1.05) + "px Heebo, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(p.name.charAt(0), px, py + 0.5);
  }
  function drawLabel(c, p, x, y) {
    var k = S.k, r = Math.max(8, 0.98 * k), px = X(x), py = Y(y) + r + 7;
    c.font = "600 " + (S.cw < 400 ? 10.5 : 11.5) + "px Heebo, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 3.2; c.strokeStyle = "rgba(8,20,12,0.9)"; c.lineJoin = "round";
    var t = shortName(p.name);
    c.strokeText(t, px, py); c.fillStyle = p.side === 0 ? "#fff" : "#dbe3d6"; c.fillText(t, px, py);
  }
  function chip(c, txt, x, y, bg, fg, scale) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    c.font = "900 15px Heebo, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    var tw = c.measureText(txt).width + 18;
    c.fillStyle = bg; c.beginPath(); c.rect(-tw / 2, -14, tw, 28); c.fill();
    c.fillStyle = fg; c.fillText(txt, 0, 1);
    c.restore();
  }
  function view() {
    var w = S.w;
    if (S.still) {
      var sn = S.snaps[S.si], base = S.snapBase, by = {};
      sn.pl.forEach(function (q) { by[q.id] = q; });
      return { players: base.players.map(function (p) { var q = by[p.id] || p; return { p: p, x: q.x, y: q.y }; }), ball: sn.ball, paths: sn.paths.map(function (q) { q.a = 1; return q; }), runs: sn.runs, ev: sn.ev, evAge: 9, holder: null, att: sn.att, marks: S.si === 0 };
    }
    var ps = w.players.map(function (p) { return { p: p, x: p.x, y: p.y }; });
    var paths = [];
    w.paths.forEach(function (q) { var age = w.t - q.t; if (age < 3.2) { paths.push({ x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, kind: q.kind, s: q.s, a: age < 1.2 ? 1 : 0.4 }); } });
    return { players: ps, ball: w.ball, paths: paths, runs: w.runs || [], ev: w.ev && (w.done || w.t - w.ev.t < 1.8) ? w.ev : null, evAge: w.ev ? w.t - w.ev.t : 0, holder: w.ball.owner, att: w.att, marks: S.state === "idle" || !!(w.beat && w.beat.intro) };
  }
  function draw() {
    if (!S || !S.ctx) { return; }
    var c = S.ctx, w = S.w, v = view(), i;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    drawPitch(c);
    var goalEv = v.ev && v.ev.type === "goal" ? v.ev : null;
    drawGoal(c, 0, goalEv && v.att === 0 ? v.evAge : -1, goalEv ? goalEv.x : w.W / 2);
    drawGoal(c, 1, goalEv && v.att === 1 ? v.evAge : -1, goalEv ? goalEv.x : w.W / 2);
    if (v.marks) {
      var ds = 1 - v.att, mm = w.mm[ds];
      if (mm) {
        var pos = {}; v.players.forEach(function (q) { pos[q.p.id] = q; });
        mm.pairs.forEach(function (pr) {
          var a = pos[pr.a.id], d = pos[pr.d.id];
          c.save(); c.setLineDash([3, 4]); c.strokeStyle = "rgba(238,240,230,0.45)"; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(X(d.x), Y(d.y)); c.lineTo(X(a.x), Y(a.y)); c.stroke(); c.restore();
        });
      }
    }
    if (v.marks || S.state === "play") {
      var dsd = 1 - v.att, lst = v.players.filter(function (q) { return q.p.side === dsd && !q.p.gk; });
      if (lst.length) {
        var deep = lst.slice().sort(function (a, b) { return dsd === 0 ? b.y - a.y : a.y - b.y; }).slice(0, Math.max(1, Math.ceil(lst.length / 2)));
        var ly = deep.reduce(function (t, q) { return t + q.y; }, 0) / deep.length, vv = dsd === 0 ? 1 - ly / w.L : ly / w.L;
        c.save(); c.setLineDash([7, 6]); c.strokeStyle = CSS.accent; c.globalAlpha = 0.55; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(X(0), Y(ly)); c.lineTo(X(w.W), Y(ly)); c.stroke(); c.setLineDash([]); c.globalAlpha = 0.9;
        c.fillStyle = CSS.accent; c.font = "700 10.5px Heebo, Arial, sans-serif"; c.textAlign = "right"; c.textBaseline = "bottom";
        c.fillText("קו הגנה " + (vv < 0.28 ? "נמוך" : (vv > 0.46 ? "גבוה" : "אמצע")), X(w.W) - 4, Y(ly) - 2);
        c.restore();
      }
    }
    var pc = {}; v.players.forEach(function (q) { pc[q.p.id] = q; });
    v.runs.forEach(function (r) {
      var q = pc[r.id], col = q && q.p.side === 0 ? S.mine.color : S.opp.color;
      arrow(c, X(r.x0), Y(r.y0), X(r.x1), Y(r.y1), "#ffffff", [2, 5], 1.6, 0.55);
      arrow(c, X(r.x0), Y(r.y0), X(r.x1), Y(r.y1), col, [2, 5], 1.2, 0.0);
    });
    v.paths.forEach(function (q) {
      if (q.kind === "shot") { arrow(c, X(q.x0), Y(q.y0), X(q.x1), Y(q.y1), CSS.accent, [], 2.4, 0.9 * q.a); }
      else if (q.kind === "loft") { arrow(c, X(q.x0), Y(q.y0), X(q.x1), Y(q.y1), "#ffffff", [8, 5], 1.8, 0.85 * q.a); }
      else { arrow(c, X(q.x0), Y(q.y0), X(q.x1), Y(q.y1), "#ffffff", [], 1.8, 0.85 * q.a); }
    });
    var order = v.players.slice().sort(function (a, b) { return a.y - b.y; });
    order.forEach(function (q) { drawPlayer(c, q.p, q.x, q.y, v.holder === q.p); });
    drawBall(c, v.ball);
    order.forEach(function (q) { drawLabel(c, q.p, q.x, q.y); });
    if (v.ev) {
      var e = v.ev, t = Math.min(1, v.evAge / 0.22), sc = 0.6 + 0.4 * (1 - Math.pow(1 - t, 3)), bg = e.type === "goal" ? CSS.accent : "#eef0e6", fg = "#0b1407";
      var ex = Math.max(34, Math.min(S.cw - 34, X(e.x))), ey = Math.max(22, Math.min(S.ch - 22, Y(e.y) + (e.y < w.L / 2 ? 34 : -34)));
      if (e.type !== "goal") {
        c.strokeStyle = CSS.flag; c.lineWidth = 2.2; c.globalAlpha = Math.max(0, 1 - v.evAge / 0.9);
        c.beginPath(); c.arc(X(e.x), Y(e.y), 8 + v.evAge * 34, 0, 6.2832); c.stroke(); c.globalAlpha = 1;
        bg = CSS.flag;
      }
      chip(c, e.txt, ex, ey, bg, fg, sc);
    }
  }

  // ---- loop ----
  function tick(ts) {
    if (!S) { return; }
    S.raf = requestAnimationFrame(tick);
    var dt = Math.min(0.05, (ts - (S.last || ts)) / 1000); S.last = ts;
    if (S.still) { draw(); return; }
    var runs = S.state === "play" || (S.state === "idle" && S.settle > 0);
    if (S.state === "idle" && S.settle > 0) { S.settle -= dt; }
    if (runs) {
      S.acc += dt * S.speed;
      var n = 0;
      while (S.acc >= SIM.DT && n < 12) { SIM.step(S.w, SIM.DT); S.acc -= SIM.DT; n++; }
      if (S.state === "play" && S.w.done) {
        if (!S.loopAt) { S.loopAt = S.w.t; }
        if (S.w.t - S.loopAt > 1.7) { startScene(false); }
      }
    }
    draw();
    syncCaption();
  }
  function syncCaption() {
    var w = S.w, cap = w.cap, txt = "", why = "";
    if (S.state === "idle") { txt = S.mode === "att" ? "המבנה עם כדור" : "המבנה בלי כדור"; why = SIM.DESC[stratOf(S.ti)][S.mode === "att" ? 0 : 1]; }
    else if (cap) { txt = cap.txt; why = cap.why; }
    var key = txt + "|" + why;
    if (key !== S.capKey) {
      S.capKey = key; S.ct.textContent = txt; S.cwhy.textContent = why;
      S.capBox.classList.remove("swap"); void S.capBox.offsetWidth; S.capBox.classList.add("swap");
    }
    var prog = 0;
    if (S.state !== "idle" && S.total) { prog = 1 - (w.queue.length + (w.beat ? 1 : 0)) / S.total; if (w.done) { prog = 1; } }
    S.bar.style.transform = "scaleX(" + Math.max(0, Math.min(1, prog)) + ")";
    var res = "";
    if (S.state !== "idle" && w.ev && (w.done || w.t - w.ev.t < 1.8)) { res = w.ev.txt; }
    else if (S.state !== "idle" && S.total > 2 && !w.done) { res = "שלב " + Math.max(1, Math.min(S.total, S.total - w.queue.length)) + "/" + S.total; }
    if (res !== S.resTxt) { S.resTxt = res; S.res.textContent = res; S.res.hidden = !res; }
    S.canvas.setAttribute("aria-label", "מגרש: " + S.mine.name + " מול " + S.opp.name + ". " + txt);
  }
  function syncStill() {
    var sn = S.snaps[S.si];
    S.ct.textContent = sn.cap.txt; S.cwhy.textContent = sn.cap.why;
    S.res.textContent = sn.ev ? sn.ev.txt : ""; S.res.hidden = !sn.ev;
    S.bar.style.transform = "scaleX(" + (S.si / (S.snaps.length - 1)) + ")";
    S.stepNo.textContent = (S.si + 1) + " / " + S.snaps.length;
    S.prev.disabled = S.si === 0; S.next.disabled = S.si === S.snaps.length - 1;
    S.canvas.setAttribute("aria-label", "שלב " + (S.si + 1) + " מתוך " + S.snaps.length + ". " + sn.cap.txt);
  }

  // ---- controls ----
  function setMode(m) {
    S.mode = m;
    S.segMode.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === m ? "true" : "false"); });
    if (S.still) { buildSnaps(); syncStill(); return; }
    if (S.state === "idle") { SIM.idleSet(S.w, m, false); S.settle = 3; }
    else { startScene(false); setPlayUi(); }
  }
  function setPlayUi() {
    if (!S.play) { return; }
    var playing = S.state === "play";
    S.play.setAttribute("aria-label", playing ? "השהיה" : "הפעלה");
    S.play.classList.toggle("on", playing);
    S.playTxt.textContent = playing ? "השהיה" : (S.state === "paused" ? "המשך" : "הפעלה");
    S.play.querySelector("svg").innerHTML = playing ? "<path d='M7 5v14M17 5v14'/>" : "<path d='M7 4.5v15l12-7.5z'/>";
  }
  function onPlay() {
    if (S.state === "idle") { startScene(false); }
    else if (S.state === "play") { S.state = "paused"; }
    else if (S.state === "paused") { S.state = "play"; }
    setPlayUi();
  }
  function onRestart() { startScene(false); setPlayUi(); }
  function setSpeed(v) { S.speed = v; S.segSpeed.forEach(function (b) { b.setAttribute("aria-pressed", String(parseFloat(b.dataset.v)) === String(v) ? "true" : "false"); }); }
  function setStrat(key) {
    pick[S.ti] = key; closeList(); buildWorld(); setPlayUi(); renderStratBar();
  }
  function renderStratBar() {
    var k = stratOf(S.ti), rec = recFor(S.ti), top = rec[0].key === k, row = rec.filter(function (r) { return r.key === k; })[0];
    S.stratName.textContent = SIM.CAT[k].n;
    S.stratTag.textContent = top ? "מומלץ" : (SIM.CAT[k].isNew ? "חדש" : "");
    S.stratTag.hidden = !S.stratTag.textContent;
    S.stratWhy.textContent = (top ? "מומלץ: " : "") + (row ? row.why : "");
    var op = oppOf(S.ti);
    S.oppLine.textContent = "מולם: " + S.td[op].name + " משחקים \"" + SIM.CAT[stratOf(op)].n + "\"";
  }
  function openList() {
    var rec = recFor(S.ti), cur = stratOf(S.ti);
    S.listBody.textContent = "";
    rec.forEach(function (r, i) {
      var c = SIM.CAT[r.key], b = el("button", "simrow"); b.type = "button";
      if (r.key === cur) { b.setAttribute("aria-current", "true"); }
      var top = el("span", "sr-top");
      top.appendChild(el("b", "", c.n));
      if (i < 3) { top.appendChild(el("em", "tg key", i === 0 ? "מומלץ ביותר" : "מומלץ")); }
      if (c.isNew) { top.appendChild(el("em", "tg", "חדש")); }
      b.appendChild(top);
      b.appendChild(el("span", "sr-why", r.why));
      b.appendChild(el("span", "sr-d", "עם כדור: " + SIM.DESC[r.key][0]));
      b.appendChild(el("span", "sr-d", "בלי כדור: " + SIM.DESC[r.key][1]));
      b.addEventListener("click", function () { setStrat(r.key); });
      S.listBody.appendChild(b);
    });
    S.list.hidden = false; S.list.scrollTop = 0;
    S.listBody.querySelector("[aria-current]") && S.listBody.querySelector("[aria-current]").focus({ preventScroll: true });
  }
  function closeList() { S.list.hidden = true; S.stratBtn.focus({ preventScroll: true }); }
  function setTeam(ti) {
    S.ti = ti;
    S.tabs.forEach(function (b, i) { b.setAttribute("aria-pressed", i === ti ? "true" : "false"); });
    buildWorld(); layout(); renderStratBar(); setPlayUi(); if (S.still) { syncStill(); }
  }

  function seg(parent, label, items, onPick) {
    var g = el("div", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    var arr = items.map(function (it) {
      var b = el("button", "", it[1]); b.type = "button"; b.dataset.v = it[0]; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () { onPick(it[0]); });
      g.appendChild(b); return b;
    });
    parent.appendChild(g); return arr;
  }
  function icon(path) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = path; return s; }

  function open(ti) {
    if (S) { close(); }
    var n = result.teams.length;
    var td = []; for (var i = 0; i < n; i++) { td.push(teamData(i)); }
    var miss = missing(td[ti]) || missing(td[oppOf(ti)]);
    var ov = el("div", "simov"); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "סימולטור טקטי");
    S = { ov: ov, ti: ti, td: td, mode: "att", speed: 1, still: calm(), state: "idle", acc: 0 };
    CSS = palette();

    var bar = el("div", "simbar");
    var x = el("button", "simx"); x.type = "button"; x.setAttribute("aria-label", "סגירה"); x.appendChild(icon("<path d='M6 6l12 12M18 6L6 18'/>"));
    x.addEventListener("click", close);
    bar.appendChild(x);
    bar.appendChild(el("h2", "", "סימולטור טקטי"));
    var tabs = el("div", "simtabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "בחירת קבוצה");
    S.tabs = td.map(function (t, i) {
      var b = el("button", "", t.name.replace(/^קבוצה\s*/, "")); b.type = "button"; b.style.setProperty("--tc", t.color);
      b.setAttribute("aria-pressed", i === ti ? "true" : "false");
      b.addEventListener("click", function () { setTeam(i); });
      tabs.appendChild(b); return b;
    });
    bar.appendChild(tabs);
    ov.appendChild(bar);

    if (miss) {
      var m = el("div", "simmiss"); m.appendChild(el("p", "", miss)); ov.appendChild(m);
      document.body.appendChild(ov); S.miss = true; S.prevFocus = document.activeElement; x.focus(); document.addEventListener("keydown", onKey);
      document.body.classList.add("sim-open");
      return;
    }

    var sb = el("button", "simstrat"); sb.type = "button"; sb.setAttribute("aria-haspopup", "dialog");
    var l1 = el("span", "ss-l1"); S.stratName = el("b"); S.stratTag = el("em", "tg key"); l1.appendChild(S.stratName); l1.appendChild(S.stratTag);
    l1.appendChild(el("span", "ss-ch", "החלפה"));
    S.stratWhy = el("span", "ss-why"); S.oppLine = el("span", "ss-opp");
    sb.appendChild(l1); sb.appendChild(S.stratWhy); sb.appendChild(S.oppLine);
    sb.addEventListener("click", openList);
    S.stratBtn = sb; ov.appendChild(sb);

    var stage = el("div", "simstage"); S.stage = stage;
    S.canvas = document.createElement("canvas"); S.canvas.setAttribute("role", "img"); stage.appendChild(S.canvas);
    S.ctx = S.canvas.getContext("2d");
    ov.appendChild(stage);

    var cap = el("div", "simcap"); S.capBox = cap; cap.setAttribute("aria-live", "polite");
    S.bar = el("i", "cp"); cap.appendChild(el("div", "cpw")); cap.firstChild.appendChild(S.bar);
    var row = el("div", "cr"); S.res = el("em", "res"); S.res.hidden = true; S.ct = el("b", "ct"); row.appendChild(S.res); row.appendChild(S.ct);
    S.cwhy = el("span", "cw");
    cap.appendChild(row); cap.appendChild(S.cwhy);
    ov.appendChild(cap);

    var ctl = el("div", "simctl");
    S.segMode = seg(ctl, "מצב", [["att", "עם כדור"], ["def", "בלי כדור"]], setMode);
    S.segMode[0].setAttribute("aria-pressed", "true");
    var r2 = el("div", "simrow2");
    if (S.still) {
      S.prev = el("button", "", "הקודם"); S.prev.type = "button"; S.next = el("button", "primary", "הבא"); S.next.type = "button";
      S.stepNo = el("span", "stepno", ""); S.stepNo.setAttribute("dir", "ltr");
      S.prev.addEventListener("click", function () { if (S.si > 0) { S.si--; syncStill(); } });
      S.next.addEventListener("click", function () { if (S.si < S.snaps.length - 1) { S.si++; syncStill(); } });
      r2.appendChild(S.prev); r2.appendChild(S.stepNo); r2.appendChild(S.next);
    } else {
      var rs = el("button", "simicon"); rs.type = "button"; rs.setAttribute("aria-label", "מההתחלה"); rs.appendChild(icon("<path d='M4 12a8 8 0 1 0 3-6.2M4 4v5h5'/>"));
      rs.addEventListener("click", onRestart);
      S.play = el("button", "primary simplay"); S.play.type = "button"; S.play.appendChild(icon("<path d='M7 4.5v15l12-7.5z'/>")); S.playTxt = el("span", "", "הפעלה"); S.play.appendChild(S.playTxt);
      S.play.addEventListener("click", onPlay);
      r2.appendChild(rs); r2.appendChild(S.play);
      S.segSpeed = seg(r2, "מהירות", [["0.5", "0.5x"], ["1", "1x"], ["2", "2x"]], function (v) { setSpeed(parseFloat(v)); });
      S.segSpeed[1].setAttribute("aria-pressed", "true");
    }
    ctl.appendChild(r2);
    ov.appendChild(ctl);

    var list = el("div", "simlist"); list.hidden = true; list.setAttribute("role", "dialog"); list.setAttribute("aria-label", "בחירת אסטרטגיה");
    var lh = el("div", "simbar"); var lx = el("button", "simx"); lx.type = "button"; lx.setAttribute("aria-label", "חזרה"); lx.appendChild(icon("<path d='M6 6l12 12M18 6L6 18'/>"));
    lx.addEventListener("click", closeList); lh.appendChild(lx); lh.appendChild(el("h2", "", "בחירת אסטרטגיה")); list.appendChild(lh);
    S.listBody = el("div", "simrows"); list.appendChild(S.listBody); S.list = list; ov.appendChild(list);

    document.body.appendChild(ov); document.body.classList.add("sim-open");
    S.prevFocus = document.activeElement;
    buildWorld(); layout(); renderStratBar(); setPlayUi();
    if (S.still) { syncStill(); }
    S.onResize = function () { layout(); draw(); }; window.addEventListener("resize", S.onResize);
    if (window.ResizeObserver) { S.ro = new ResizeObserver(S.onResize); S.ro.observe(S.stage); }
    document.addEventListener("keydown", onKey);
    S.raf = requestAnimationFrame(tick);
    play0();
  }
  function play0() { S.play ? S.play.focus({ preventScroll: true }) : S.next.focus({ preventScroll: true }); }
  function onKey(e) {
    if (!S) { return; }
    if (e.key === "Escape") { if (S.list && !S.list.hidden) { closeList(); } else { close(); } }
  }
  function close() {
    if (!S) { return; }
    cancelAnimationFrame(S.raf);
    window.removeEventListener("resize", S.onResize || function () {}); if (S.ro) { S.ro.disconnect(); }
    document.removeEventListener("keydown", onKey);
    S.ov.remove(); document.body.classList.remove("sim-open");
    var pf = S.prevFocus; S = null;
    if (pf && pf.focus) { try { pf.focus({ preventScroll: true }); } catch (e) { console.log("focus failed"); } }
  }
  document.addEventListener("visibilitychange", function () { if (S && document.hidden && S.state === "play") { S.state = "paused"; setPlayUi(); } });
  return { open: open, close: close, state: function () { return S; }, dev: function () { return { draw: draw, layout: layout, S: S, setStrat: setStrat, setMode: setMode, onPlay: onPlay, startScene: startScene, pick: pick }; } };
})();
/* SIM:UI END */
