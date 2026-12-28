"use strict";

function boardView() {
  if (!dashboard.team && !selectedEvent) return empty("noTournaments");
  return `<section id="playerBoard" aria-busy="true">${empty("boardLoading")}</section>`;
}

function boardCounts(board) {
  return [
    t("playerList") + " " + board.players.length,
    t("teams") + " " + board.teams,
    t("boardGames") + " " + board.games,
  ].join("   ·   ");
}

function boardRow(player) {
  const { result: r } = player;
  const place = r ? "#" + r.place : "—";
  return `<details class="board-row">
    <summary class="board-line">
      <bdi class="board-place" aria-label="${r ? t("place") + " " + r.place : t("unranked")}">${place}</bdi>
      <span class="board-name"><strong><bdi>${html(player.name)}</bdi></strong>
        <small><bdi>${html(player.team)}</bdi> · <bdi>#${player.number}</bdi>${r ? "" : " · " + t("unranked")}</small></span>
      <b class="board-award">${r?.points ?? 0}</b>
      <b class="board-score">${r?.scored ?? 0}</b>
      <span class="board-wide">${r?.played ?? 0}</span>
      <span class="board-wide">${r?.average ?? 0}</span>
      <span class="board-wide">${r?.best ?? 0}</span>
      ${icon("next")}
    </summary>
  </details>`;
}

function boardDetails(r) {
  return `<div class="board-stats">
      <small>${t("played")} ${r?.played ?? 0} · ${t("average")} ${r?.average ?? 0} · ${t("best")} ${r?.best ?? 0}</small>
      ${tiles(r?.stats ?? zero())}
    </div>`;
}

async function loadBoard() {
  const host = $("playerBoard");
  const event = dashboard.team ? teamBy(dashboard.team).event : selectedEvent;
  try {
    const board = await viewData("leaderboard", event);
    if (!host.isConnected) return;
    host.removeAttribute("aria-busy");
    host.innerHTML = `<div class="board-banner">
      <div class="eyebrow"><i></i>${t("fullBoard")}</div>
      <h2><bdi>${html(board.title)}</bdi></h2>
      <p>${boardCounts(board)}</p></div>`;
    if (!board.players.length) {
      host.insertAdjacentHTML("beforeend", empty("boardEmpty"));
      return;
    }
    vendor("jspdf").catch(() => {}); // Warm up the library for the native share sheet.
    host.insertAdjacentHTML(
      "beforeend",
      `
      <div class="tools board-export">
        <button type="button" class="primary" id="shareBoard">${icon("phone")}${t("share")}</button>
        <button type="button" class="outline" id="downloadBoard">${icon("file")}${t("download")}</button>
      </div>
      <small id="boardHelp" role="status">${t("boardPDF")} ${t("shareHelp")}</small>
      <div class="tools board-controls">${searchBox("boardSearch", "boardFind", "")}
        <button type="button" id="boardExpand" class="link">${t("boardAll")}</button>
      </div>
      <div class="board-table">
        <div class="board-line board-labels">
          <span>${t("place")}</span><span>${t("boardPlayer")}</span>
          <span class="board-award">${t("points")}</span><span class="board-score">${t("scored")}</span>
          <span class="board-wide">${t("played")}</span><span class="board-wide">${t("average")}</span>
          <span class="board-wide">${t("best")}</span>
        </div>
        ${board.players.map(boardRow).join("")}
        <p class="empty" id="boardMissing" hidden>${t("boardNoMatch")}</p>
      </div>
      <p class="note">${t("rankHelp")} ${t("localOnly")}</p>`,
    );
    const rows = Array.from(host.querySelectorAll(".board-row"));
    const expand = $("boardExpand");
    const visible = () => rows.filter((row) => !row.hidden);
    const updateExpand = () => {
      const filtered = visible();
      expand.disabled = !filtered.length;
      expand.textContent = t(filtered.length && filtered.every((row) => row.open) ? "boardLess" : "boardAll");
    };
    $("boardSearch").oninput = (e) => {
      rows.forEach((row, i) => {
        const p = board.players[i];
        row.hidden = !matches(e.target.value, p.name, p.team, "#" + p.number);
      });
      $("boardMissing").hidden = rows.some((row) => !row.hidden);
      updateExpand();
    };
    // Build the detailed tiles only for opened players. Batch expand-all updates.
    let frame;
    rows.forEach((row, i) => {
      row.ontoggle = () => {
        if (row.open && row.childElementCount === 1)
          row.insertAdjacentHTML("beforeend", boardDetails(board.players[i].result));
        if (!frame) frame = requestAnimationFrame(() => {
          frame = null;
          if (host.isConnected) updateExpand();
        });
      };
    });
    expand.onclick = () => {
      const filtered = visible();
      const open = !filtered.every((row) => row.open);
      for (const row of filtered) row.open = open;
    };
    const exportBoard = (action) =>
      locked(async () => {
        const help = $("boardHelp"),
          previous = help.textContent;
        help.textContent = t("boardExport");
        try {
          const file = await boardFile(board);
          if (host.isConnected) await deliverReport(action, file, t("fullBoard") + " · " + board.title);
        } catch {
          await modal("pdfError", preview("file", t("fullBoard"), t("pdfRetry")));
        } finally {
          help.textContent = previous;
        }
      });
    $("shareBoard").onclick = () => exportBoard("share");
    $("downloadBoard").onclick = () => exportBoard("download");
  } catch (e) {
    if (!host.isConnected) return;
    host.removeAttribute("aria-busy");
    host.innerHTML = button("refresh", "refresh");
    showProblem(e);
  }
}

function boardPage(board, page, pages) {
  const { canvas, rect, text } = surface(540, 900);
  text(t("fullBoard"), 22, 43, 21, "#ff9347", 850, 390);
  text(board.format, 466, 43, 19, "#c1d0e7", 800, 92, true);
  text(board.title, 22, 84, 29, "#fff", 850);
  text(boardCounts(board), 22, 115, 16, "#b9cbe4");
  text(t("rankRules"), 22, 143, 15, "#48e4ae");
  board.players.slice(page * 4, page * 4 + 4).forEach((p, i) => {
    const r = p.result,
      y = 160 + i * 170;
    const gold = "#ffcf63";
    const accent = [null, gold, "#c1dbf4", "#f8a87a"][r?.place] || "#99b0ce";
    rect(14, y, 512, 159, "#172338", 14);
    rect(25, y + 12, 62, 50, "#0b1425", 9);
    text(r ? "#" + r.place : "—", 56, y + 46, 23, accent, 900, 55, true);
    text(p.name, 99, y + 30, 20, "#fff", 800, 287);
    text(p.team + "   ·   #" + p.number, 99, y + 54, 15, "#bfd0e9", 650, 287);
    text(r?.points ?? 0, 455, y + 33, 26, gold, 900, 100, true);
    text(t("points"), 455, y + 54, 13, gold, 700, 105, true);
    text(
      r
        ? t("played") +
            " " +
            r.played +
            "     ·     " +
            t("average") +
            " " +
            r.average +
            "     ·     " +
            t("best") +
            " " +
            r.best
        : t("unranked"),
      28,
      y + 86,
      15,
      "#c3d6ec",
      700,
      483,
    );
    rect(25, y + 96, 490, 55, "#0d1728", 8);
    metricKeys.forEach((k, j) => {
      const x = 56 + 61 * j;
      text(r?.stats[k] ?? 0, x, y + 121, 20, statColors[j], 820, 54, true);
      text(t("columns")[j], x, y + 141, 12, "#c5d4e7", 650, 55, true);
    });
  });
  text(t("rankNote"), 22, 859, 14, "#b9cbe4", 600, 397);
  text(t("localOnly"), 22, 883, 13, "#98abca", 600, 397);
  text(`\u2066${page + 1} / ${pages}\u2069`, 468, 876, 17, "#ff9347", 800, 94, true);
  return canvas;
}

async function boardFile(board) {
  await Promise.all([vendor("jspdf"), document.fonts.ready]);
  const pdf = new window.jspdf.jsPDF({ unit: "pt", format: [540, 900] });
  const pages = Math.ceil(board.players.length / 4);
  for (let i = 0; i < pages; i++) {
    const canvas = boardPage(board, i, pages);
    if (i) pdf.addPage([540, 900], "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.91), "JPEG", 0, 0, 540, 900);
    canvas.width = canvas.height = 0;
  }
  const name = board.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "3X3";
  return new File([pdf.output("blob")], name + "-leaderboard.pdf", { type: "application/pdf" });
}
