/* GROUP BEGIN */
  // ---- groups: a captain and members share one roster, the game and the ratings (Firebase) ----
  var GCFG = {
    apiKey: "AIzaSyBV57F1tORvrZSo7RGwRZti20TJioj0IhQ",
    authDomain: "captain-d343f.firebaseapp.com",
    projectId: "captain-d343f",
    storageBucket: "captain-d343f.firebasestorage.app",
    messagingSenderId: "114855872867",
    appId: "1:114855872867:web:79e8561a38bd2c73d06b56"
  };
  var GKEY = "captain-group"; // { code, role, name } of the group this device belongs to
  var GABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var G = { me: null, fb: null, db: null, auth: null, uid: null, group: null, members: null, roster: null, match: null, history: null, rsvps: null, ratings: null, myRsvp: null, myRating: null, ready: false, dirty: false, timer: null, subs: [], rateSub: null, rateGame: "" };

  // groups need a real web page: the Claude viewer frame and local files cannot reach Firebase
  function gCan() {
    try { if (window.self !== window.top) { return false; } } catch (e) { return false; }
    return /^https?:/.test(location.protocol);
  }
  function gRead() {
    try {
      var d = JSON.parse(localStorage.getItem(GKEY) || "null");
      return d && d.code && d.role ? d : null;
    } catch (e) { return null; }
  }
  function gStore(d) {
    try {
      if (d) { localStorage.setItem(GKEY, JSON.stringify(d)); } else { localStorage.removeItem(GKEY); }
    } catch (e) { console.log("storage unavailable"); }
  }
  function gScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = function () { s.remove(); bad(new Error("load " + src)); };
      document.head.appendChild(s);
    });
  }
  var gLoading = null;
  function gFirebase() {
    if (gLoading) { return gLoading; }
    gLoading = gScript("vendor/firebase-app-compat.js").then(function () {
      return Promise.all([gScript("vendor/firebase-auth-compat.js"), gScript("vendor/firebase-firestore-compat.js")]);
    }).then(function () {
      var fb = window.firebase;
      if (!fb.apps.length) { fb.initializeApp(GCFG); }
      G.fb = fb; G.auth = fb.auth(); G.db = fb.firestore();
      var emu = false;
      try { emu = location.hostname === "localhost" && localStorage.getItem("captain-emu") === "1"; } catch (e) { emu = false; }
      if (emu) {
        G.auth.useEmulator("http://localhost:9099", { disableWarnings: true });
        G.db.useEmulator("localhost", 8085);
      }
      return new Promise(function (ok) {
        var off = G.auth.onAuthStateChanged(function (u) { off(); G.uid = u ? u.uid : null; ok(); });
      });
    }).catch(function (e) { gLoading = null; throw e; });
    return gLoading;
  }
  function gAnon() {
    if (G.auth.currentUser) { G.uid = G.auth.currentUser.uid; return Promise.resolve(); }
    return G.auth.signInAnonymously().then(function (r) { G.uid = r.user.uid; });
  }
  function gGoogle() {
    var u = G.auth.currentUser;
    if (u && !u.isAnonymous) { G.uid = u.uid; return Promise.resolve(); }
    return G.auth.signInWithPopup(new G.fb.auth.GoogleAuthProvider()).then(function (r) { G.uid = r.user.uid; });
  }
  function gDoc(path) { return G.db.doc("groups/" + G.me.code + (path ? "/" + path : "")); }
  function gErrText(e) {
    var c = (e && e.code) || "";
    console.log("group error: " + c + " " + (e && e.message));
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") { return "חלון ההתחברות נסגר. לחץ שוב."; }
    if (c === "auth/popup-blocked") { return "הדפדפן חסם את חלון ההתחברות. אפשר חלונות קופצים ולחץ שוב."; }
    if (c === "auth/operation-not-supported-in-this-environment" || c === "auth/web-storage-unsupported") { return "אי אפשר להתחבר מכאן. פתח את הקישור בכרום או בספארי."; }
    if (c === "auth/invalid-email") { return "האימייל לא כתוב נכון."; }
    if (c === "auth/weak-password") { return "הסיסמה צריכה לפחות 6 תווים."; }
    if (c === "auth/wrong-password" || c === "auth/invalid-credential" || c === "auth/invalid-login-credentials" || c === "auth/user-not-found") { return "האימייל או הסיסמה לא נכונים."; }
    if (c === "auth/too-many-requests") { return "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות."; }
    if (c === "auth/operation-not-allowed") { return "כניסה באימייל עוד לא הופעלה בפרויקט."; }
    if (c === "no-account-group") { return "אין קבוצה בחשבון הזה."; }
    if (c === "permission-denied") { return "אין הרשאה. ייתכן שהוסרת מהקבוצה."; }
    return "אין חיבור כרגע. בדוק את האינטרנט ונסה שוב.";
  }
  function gNewCode() {
    var out = "", r = new Uint8Array(6);
    do {
      crypto.getRandomValues(r);
      out = "";
      for (var i = 0; i < 6; i++) { out += GABC.charAt(r[i] % GABC.length); }
    } while (!/[A-Z]/.test(out) || !/[0-9]/.test(out));
    return out;
  }
  function gInviteUrl() { return location.origin + location.pathname + "#g=" + G.me.code; }
  function gWa(text) { return "https://wa.me/?text=" + encodeURIComponent(text); }
  function gCopy(obj) { return JSON.parse(JSON.stringify(obj)); }
  function gBtn(cls, text, fn) {
    var b = el("button", cls, text);
    b.type = "button";
    if (fn) { b.addEventListener("click", fn); }
    return b;
  }
  function gLink(cls, text, href) {
    var a = el("a", cls, text);
    a.href = href; a.target = "_blank"; a.rel = "noopener";
    return a;
  }
  function gField(label, attrs) {
    var w = el("label", "gfield");
    w.appendChild(el("span", "", label));
    var i = el("input");
    for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) { i.setAttribute(k, attrs[k]); } }
    w.appendChild(i);
    return { wrap: w, input: i };
  }
  function gName(v) { return String(v || "").replace(/^\s+|\s+$/g, "").slice(0, 30); }

  // ---- entry screens: open a group, join one, or use the app alone ----
  function gScreen(sub) {
    document.body.classList.remove("storymode");
    document.body.classList.add("viewer");
    var host = $("viewer");
    host.textContent = "";
    host.hidden = false;
    var top = el("div", "vtop");
    var mk = document.querySelector(".mast .logo");
    if (mk) { var mk2 = mk.cloneNode(true); mk2.setAttribute("class", "vlogo"); top.appendChild(mk2); }
    top.appendChild(el("h1", "", "קפטן"));
    top.appendChild(el("span", "", sub));
    host.appendChild(top);
    var body = el("div", "gbody");
    host.appendChild(body);
    window.scrollTo(0, 0);
    return body;
  }
  // the start screen: a scroll story (ball, the split, what you get, sign up)
  var gStoryOff = null;
  function gBall() {
    var parts = [["circle", { cx: 100, cy: 100, r: 96, "class": "skin" }]];
    function penta(cx, cy, r, turn) {
      var pts = [];
      for (var i = 0; i < 5; i++) {
        var a = (turn + i * 72) * Math.PI / 180;
        pts.push((cx + r * Math.sin(a)).toFixed(1) + "," + (cy - r * Math.cos(a)).toFixed(1));
      }
      parts.push(["polygon", { points: pts.join(" "), "class": "patch" }]);
    }
    penta(100, 100, 30, 0);
    for (var i = 0; i < 5; i++) {
      var a = i * 72 * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a);
      parts.push(["path", { d: "M" + (100 + 30 * x) + " " + (100 + 30 * y) + "L" + (100 + 62 * x) + " " + (100 + 62 * y), "class": "seam" }]);
      penta(100 + 82 * x, 100 + 82 * y, 21, 180 + i * 72);
    }
    var ball = el("div", "sball");
    ball.appendChild(mkSvg("0 0 200 200", parts, "sball-skin"));
    ball.appendChild(el("i", "sball-shade"));
    return ball;
  }
  function gEntry(box) {
    var acts = el("div", "hacts");
    acts.appendChild(gBtn("gbig", "פתח קבוצה", gShowCreate));
    acts.appendChild(gBtn("gbig alt", "הצטרף לקבוצה", function () { gShowJoin(""); }));
    box.appendChild(acts);
  }
  function gEase(p, from, to) {
    var t = Math.max(0, Math.min(1, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }
  function gScene(cls, label) {
    var sec = el("section", "scene " + cls), pin = el("div", "pin");
    sec.setAttribute("aria-label", label);
    sec.appendChild(pin);
    return { sec: sec, pin: pin };
  }
  function gShowStart() {
    var body = gScreen("חלוקת כוחות לכדורגל");
    var still = calm();
    body.className = "story" + (still ? " still" : "");
    document.body.classList.add("storymode");
    $("viewer").querySelector(".vtop").appendChild(gBtn("toplogin", "התחברות", gShowReturn));

    // 1: the ball
    var a = gScene("s-hero", "קפטן");
    var halves = el("i", "halves"); // orange against blue, turning together with the ball
    a.pin.appendChild(halves);
    a.pin.appendChild(el("i", "scrim"));
    a.pin.appendChild(el("b", "giant", "קפטן"));
    var ball = gBall();
    a.pin.appendChild(ball);
    var copy = el("div", "herocopy");
    var h = el("h2", "hhead");
    h.appendChild(el("span", "", "כוחות שווים."));
    h.appendChild(el("span", "hl", "בלי ויכוחים."));
    copy.appendChild(h);
    gEntry(copy);
    a.pin.appendChild(copy);
    a.pin.appendChild(el("span", "scrollcue", "גלול למטה"));

    // 2: ten players go from one crowd to two teams and then into shape
    var b = gScene("s-split", "החלוקה");
    var words = [["מי בא?", "כל אחד מסמן מהטלפון שלו."], ["מחלקים", "שמונה תכונות לכל שחקן, ושתי קבוצות מאוזנות."], ["משחקים", "מערך, תפקיד וטקטיקה לכל צד."]];
    var titles = el("div", "splitwords");
    var wordEls = words.map(function (w) {
      var d = el("div", "word");
      d.appendChild(el("h3", "", w[0]));
      d.appendChild(el("p", "", w[1]));
      titles.appendChild(d);
      return d;
    });
    b.pin.appendChild(titles);
    var field = el("div", "field");
    field.appendChild(mkSvg("0 0 100 140", [
      ["rect", { x: 3, y: 3, width: 94, height: 134 }], ["path", { d: "M3 70H97M28 3V24H72V3M28 137V116H72V137" }], ["circle", { cx: 50, cy: 70, r: 15 }]
    ], "lines"));
    var crowd = [[30, 58], [58, 66], [44, 80], [70, 52], [24, 76], [50, 49], [66, 84], [37, 69], [76, 70], [53, 92]];
    var shape = [[50, 9], [22, 26], [78, 26], [34, 47], [66, 47], [50, 91], [22, 112], [78, 112], [34, 128], [66, 93]];
    shape[5] = [50, 131]; shape[8] = [34, 93];
    var dots = crowd.map(function (c, i) {
      var d = el("i", "dot " + (i < 5 ? "ta" : "tb"));
      field.appendChild(d);
      return d;
    });
    b.pin.appendChild(field);

    // 3: what you get, sliding sideways
    var c = gScene("s-gets", "מה מקבלים");
    c.pin.appendChild(el("h3", "getshead", "הכל אצל הקפטן"));
    var rail = el("div", "rail");
    [["טקטיקה", "לכל קבוצה תוכנית משחק לפי מי שיש בה, עם יתרונות, חסרונות וטיפים.", "k-tac"],
      ["סימולטור", "לוחצים Play ורואים את האסטרטגיה זזה על המגרש, עם כדור ובלי.", "k-sim"],
      ["דירוגים", "אחרי המשחק כולם מדרגים, והציונים נשמרים משחק אחרי משחק.", "k-rate"],
      ["וואטסאפ", "הזמנה, תזכורת והרכבים בלחיצה אחת, ישר לקבוצה שלכם.", "k-wa"]].forEach(function (k) {
      var card = el("article", "gets " + k[2]);
      var art = el("div", "getsart");
      for (var n = 0; n < 8; n++) { art.appendChild(el("i")); }
      card.appendChild(art);
      card.appendChild(el("h4", "", k[0]));
      card.appendChild(el("p", "", k[1]));
      rail.appendChild(card);
    });
    c.pin.appendChild(rail);

    // 4: the light page at the end
    var d = el("section", "s-join");
    d.appendChild(el("h3", "", "הקבוצה שלך מחכה"));
    d.appendChild(el("p", "", "קוד אחד, וכל החבר'ה בפנים."));
    gEntry(d);
    var links = el("div", "hlinks");
    links.appendChild(gBtn("gtext", "כבר יש לי קבוצה (אני הקפטן)", gShowReturn));
    links.appendChild(gBtn("gtext", "להשתמש לבד, בלי קבוצה", function () {
      try { localStorage.setItem("captain-solo", "1"); } catch (e) { console.log("storage unavailable"); }
      history.replaceState(null, "", location.pathname + location.search);
      location.reload();
    }));
    d.appendChild(links);

    [a.sec, b.sec, c.sec, d].forEach(function (x) { body.appendChild(x); });

    function progress(sec) {
      if (still) { return 1; }
      var r = sec.getBoundingClientRect(), room = r.height - window.innerHeight;
      return room > 0 ? Math.max(0, Math.min(1, -r.top / room)) : 0;
    }
    function frame() {
      queued = false;
      if (!body.isConnected) { return; }
      var p1 = still ? 0 : progress(a.sec), p2 = progress(b.sec);
      ball.style.transform = "translate(-50%, -50%) translateY(" + (p1 * 14) + "vh) scale(" + (1 + p1 * 1.7) + ")";
      ball.firstChild.style.transform = "rotate(" + (p1 * 260) + "deg)";
      a.pin.style.setProperty("--p", p1.toFixed(3));
      // the diagonal passes through the ball's centre and follows its spin
      halves.style.top = (ball.offsetTop + p1 * 0.14 * window.innerHeight) + "px";
      halves.style.transform = "translate(-50%, -50%) rotate(" + (32 + p1 * 260) + "deg)";
      var split = gEase(p2, 0.22, 0.52), form = gEase(p2, 0.6, 0.86);
      dots.forEach(function (dot, i) {
        var side = i < 5 ? [crowd[i][0] * 0.8 + 10, 14 + (crowd[i][1] - 45) * 0.9] : [crowd[i][0] * 0.8 + 10, 126 - (crowd[i][1] - 45) * 0.9];
        var x = crowd[i][0] + (side[0] - crowd[i][0]) * split, y = crowd[i][1] + (side[1] - crowd[i][1]) * split;
        x += (shape[i][0] - x) * form; y += (shape[i][1] - y) * form;
        dot.style.left = x + "%";
        dot.style.top = (y / 1.4) + "%";
        dot.classList.toggle("on", still || split > 0.15);
      });
      var at = p2 < 0.26 ? 0 : (p2 < 0.62 ? 1 : 2);
      wordEls.forEach(function (w, i) { w.classList.toggle("now", i === at); });
      if (still) { rail.style.transform = ""; return; }
      // the gallery only holds the scroll when there is something left to slide
      var wide = c.pin.clientWidth, card = Math.min(0.78 * wide, 420);
      var spare = Math.max(0, 4 * card + 3 * 22 + 0.12 * wide - wide); // from the card size, so the layout switch can't flip it back
      var flat = wide >= 900 && spare < 200; // nearly fits: show all four and skip the pinned scroll
      c.sec.classList.toggle("flat", flat);
      c.sec.style.height = flat ? "" : "calc(100vh + " + Math.round(spare * 1.1) + "px)";
      rail.style.transform = flat ? "" : "translateX(" + (progress(c.sec) * spare) + "px)";
    }
    var queued = false;
    function onScroll() {
      if (!body.isConnected) { gStoryOff(); return; }
      if (!queued) { queued = true; requestAnimationFrame(frame); }
    }
    if (gStoryOff) { gStoryOff(); }
    gStoryOff = function () { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    frame();
  }
  function gBack(body) {
    body.appendChild(gBtn("gtext", "חזרה", function () {
      if (location.hash) { history.replaceState(null, "", location.pathname + location.search); }
      location.reload();
    }));
  }
  // one submit at a time, with the error shown next to the button
  function gSubmit(body, label, run) {
    var msg = el("p", "gerr", "");
    msg.setAttribute("role", "alert");
    var b = gBtn("gbig", label, function () {
      msg.textContent = "";
      var pr = run(function (t) { msg.textContent = t; });
      if (!pr) { return; }
      b.disabled = true; b.textContent = "רגע...";
      pr.catch(function (e) { b.disabled = false; b.textContent = label; msg.textContent = gErrText(e); });
    });
    body.appendChild(b);
    body.appendChild(msg);
  }
  // a captain without Google: email and password (a new address opens an account)
  function gEmail(email, pass, mayCreate) {
    var signIn = function () { return G.auth.signInWithEmailAndPassword(email, pass); };
    var first = mayCreate ? G.auth.createUserWithEmailAndPassword(email, pass).catch(function (e) {
      if (e && e.code === "auth/email-already-in-use") { return signIn(); }
      throw e;
    }) : signIn();
    return first.then(function (r) { G.uid = r.user.uid; });
  }
  function gEmailFields(body, register) {
    body.appendChild(el("div", "gor", register ? "או הרשמה עם אימייל" : "או עם אימייל וסיסמה"));
    var em = gField("אימייל", { type: "email", dir: "ltr", autocomplete: "email", spellcheck: "false" });
    var pw = gField("סיסמה (לפחות 6 תווים)", { type: "password", dir: "ltr", autocomplete: register ? "new-password" : "current-password" });
    body.appendChild(em.wrap);
    body.appendChild(pw.wrap);
    return { email: function () { return gName(em.input.value) ? String(em.input.value).replace(/\s/g, "") : ""; }, pass: function () { return pw.input.value; } };
  }
  function gSoloRoster() {
    try {
      var d = JSON.parse(localStorage.getItem("football-split-v1") || "null");
      var list = d && d.players ? d.players : [];
      return list.filter(function (q) {
        return !SAMPLE.some(function (z) { return z[0] === q.name && JSON.stringify(z[1]) === JSON.stringify(q.a); });
      });
    } catch (e) { return []; }
  }
  function gShowCreate() {
    var body = gScreen("הרשמה ופתיחת קבוצה");
    body.appendChild(el("h2", "", "הקפטן נרשם פה"));
    var gn = gField("שם הקבוצה", { type: "text", maxlength: "30", placeholder: "למשל: יום רביעי", autocomplete: "off" });
    var mn = gField("השם שלך", { type: "text", maxlength: "30", autocomplete: "name" });
    body.appendChild(mn.wrap);
    body.appendChild(gn.wrap);
    var mine = gSoloRoster(), take = null;
    if (mine.length) {
      var lab = el("label", "gcheck");
      take = el("input"); take.type = "checkbox"; take.checked = true;
      lab.appendChild(take);
      lab.appendChild(el("span", "", "להעביר לקבוצה את הסגל שלי (" + mine.length + " שחקנים)"));
      body.appendChild(lab);
    }
    body.appendChild(el("p", "gmuted", "הקפטן פותח חשבון, כדי שהקבוצה לא תלך לאיבוד אם תחליף טלפון."));
    var open = function (signIn, err) {
      var gname = gName(gn.input.value), name = gName(mn.input.value);
      if (!gname || !name) { err("צריך שם לקבוצה ושם שלך."); return null; }
      return gFirebase().then(signIn).then(function () {
        return gCreate(gname, name, take && take.checked ? mine : [], 0);
      }).then(function () { history.replaceState(null, "", location.pathname + location.search); location.reload(); });
    };
    gSubmit(body, "המשך עם גוגל", function (err) { return open(gGoogle, err); });
    var mail = gEmailFields(body, true);
    gSubmit(body, "הירשם ופתח קבוצה", function (err) {
      if (!mail.email() || !mail.pass()) { err("צריך אימייל וסיסמה."); return null; }
      return open(function () { return gEmail(mail.email(), mail.pass(), true); }, err);
    });
    body.appendChild(gBtn("gtext", "כבר יש לי חשבון, להתחבר", gShowReturn));
    gBack(body);
    gFirebase().catch(function () { console.log("firebase not loaded yet"); });
  }
  function gCreate(gname, name, bring, tries) {
    var code = gNewCode(), ref = G.db.doc("groups/" + code);
    return ref.get().then(function (snap) {
      if (snap.exists) {
        if (tries > 4) { throw new Error("no free code"); }
        return gCreate(gname, name, bring, tries + 1);
      }
      var list = [], id = 1, linked = false;
      bring.forEach(function (q) {
        var p = { id: id++, name: q.name, a: q.a.slice(), on: q.on !== false };
        if (!linked && q.name === name) { p.uid = G.uid; linked = true; }
        list.push(p);
      });
      if (!linked) { list.unshift({ id: id++, name: name, a: [5, 5, 5, 5, 5, 5, 5, 5], on: true, uid: G.uid }); }
      var fv = G.fb.firestore.FieldValue;
      return ref.set({ name: gname, ownerUid: G.uid, created: fv.serverTimestamp() }).then(function () {
        return Promise.all([
          ref.collection("members").doc(G.uid).set({ name: name, joined: fv.serverTimestamp() }),
          ref.collection("state").doc("roster").set({ players: list, nextId: id, seen: [G.uid] }),
          ref.collection("state").doc("match").set({ phase: "idle" }),
          ref.collection("state").doc("history").set({ games: [] }),
          G.db.doc("users/" + G.uid).set({ code: code, role: "captain", name: name })
        ]);
      }).then(function () {
        try { localStorage.removeItem("football-split-v1-g-" + code); } catch (e) { console.log("storage unavailable"); }
        gStore({ code: code, role: "captain", name: name });
      });
    });
  }
  function gShowJoin(prefill) {
    var body = gScreen("הצטרפות לקבוצה");
    var cd = gField("קוד הקבוצה (6 תווים)", { type: "text", maxlength: "6", dir: "ltr", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
    cd.input.className = "gcodein";
    cd.input.value = prefill;
    cd.input.addEventListener("input", function () { cd.input.value = cd.input.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
    var mn = gField("השם שלך", { type: "text", maxlength: "30", autocomplete: "off" });
    body.appendChild(cd.wrap);
    body.appendChild(mn.wrap);
    gSubmit(body, "הצטרף", function (err) {
      var code = cd.input.value, name = gName(mn.input.value);
      if (code.length !== 6) { err("הקוד הוא 6 תווים."); return null; }
      if (!name) { err("צריך את השם שלך."); return null; }
      return gFirebase().then(gAnon).then(function () {
        return G.db.doc("groups/" + code).get();
      }).then(function (snap) {
        if (!snap.exists) { throw { code: "no-group" }; }
        var cap = snap.data().ownerUid === G.uid;
        return G.db.doc("groups/" + code + "/members/" + G.uid).set({ name: name, joined: G.fb.firestore.FieldValue.serverTimestamp() }).then(function () {
          gStore({ code: code, role: cap ? "captain" : "member", name: name });
          history.replaceState(null, "", location.pathname + location.search);
          location.reload();
        });
      }).catch(function (e) {
        if (e && e.code === "no-group") { e = null; cd.input.focus(); throw { code: "no-group" }; }
        throw e;
      }).catch(function (e) {
        if (e && e.code === "no-group") {
          err("לא מצאתי קבוצה עם הקוד הזה.");
          var b = body.querySelector(".gbig"); b.disabled = false; b.textContent = "הצטרף";
          return;
        }
        throw e;
      });
    });
    gBack(body);
    gFirebase().catch(function () { console.log("firebase not loaded yet"); });
  }
  function gShowReturn() {
    var body = gScreen("חזרה לקבוצה שלי");
    body.appendChild(el("p", "gmuted", "התחבר באותה דרך שפתחת איתה את הקבוצה."));
    var find = function (signIn) {
      return gFirebase().then(signIn).then(function () {
        return G.db.doc("users/" + G.uid).get();
      }).then(function (snap) {
        if (!snap.exists) { throw { code: "no-account-group" }; }
        var d = snap.data();
        gStore({ code: d.code, role: "captain", name: d.name });
        history.replaceState(null, "", location.pathname + location.search);
        location.reload();
      });
    };
    gSubmit(body, "התחבר עם גוגל", function () { return find(gGoogle); });
    var mail = gEmailFields(body, false);
    gSubmit(body, "התחבר עם אימייל", function (err) {
      if (!mail.email() || !mail.pass()) { err("צריך אימייל וסיסמה."); return null; }
      return find(function () { return gEmail(mail.email(), mail.pass(), false); });
    });
    var note = el("p", "gmuted", "");
    body.appendChild(gBtn("gtext", "שכחתי סיסמה", function () {
      if (!mail.email()) { note.textContent = "כתוב את האימייל למעלה ולחץ שוב."; return; }
      gFirebase().then(function () { return G.auth.sendPasswordResetEmail(mail.email()); }).then(function () {
        note.textContent = "אם יש חשבון לאימייל הזה, נשלח אליו קישור לאיפוס.";
      }, function (e) { note.textContent = gErrText(e); });
    }));
    body.appendChild(note);
    body.appendChild(gBtn("gbig alt", "אין לי חשבון, להירשם", gShowCreate));
    gBack(body);
    gFirebase().catch(function () { console.log("firebase not loaded yet"); });
  }
  function gLeave() {
    var done = function () { gStore(null); history.replaceState(null, "", location.pathname + location.search); location.reload(); };
    if (!G.db || !G.uid) { done(); return; }
    if (G.me.role === "captain") { G.auth.signOut().then(done, done); return; }
    gDoc("members/" + G.uid).delete().then(done, done);
  }
  function gLeaveBtn(text) {
    var b = gBtn("gtext", text, function () {
      if (b.getAttribute("data-sure") !== "1") {
        b.setAttribute("data-sure", "1"); b.textContent = "בטוח? לחץ שוב";
        setTimeout(function () { b.setAttribute("data-sure", "0"); b.textContent = text; }, 3000);
        return;
      }
      gLeave();
    });
    return b;
  }

  // ---- live data ----
  function gWatch(ref, fn) {
    G.subs.push(ref.onSnapshot(fn, function (e) { G.error = gErrText(e); gPaint(); }));
  }
  function gStart() {
    gFirebase().then(function () {
      if (G.me.role !== "captain") { return gAnon(); }
      return null;
    }).then(function () {
      if (!G.uid) { G.needLogin = true; gPaint(); return; }
      G.needLogin = false;
      gWatch(gDoc(""), function (s) { G.group = s.exists ? s.data() : null; gPaint(); });
      gWatch(gDoc("").collection("members"), function (s) {
        var m = {};
        s.forEach(function (d) { m[d.id] = d.data(); });
        G.members = m;
        gLinkMembers();
        gPaint();
      });
      gWatch(gDoc("state/roster"), gOnRoster);
      gWatch(gDoc("state/match"), function (s) {
        G.match = s.exists ? s.data() : null;
        gWatchGame();
        gApplyRsvps();
        gPaint();
      });
      gWatch(gDoc("state/history"), function (s) { G.history = s.exists ? s.data().games || [] : []; gPaint(); });
    }).catch(function (e) { G.error = gErrText(e); gLoading = null; gPaint(); });
  }
  // listeners that depend on the current game
  function gWatchGame() {
    var m = G.match, game = m && m.phase !== "idle" ? m.gameId : "";
    if (game === G.rateGame) { return; }
    G.rateSub && G.rateSub.forEach(function (off) { off(); });
    G.rateSub = []; G.rateGame = game;
    G.rsvps = null; G.ratings = null; G.myRsvp = null; G.myRating = null;
    if (!game) { return; }
    var noop = function (e) { console.log("game data: " + (e && e.code)); };
    if (G.me.role === "captain") {
      G.rateSub.push(gDoc("").collection("rsvp").where("gameId", "==", game).onSnapshot(function (s) {
        var r = {};
        s.forEach(function (d) { r[d.id] = d.data(); });
        G.rsvps = r; gApplyRsvps(); gPaint();
      }, noop));
      G.rateSub.push(gDoc("").collection("ratings").where("gameId", "==", game).onSnapshot(function (s) {
        var r = {};
        s.forEach(function (d) { r[d.data().by] = d.data().r; });
        G.ratings = r; G.myRating = r[G.uid] || null; gPaint();
      }, noop));
    } else {
      G.rateSub.push(gDoc("rsvp/" + G.uid).onSnapshot(function (s) {
        var d = s.exists ? s.data() : null;
        G.myRsvp = d && d.gameId === game ? d : null; gPaint();
      }, noop));
      G.rateSub.push(gDoc("").collection("ratings").where("gameId", "==", game).where("by", "==", G.uid).onSnapshot(function (s) {
        G.myRating = null;
        s.forEach(function (d) { G.myRating = d.data().r; });
        gPaint();
      }, noop));
    }
  }

  // ---- roster sync: the captain writes, members only read ----
  function gOnRoster(s) {
    var d = s.exists ? s.data() : null;
    if (G.me.role !== "captain") { G.roster = d; gPaint(); return; }
    if (s.metadata && s.metadata.hasPendingWrites) { return; }
    var first = !G.ready;
    G.ready = true;
    G.seen = (d && d.seen) || [];
    if (d && d.players && !(first && G.dirty)) {
      var byId = {};
      players.forEach(function (p) { byId[p.id] = p; });
      var next = d.players.map(function (q) {
        var p = byId[q.id];
        if (!p) { return gCopy(q); }
        p.name = q.name; p.a = q.a.slice(); p.on = q.on; p.uid = q.uid; p.rs = q.rs; p.neu = q.neu;
        return p;
      });
      var changedNow = JSON.stringify(next) !== JSON.stringify(players) || first;
      players = next;
      nextId = d.nextId || (players.length + 1);
      if (changedNow) { gLocal(); renderRoster(); renderPlan(); }
    } else { gPush(); }
    gLinkMembers();
    gApplyRsvps();
    gPaint();
  }
  function gLocal() {
    try { localStorage.setItem(KEY, JSON.stringify({ players: players, nextId: nextId })); } catch (e) { console.log("storage unavailable"); }
  }
  function gPush() {
    if (!G.me || G.me.role !== "captain") { return; }
    if (!G.ready) { G.dirty = true; return; }
    clearTimeout(G.timer);
    G.timer = setTimeout(function () {
      var seen = G.seen || [];
      players.forEach(function (p) { if (p.uid && seen.indexOf(p.uid) < 0) { seen.push(p.uid); } });
      G.seen = seen;
      gDoc("state/roster").set(gCopy({ players: players, nextId: nextId, seen: seen })).catch(function (e) { toast(gErrText(e)); });
    }, 500);
  }
  // a member who joined gets a neutral card, or is matched to a manual player with the same name
  function gLinkMembers() {
    if (!G.me || G.me.role !== "captain" || !G.ready || !G.members) { return; }
    var added = [], touched = false;
    Object.keys(G.members).forEach(function (uid) {
      var name = gName(G.members[uid].name);
      if (!name || players.some(function (p) { return p.uid === uid; })) { return; }
      var same = null;
      players.forEach(function (p) { if (!same && p.name === name && (!p.uid || !G.members[p.uid])) { same = p; } });
      if (same) { same.uid = uid; touched = true; return; }
      if ((G.seen || []).indexOf(uid) >= 0) { return; }
      var np = { id: nextId++, name: name, a: [5, 5, 5, 5, 5, 5, 5, 5], on: !(G.match && G.match.phase === "open"), uid: uid, neu: true };
      players.push(np);
      added.push(name);
      touched = true;
    });
    if (!touched) { return; }
    gLocal(); gPush(); renderRoster(); renderPlan();
    if (added.length) { toast(added.join(", ") + (added.length > 1 ? " הצטרפו לקבוצה" : " הצטרף לקבוצה")); }
  }
  // answers from the phones mark players as coming; a later tap by the captain still wins
  function gApplyRsvps() {
    if (!G.me || G.me.role !== "captain" || !G.ready || !G.rsvps || !G.match || G.match.phase !== "open") { return; }
    var touched = false;
    players.forEach(function (p) {
      var r = p.uid && G.rsvps[p.uid];
      if (!r) { return; }
      var mark = r.gameId + ":" + (r.coming ? 1 : 0);
      if (p.rs === mark) { return; }
      p.rs = mark; p.on = !!r.coming; touched = true;
    });
    if (!touched) { return; }
    gLocal(); gPush(); renderRoster(); renderPlan();
  }

  // ---- ratings ----
  function gRateForm(m, done) {
    var box = el("div", "grate");
    var sels = {};
    var mine = null;
    var list = G.me.role === "captain" ? players : ((G.roster && G.roster.players) || []);
    list.forEach(function (p) { if (p.uid === G.uid) { mine = p.id; } });
    (m.ids || []).forEach(function (id) {
      if (id === mine || !m.names[id]) { return; }
      var row = el("label", "grow");
      row.appendChild(el("span", "", m.names[id]));
      var s = el("select");
      s.setAttribute("aria-label", "ציון ל" + m.names[id]);
      var o0 = el("option", "", "-"); o0.value = ""; s.appendChild(o0);
      for (var v = 10; v >= 1; v--) { var o = el("option", "", String(v)); o.value = String(v); s.appendChild(o); }
      if (G.draft && G.draft[id]) { s.value = G.draft[id]; }
      s.addEventListener("change", function () { G.draft = G.draft || {}; G.draft[id] = s.value; });
      sels[id] = s;
      row.appendChild(s);
      box.appendChild(row);
    });
    var msg = el("p", "gerr", "");
    box.appendChild(gBtn("gbig", "שלח דירוג", function () {
      var r = {};
      Object.keys(sels).forEach(function (id) { if (sels[id].value) { r[id] = +sels[id].value; } });
      if (!Object.keys(r).length) { msg.textContent = "תן ציון לפחות לשחקן אחד."; return; }
      gDoc("ratings/" + m.gameId + "_" + G.uid).set({ gameId: m.gameId, by: G.uid, r: r }).then(function () {
        G.draft = null; toast("הדירוג נשלח"); done();
      }, function (e) { msg.textContent = gErrText(e); });
    }));
    box.appendChild(msg);
    return box;
  }
  function gHistory(uid, list) {
    var games = (G.history || []).slice().reverse();
    if (!games.length) { return null; }
    var mine = null;
    list.forEach(function (p) { if (p.uid === uid) { mine = p.id; } });
    var box = el("details", "ghist");
    box.appendChild(el("summary", "", "משחקים קודמים (" + games.length + ")"));
    games.forEach(function (g) {
      var card = el("div", "gbox");
      card.appendChild(el("b", "", g.when + (g.score ? " · " + g.score : "")));
      var av = g.avg || {};
      if (mine !== null && av[mine] !== undefined) { card.appendChild(el("p", "gme", "הציון שלך: " + f1(av[mine]))); }
      var ids = Object.keys(av).sort(function (a, b) { return av[b] - av[a]; });
      if (!ids.length) { card.appendChild(el("p", "gmuted", "לא נשלחו דירוגים.")); }
      ids.forEach(function (id) {
        var row = el("div", "grow");
        row.appendChild(el("span", "", g.names[id] || ""));
        row.appendChild(paint(el("b", "gscore", f1(av[id])), av[id]));
        card.appendChild(row);
      });
      box.appendChild(card);
    });
    return box;
  }

  // ---- captain: invite and game control above the roster ----
  function gMatchSet(m) {
    return gDoc("state/match").set(gCopy(m)).catch(function (e) { toast(gErrText(e)); throw e; });
  }
  function gOpenGame(when) {
    players.forEach(function (p) { p.on = false; delete p.rs; });
    result = null;
    save(); renderRoster(); renderPlan(); renderResult();
    gMatchSet({ phase: "open", when: when, gameId: "g" + Date.now().toString(36) });
  }
  function gSendTeams(btn) {
    if (!result || !result.teams) { toast("קודם מחלקים קבוצות"); return; }
    btn.disabled = true;
    var payload = sharePayload(), ids = [], names = {};
    result.teams.forEach(function (team) { team.forEach(function (p) { ids.push(p.id); names[p.id] = p.name; }); });
    var m = gCopy(G.match);
    packShare(payload).then(function (code) {
      m.phase = "teams"; m.share = code; m.ids = ids; m.names = names;
      return gMatchSet(m);
    }).then(function () { toast("ההרכבים נשלחו לקבוצה"); }, function () { btn.disabled = false; });
  }
  function gEndGame(score) {
    var m = gCopy(G.match);
    m.phase = "rate"; m.score = score;
    gMatchSet(m);
  }
  function gCloseRating() {
    var m = G.match, sum = {}, n = {}, avg = {};
    var all = G.ratings || {};
    Object.keys(all).forEach(function (by) {
      Object.keys(all[by]).forEach(function (id) {
        var v = +all[by][id];
        if (v >= 1 && v <= 10) { sum[id] = (sum[id] || 0) + v; n[id] = (n[id] || 0) + 1; }
      });
    });
    Object.keys(sum).forEach(function (id) { avg[id] = Math.round(sum[id] / n[id] * 10) / 10; });
    var games = (G.history || []).filter(function (g) { return g.gameId !== m.gameId; });
    games.push({ gameId: m.gameId, when: m.when, score: m.score || "", avg: avg, names: m.names || {} });
    gDoc("state/history").set({ games: games.slice(-30) }).then(function () { return gMatchSet({ phase: "idle" }); }).catch(function (e) { toast(gErrText(e)); });
  }
  function gShareRow(label, text) { return gLink("gwa", label, gWa(text)); }
  function gAvatars(members) {
    var row = el("div", "gavs");
    var ids = members ? Object.keys(members) : [];
    ids.slice(0, 6).forEach(function (uid) {
      row.appendChild(el("i", "", gName(members[uid].name).charAt(0) || "?"));
    });
    if (ids.length > 6) { row.appendChild(el("i", "more", "+" + (ids.length - 6))); }
    return row;
  }
  function gCodeTiles(code) {
    var b = gBtn("gcode", "", function () {
      var ok = function () { toast("הקוד הועתק"); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(code).then(ok, function () { toast("הקוד: " + code); }); }
      else { toast("הקוד: " + code); }
    });
    b.setAttribute("aria-label", "העתקת קוד הקבוצה " + code);
    for (var i = 0; i < code.length; i++) { b.appendChild(el("span", "", code.charAt(i))); }
    return b;
  }
  function gSteps(phase) {
    var ol = el("ol", "gsteps");
    var at = phase === "open" ? 0 : (phase === "teams" ? 1 : (phase === "rate" ? 2 : -1));
    ["מי בא", "הרכבים", "דירוג"].forEach(function (t, i) {
      var li = el("li", i === at ? "now" : (i < at ? "done" : ""), t);
      if (i === at) { li.setAttribute("aria-current", "step"); }
      ol.appendChild(li);
    });
    return ol;
  }
  function gCaptainPanel(host) {
    var club = el("div", "club");
    var idc = el("div", "clubid");
    var n = G.members ? Object.keys(G.members).length : 0;
    idc.appendChild(el("h2", "clubname", (G.group && G.group.name) || "הקבוצה שלי"));
    var who = el("div", "clubwho");
    who.appendChild(gAvatars(G.members));
    who.appendChild(el("span", "aside", !G.members ? "מתחבר..." : (n > 1 ? n + " חברים בקבוצה" : "רק אתה בינתיים")));
    idc.appendChild(who);
    club.appendChild(idc);
    host.appendChild(club);
    if (G.needLogin) {
      idc.appendChild(el("p", "gmuted", "התנתקת. התחבר כדי לסנכרן את הקבוצה."));
      idc.appendChild(gBtn("gbig", "התחבר מחדש", gShowReturn));
      host.appendChild(gLeaveBtn("יציאה מהקבוצה במכשיר הזה"));
      return;
    }
    if (G.error) { idc.appendChild(el("p", "gerr", G.error)); }
    var inv = el("div", "ginvite");
    inv.appendChild(el("small", "", "קוד הקבוצה, לחיצה מעתיקה"));
    inv.appendChild(gCodeTiles(G.me.code));
    inv.appendChild(gShareRow("שלח הזמנה בוואטסאפ", "מצטרפים לקבוצה שלנו בקפטן\nקוד: " + G.me.code + "\n" + gInviteUrl()));
    idc.appendChild(inv);

    var m = G.match || { phase: "idle" }, box = el("div", "clubgame");
    box.appendChild(gSteps(m.phase));
    if (m.phase === "idle") {
      box.appendChild(el("h3", "gamet", "המשחק הבא"));
      var when = gField("מתי ואיפה המשחק?", { type: "text", maxlength: "60", placeholder: "למשל: רביעי 19:00", autocomplete: "off" });
      when.input.value = G.when || "";
      when.input.addEventListener("input", function () { G.when = when.input.value; });
      box.appendChild(when.wrap);
      box.appendChild(gBtn("gbig", "פתח משחק", function () {
        var w = gName(when.input.value) || String(when.input.value).slice(0, 60);
        if (!w) { toast("כתוב מתי המשחק"); return; }
        G.when = "";
        gOpenGame(String(when.input.value).replace(/^\s+|\s+$/g, "").slice(0, 60));
      }));
    } else if (m.phase === "open") {
      box.appendChild(el("b", "", "משחק פתוח: " + m.when));
      var yes = [], no = [];
      players.forEach(function (p) {
        var r = p.uid && G.rsvps && G.rsvps[p.uid];
        if (r) { (r.coming ? yes : no).push(p.name); }
      });
      box.appendChild(el("p", "gmuted", "באים: " + (yes.join(", ") || "-") + " · לא באים: " + (no.join(", ") || "-")));
      box.appendChild(el("p", "gmuted", "מי שאין לו טלפון בקבוצה, מסמנים בנגיעה בכרטיס למטה. אחרי זה מחלקים קבוצות ושולחים."));
      box.appendChild(gShareRow("תזכורת בוואטסאפ", "נפתח משחק: " + m.when + "\nבאים? מסמנים כאן\n" + gInviteUrl()));
      var send = gBtn("gbig", "שלח את ההרכבים לקבוצה", function () { gSendTeams(send); });
      box.appendChild(send);
      box.appendChild(gBtn("gtext", "בטל משחק", function () { gMatchSet({ phase: "idle" }); }));
    } else if (m.phase === "teams") {
      box.appendChild(el("b", "", "ההרכבים נשלחו: " + m.when));
      box.appendChild(gShareRow("שלח בוואטסאפ", "ההרכבים ל" + m.when + " באפליקציה\n" + gInviteUrl()));
      var again = gBtn("gtext", "חילקת מחדש? שלח שוב", function () { gSendTeams(again); });
      box.appendChild(again);
      var sc = gField("תוצאה (לא חובה)", { type: "text", maxlength: "20", placeholder: "למשל: 5 - 3", autocomplete: "off" });
      sc.input.value = G.score || "";
      sc.input.addEventListener("input", function () { G.score = sc.input.value; });
      box.appendChild(sc.wrap);
      box.appendChild(gBtn("gbig", "המשחק נגמר, פתח דירוג", function () { G.score = ""; gEndGame(sc.input.value.slice(0, 20)); }));
    } else {
      var count = G.ratings ? Object.keys(G.ratings).length : 0;
      box.appendChild(el("b", "", "דירוג פתוח: " + m.when));
      box.appendChild(el("p", "gmuted", count + " דירגו עד עכשיו"));
      box.appendChild(gShareRow("תזכורת לדרג", "המשחק נגמר, נכנסים לדרג את השחקנים\n" + gInviteUrl()));
      if (G.myRating) { box.appendChild(el("p", "gme", "הדירוג שלך נשלח")); }
      else { box.appendChild(gRateForm(m, gPaint)); }
      box.appendChild(gBtn("gbig alt", "סגור דירוג ושמור", gCloseRating));
    }
    club.appendChild(box);
    var h = gHistory(G.uid, players);
    if (h) { host.appendChild(h); }
    host.appendChild(gLeaveBtn("יציאה מהקבוצה במכשיר הזה"));
  }

  // ---- member screen ----
  function gCard(p) {
    var c = el("div", "gcard");
    var top = el("div", "grow");
    top.appendChild(el("span", "", p.name));
    top.appendChild(paint(el("b", "gscore", f1(overall(p.a))), overall(p.a)));
    c.appendChild(top);
    var bars = el("div", "gbars");
    p.a.forEach(function (v, i) {
      var b = el("i");
      b.style.background = heatBg(v);
      b.style.height = (v * 10) + "%";
      b.title = ATTRS[i] + " " + fmtV(v);
      bars.appendChild(b);
    });
    c.appendChild(bars);
    return c;
  }
  function gViewTeams(share) {
    unpackShare(share).then(function (d) {
      G.viewing = true;
      showViewer(d);
      var back = gBtn("gbackbtn", "חזרה לקבוצה", function () { back.remove(); G.viewing = false; gPaint(); });
      document.body.appendChild(back);
      window.scrollTo(0, 0);
    }, function () { toast("ההרכבים לא נפתחו"); });
  }
  function gMemberPaint() {
    if (G.viewing) { return; }
    var y = window.scrollY;
    var body = gScreen((G.group && G.group.name) || "הקבוצה שלי");
    if (G.error) { body.appendChild(el("p", "gerr", G.error)); }
    if (!G.members) {
      body.appendChild(el("p", "gmuted", "מתחבר..."));
      body.appendChild(gLeaveBtn("יציאה מהקבוצה"));
      return;
    }
    if (!G.members[G.uid]) {
      body.appendChild(el("p", "gerr", "אתה כבר לא בקבוצה הזו."));
      body.appendChild(gLeaveBtn("חזרה למסך הראשי"));
      return;
    }
    var m = G.match || { phase: "idle" };
    var list = ((G.roster && G.roster.players) || []).slice();
    var seen = (G.roster && G.roster.seen) || [];
    // until the captain's phone picks them up, new members still show with a neutral card
    Object.keys(G.members).forEach(function (uid) {
      if (seen.indexOf(uid) >= 0 || list.some(function (p) { return p.uid === uid || p.name === G.members[uid].name; })) { return; }
      list.push({ id: -1, uid: uid, name: G.members[uid].name, a: [5, 5, 5, 5, 5, 5, 5, 5] });
    });
    var box = el("div", "gbox galert");
    if (m.phase === "open") {
      box.appendChild(el("b", "", "משחק: " + m.when));
      var row = el("div", "gyesno");
      [[true, "אני בא"], [false, "לא בא"]].forEach(function (o) {
        var b = gBtn("", o[1], function () {
          gDoc("rsvp/" + G.uid).set({ gameId: m.gameId, coming: o[0] }).catch(function (e) { toast(gErrText(e)); });
        });
        b.setAttribute("aria-pressed", String(!!G.myRsvp && G.myRsvp.coming === o[0]));
        row.appendChild(b);
      });
      box.appendChild(row);
    } else if (m.phase === "teams") {
      box.appendChild(el("b", "", "ההרכבים מוכנים: " + m.when));
      box.appendChild(gBtn("gbig", "ראה את ההרכבים", function () { gViewTeams(m.share); }));
    } else if (m.phase === "rate") {
      box.appendChild(el("b", "", "הגיע הזמן לדרג: " + m.when));
      if (G.myRating) { box.appendChild(el("p", "gme", "הדירוג שלך נשלח, תודה")); }
      else { box.appendChild(gRateForm(m, gPaint)); }
    } else {
      box.className = "gbox";
      box.appendChild(el("p", "gmuted", "אין משחק פתוח כרגע. כשהקפטן יפתח, זה יופיע כאן."));
    }
    body.appendChild(box);
    var head = el("div", "sh");
    head.appendChild(el("h2", "", "הסגל"));
    head.appendChild(el("span", "aside", list.length + " שחקנים"));
    body.appendChild(head);
    var grid = el("div", "ggrid");
    list.forEach(function (p) { var c = gCard(p); if (p.uid === G.uid) { c.className += " me"; } grid.appendChild(c); });
    body.appendChild(grid);
    var h = gHistory(G.uid, list);
    if (h) { body.appendChild(h); }
    body.appendChild(gShareRow("הזמן חבר", "מצטרפים לקבוצה שלנו בקפטן\nקוד: " + G.me.code + "\n" + gInviteUrl()));
    body.appendChild(gLeaveBtn("יציאה מהקבוצה"));
    window.scrollTo(0, y);
  }

  function gPaint() {
    if (!G.me) { return; }
    if (G.me.role !== "captain") {
      // don't rebuild the screen under an open score picker
      var a = document.activeElement;
      if (a && a.tagName === "SELECT") { return; }
      gMemberPaint();
      return;
    }
    var host = $("gsec");
    var f = document.activeElement;
    if (f && host.contains(f) && (f.tagName === "INPUT" || f.tagName === "SELECT")) { return; }
    host.textContent = "";
    gCaptainPanel(host);
  }

  // captain mode uses its own local cache, so the personal roster stays as it was
  function gCaptainBoot(me) {
    G.me = me;
    KEY = "football-split-v1-g-" + me.code;
    RKEY = "football-split-result-v1-g-" + me.code;
    try { if (!localStorage.getItem(KEY)) { localStorage.setItem(KEY, JSON.stringify({ players: [], nextId: 1 })); } } catch (e) { console.log("storage unavailable"); }
  }
  function gSoloEntry() {
    var host = $("gsec");
    host.textContent = "";
    var b = gBtn("gopen", "", gShowStart);
    b.appendChild(el("b", "", "קבוצה עם החברים"));
    b.appendChild(el("span", "", "כל אחד מסמן ומדרג מהטלפון שלו. לפתיחה או הצטרפות"));
    host.appendChild(b);
    host.hidden = false;
  }
/* GROUP END */
