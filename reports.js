"use strict";
function kitColor(team) {
  return palette[team.jersey] || (/^#[a-f\d]{6}$/i.test(team.custom) ? team.custom : "#FF6B00");
}
function teamFromDraft() {
  return {
    ...state,
    format: formatOf(),
    name: value("team"),
    title: eventTitle || t("season"),
    roster: Array.from({ length: count() }, (_, i) => {
      const prefix = "p" + (i + 1);
      return {
        id: state.ref + "-" + (i + 1),
        number: Number(value(prefix + "number")),
        name: value(prefix + "name"),
        height: value(prefix + "height"),
        position: value(prefix + "position"),
      };
    }),
  };
}
function playerCards(team) {
  return `<section class="passes"><h3>${t("cards")}</h3><div class="passes-grid">${team.roster
    .map(
      (p, i) => `
 <article class="pass" style="--team:${kitColor(team)}">
 <div class="tools"><strong dir="ltr">${html(team.format || "3X3")}</strong><bdi>${html(team.tag)} · ${t("positions")[p.position]}</bdi></div>
 <div class="identity"><strong>#${p.number}</strong><div><h3><bdi>${html(p.name)}</bdi></h3><bdi>${html(team.name)}</bdi>
 <small>${t("categories")[team.category]} · ${html(p.height)} ${t("cm")}</small></div></div>
 <div class="tools"><small dir="ltr">${html(p.id)}</small>${button("card", "downloadCard", "link", team.ref + "|" + i)}</div></article>`,
    )
    .join("")}</div></section>`;
}
// Draw with browser text shaping, including Arabic ligatures and bidirectional names.
function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const rtl = state.lang === "ar";
  const rect = (x, y, width, height, c, r = 0) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(rtl ? w - x - width : x, y, width, height, r);
    ctx.fill();
  };
  const text = (value, x, y, size, color = "#fff", weight = 700, max = w - 48, center = false) => {
    ctx.fillStyle = color;
    ctx.font = weight + " " + size + "px " + (rtl ? "Cairo, Inter" : "Inter, Cairo") + ", sans-serif";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = center ? "center" : rtl ? "right" : "left";
    ctx.fillText(String(value), rtl ? w - x : x, y, max);
  };
  rect(0, 0, w, h, "#0b0f19");
  rect(0, 0, w, 7, "#ff6b00");
  return { canvas, rect, text };
}
async function saveCard(btn) {
  await document.fonts.ready;
  const [ref, index] = btn.dataset.value.split("|");
  const team = portalMode ? teamBy(ref) : teamFromDraft(),
    p = team.roster[index];
  const { canvas, rect, text } = surface(620, 360);
  rect(0, 14, 620, 10, kitColor(team));
  rect(24, 100, 572, 142, "#1b253a", 16);
  text((team.format || "3X3") + "   /   " + team.tag, 28, 72, 29, "#ff8534", 900, 230);
  text(team.title, 265, 70, 21, "#ccd8eb", 650, 320);
  text("#" + p.number, 44, 196, 64, "#ff8534", 900, 142);
  text(p.name, 208, 153, 30, "#fff", 850, 364);
  text(team.name, 208, 189, 22, "#cee0f7", 650, 364);
  text(t("positions")[p.position] + "   ·   " + p.height + " " + t("cm"), 208, 222, 18, "#47d8fa");
  text(t("categories")[team.category] + "   ·   " + t(team.division), 28, 282, 22);
  text(p.id, 28, 327, 20, "#a7b5ca", 650, 330);
  if (index === "0" || Number(index) >= starters(team.format))
    text(t(index === "0" ? "captain" : "sub"), 420, 327, 19, "#ffc94c", 800, 165);
  downloadFile(canvas.toDataURL("image/png"), p.id + ".png");
}
function reportCanvas(players = reportData().players) {
  const { team, totals, games, record } = reportData(),
    w = 540,
    h = Math.max(560, 352 + players.length * 134);
  const { canvas, rect, text } = surface(w, h);
  text((team.format || "3X3") + "   /   " + t("report"), 24, 45, 18, "#FF852B", 850, 305);
  text(team.ref, 417, 45, 14, "#bccde5", 700, 176, true);
  text(team.name, 24, 93, 36, "white", 900);
  text(
    selection
      ? matchup(games[0]) + " · " + games[0].homeScore + " – " + games[0].awayScore
      : team.title + " · " + t("allGames"),
    24,
    126,
    17,
    "#b6c7e4",
  );
  text(t("record") + "    " + record, 24, 156, 15, "#48e4ae");
  function line(y, title, s, first) {
    rect(16, y, 508, 124, first ? "#212f47" : "#151e30", 12);
    rect(16, y + 16, 4, 26, first ? "#ff6b00" : "#00d2ff", 2);
    text(title, 32, y + 36, 20, first ? "#FF852B" : "white", 780, 470);
    metricKeys.forEach((k, i) => {
      const x = 57 + 61 * i;
      text(s[k], x, y + 78, 24, statColors[i], 820, 56, true);
      text(t("columns")[i], x, y + 104, 13, "#c0cee4", 650, 55, true);
    });
  }
  line(174, t("teamTotals"), totals, true);
  players.forEach((p, i) =>
    line(
      308 + 134 * i,
      "#" + p.number + "   " + p.name + "   ·   " + t("positions")[p.position],
      p.stats,
      false,
    ),
  );
  text(
    new Date().toLocaleDateString(state.lang === "ar" ? "ar-EG" : "en-GB") + "   /   " + team.tag,
    24,
    h - 22,
    14,
    "#95a9c7",
  );
  return canvas;
}
function rankingCanvas(team, players, individual, matches = []) {
  const {canvas,rect,text} = surface(540, 896);
  text(t("localRanking"),24,48,24,"#ff9347",850);
  text(team.name,24,90,30);
  text(team.title,24,122,18,"#c1d0e7");
  text(t("rankRules"),24,160,17,"#48e4ae");
  text(t("rankNote"),24,189,15,"#c1d0e7");
  players.forEach((p,i) => {
    const y = 210 + 128*i;
    rect(16,y,508,116,"#1a263b",14);
    text(p.rank ? t("place")+" #"+p.rank.place : t("unranked"),32,y+32,17,"#ffc25c",800,118);
    text("#"+p.number+"   "+p.name,161,y+32,20,"white",800,340);
    rankFields.forEach((key,j) => {
      text(p.rank?.[key] ?? 0,70+100*j,y+73,24,statColors[j+1],820,90,true);
      text(t(key),70+100*j,y+99,13,"#ced9eb",650,94,true);
    });
  });
  if (individual) {
    const player = players[0];
    text(t("gamePoints"),24,372,21,"#58cff4");
    matches.forEach((g,i) => {
      const s = g.stats.find(s=>s.id===player.id);
      const y=392+i*63;
      rect(16,y,508,56,"#151e30",9);
      text(matchup(g),30,y+23,16,"white",750,358);
      text(tipDate(g)+"   ·   "+t(g.status),30,y+44,13,"#bbcbe4",650,356);
      text(s.pts+" "+t("columns")[1],452,y+36,19,"#ff8534",800,110,true);
    });
    if (!matches.length) text(t("noGames"),24,424,18);
  }
  text(t("localOnly"),24,876,14,"#a6b7d4",650,360);
  text(team.tag,458,876,15,"#ff9347",800,90,true);
  return canvas;
}
async function reportFile(playerId = "") {
  await Promise.all([vendor("jspdf"), document.fonts.ready]);
  const {team, players} = reportData();
  const ranked = rankedPlayers(players);
  let pdf;
  function add(canvas) {
    const format = [canvas.width / 2, canvas.height / 2];
    if (pdf) pdf.addPage(format,"portrait");
    else pdf = new window.jspdf.jsPDF({unit:"pt",format});
    pdf.addImage(canvas.toDataURL("image/jpeg",0.94),"JPEG",0,0,...format);
  }
  if (playerId) {
    const player = ranked.find(p=>p.id===playerId);
    const games = dashboard.games.filter(g=>g.status !== "scheduled" && g.stats.some(s=>s.id===playerId));
    for (let i=0; i<Math.max(1,games.length); i+=7)
      add(rankingCanvas(team,[player],true,games.slice(i,i+7)));
  } else {
    for (let i=0;i<players.length;i+=5) add(rankingCanvas(team,ranked.slice(i,i+5),false));
    for (let i=0;i<players.length;i+=4) add(reportCanvas(players.slice(i,i+4)));
  }
  return new File([pdf.output("blob")], (playerId || dashboard.team) + "-stats.pdf", { type: "application/pdf" });
}
async function shareReport(action, playerId = "") {
  let file;
  try {
    file = await reportFile(playerId);
  } catch {
    await modal("pdfError", preview("file", t("report"), t("pdfRetry")));
    return;
  }
  return deliverReport(action, file, t("teamStats"));
}
async function deliverReport(action, file, title) {
  if (action === "share" && navigator.canShare?.({ files: [file] })) {
    try {
      if (navigator.userActivation?.isActive === false &&
          !(await ask("share","file",title,t("shareHelp")))) return;
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  downloadFile(url, file.name);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (action === "share") toast(t("attach"));
}
