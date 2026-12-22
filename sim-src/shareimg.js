  // ---- share image: line-ups and team averages drawn on a canvas, sent through the phone's share sheet ----
  function imgCanvas() {
    var n = result.teams.length, rows = Math.ceil(n / 2), W = 1080, PH = 800;
    var cmpTop = 150 + rows * PH, H = cmpTop + 132 + (ATTRS.length + 1) * 66 + 40;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var g = cv.getContext("2d"), font = getComputedStyle(document.body).fontFamily;
    g.direction = "rtl"; g.textBaseline = "middle";
    function txt(s, x, y, size, color, weight, align, max) {
      g.font = (weight || 500) + " " + size + "px " + font; g.fillStyle = color; g.textAlign = align || "center";
      if (max) { g.fillText(s, x, y, max); } else { g.fillText(s, x, y); }
    }
    function box(x, y, w, h, r, color) {
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fillStyle = color; g.fill();
    }
    var stats = result.teams.map(teamStats);
    g.fillStyle = "#0c1812"; g.fillRect(0, 0, W, H);
    txt("קפטן - ההרכבים להיום", W / 2, 76, 58, "#f0f2e8", 800);
    result.teams.forEach(function (team, ti) {
      var rot = result.rot[ti], lu = lineup(team, rot.order[rot.pos], ti), meta = TEAMS[ti];
      var w = 510, x = ti % 2 === 0 ? W - 20 - w : 20, y = 140 + Math.floor(ti / 2) * PH;
      box(x, y, w, 84, 18, meta.color);
      txt(meta.name, x + w - 24, y + 43, 42, meta.ink, 800, "right");
      txt(lu.formation + "  |  " + stats[ti].avg.toFixed(1), x + 24, y + 43, 34, meta.ink, 700, "left");
      var py = y + 96, ph = 620;
      box(x, py, w, ph, 18, "#17492c");
      g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 3;
      g.strokeRect(x + 14, py + 14, w - 28, ph - 28); g.strokeRect(x + w / 2 - 110, py + ph - 104, 220, 90);
      g.beginPath(); g.arc(x + w / 2, py + 14, 70, 0, Math.PI); g.stroke();
      function dot(name, px, pyy) {
        var cx = x + Math.max(14, Math.min(86, px)) / 100 * w, cy = py + Math.max(6, Math.min(92, pyy)) / 100 * ph - 10;
        g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.fillStyle = meta.color; g.fill();
        g.strokeStyle = "#ffffff"; g.lineWidth = 4; g.stroke();
        txt(name, cx, cy + 46, 28, "#ffffff", 700, "center", 160);
      }
      lu.starters.forEach(function (st) { dot(st.p.name, st.x, st.y); });
      dot(lu.keeper.name, lu.gkPos[1], lu.gkPos[2]);
      if (lu.bench.length) { txt("ספסל: " + lu.bench.map(function (q) { return q.name; }).join(", "), x + w / 2, py + ph + 34, 28, "#b9c4b8", 500, "center", w - 10); }
    });
    box(20, cmpTop, W - 40, H - cmpTop - 20, 18, "#132319");
    txt("ממוצעים", W / 2, cmpTop + 50, 40, "#f0f2e8", 800);
    var labels = ["כללי"].concat(ATTRS);
    labels.forEach(function (lbl, i) {
      var vals = stats.map(function (s) { return i === 0 ? s.avg : s.attrs[i - 1]; }), y = cmpTop + 152 + i * 66;
      if (n === 2) {
        txt(lbl, W / 2, y, 32, "#f0f2e8", i === 0 ? 800 : 500);
        vals.forEach(function (v, ti) {
          var len = 300 * v / 10, right = ti === 0, bx = right ? W / 2 + 105 : W / 2 - 105 - len;
          box(bx, y - 16, len, 32, 8, TEAMS[ti].color);
          txt(v.toFixed(1), right ? bx + len + 50 : bx - 50, y, 32, "#f0f2e8", 700);
        });
      } else {
        txt(lbl, W - 60, y, 32, "#f0f2e8", i === 0 ? 800 : 500, "right");
        vals.forEach(function (v, ti) {
          var cx = W - 340 - ti * (660 / n);
          box(cx - 55, y - 24, 110, 48, 10, TEAMS[ti].color);
          txt(v.toFixed(1), cx, y, 30, TEAMS[ti].ink, 700);
        });
      }
    });
    if (n === 2) {
      var a = stats[0].avg, b = stats[1].avg, p = Math.round(100 * a / (a + b));
      txt("יחס כוחות: " + TEAMS[0].name + " " + p + "% - " + (100 - p) + "% " + TEAMS[1].name, W / 2, cmpTop + 94, 28, "#b9c4b8", 600);
    }
    return cv;
  }
  function imgPreview(url) {
    var ov = el("div", "imgov");
    ov.setAttribute("style", "position:fixed;inset:0;z-index:90;background:rgba(5,10,7,.95);overflow:auto;padding:16px;text-align:center");
    var close = el("button", "", "סגירה");
    close.type = "button";
    close.addEventListener("click", function () { ov.remove(); });
    var img = el("img");
    img.src = url; img.alt = "ההרכבים והממוצעים";
    img.setAttribute("style", "display:block;width:100%;max-width:540px;margin:12px auto");
    ov.appendChild(close); ov.appendChild(el("p", "", "לחיצה ארוכה על התמונה לשמירה או שיתוף")); ov.appendChild(img);
    document.body.appendChild(ov);
  }
  function shareImage() {
    if (!result || !result.teams) { return; }
    var cv = imgCanvas();
    cv.toBlob(function (blob) {
      if (!blob) { toast("לא הצלחתי ליצור תמונה"); return; }
      var data = null;
      try {
        var file = new File([blob], "captain.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { data = { files: [file], text: buildText() }; }
      } catch (e) { console.log("file share unavailable"); }
      if (!data) { imgPreview(cv.toDataURL("image/png")); return; }
      navigator.share(data).catch(function (err) {
        if (!err || err.name !== "AbortError") { imgPreview(cv.toDataURL("image/png")); }
      });
    }, "image/png");
  }

