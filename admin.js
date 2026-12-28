"use strict";

// The tournament selection follows the admin across the three tournament tabs.
let eventSearch = "",
  teamSearch = "";
const captainFor = (ref) => dashboard.staff.find((s) => s.team === ref);
function matches(query, ...fields) {
  return fields.some((v) =>
    String(v ?? "")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
}
function adminTop() {
  return `<div class="desk-head">
 <div><div class="eyebrow"><i></i>${t("admin")}</div><h2>${t("overview")}</h2></div>
 <div class="desk-user"><bdi>${html(dashboard.displayName || dashboard.login)}</bdi>${button("refresh", "refresh", "outline")}</div></div>`;
}
function adminNav(tabs) {
  const symbols = ["news", "trophy", "users", "ball", "standings", "card"];
  return `<nav class="tabs desk-nav">${tabs.map((k, i) => `<button data-action="tab" data-value="${k}" class="${k === tab ? "chosen" : ""}" ${k === tab ? 'aria-current="page"' : ""}>${icon(symbols[i])}${t(k)}</button>`).join("")}</nav>`;
}
function eventStatus(e) {
  return `<span class="event-status ${e.accepting ? "accepting" : ""}">${t(e.availability || (e.accepting ? "openStatus" : "closedStatus"))}</span>`;
}
function searchBox(id, key, query) {
  return `<div class="field finder"><label for="${id}" class="sr">${t(key)}</label><input id="${id}" type="search" placeholder="${t(key)}" value="${html(query)}"></div>`;
}
function eventDirectory() {
  const counts = new Map();
  for (const team of dashboard.teams) counts.set(team.event, (counts.get(team.event) || 0) + 1);
  return (
    dashboard.events
      .filter((e) => matches(eventSearch, e.title, e.venue, e.event_date))
      .map(
        (e) =>
          `<button type="button" data-action="selectEvent" data-value="${html(e.code)}" aria-pressed="${e.code === selectedEvent}">
 <span><strong>${html(e.title)}</strong><small>${[dateLabel(e.event_date) || html(e.venue), t("teams") + " " + (counts.get(e.code) || 0)].filter(Boolean).join(" · ")}</small></span>${eventStatus(e)}</button>`,
      )
      .join("") || empty("noMatches")
  );
}
function revealSelectedEvent() {
  const list = $("eventDirectory"),
    match = list.querySelector('[aria-pressed="true"]');
  if (!match) return;
  const frame = list.getBoundingClientRect(),
    item = match.getBoundingClientRect();
  if (item.right > frame.right || item.left < frame.left)
    list.scrollLeft += item.left - frame.left + (item.width - frame.width) / 2;
  if (item.bottom > frame.bottom) list.scrollTop += item.bottom - frame.bottom + 4;
}
function eventView() {
  const e = dashboard.events.find((x) => x.code === selectedEvent);
  if (!e) return `<div class="block empty-tournaments">
    <h3>${t("noTournaments")}</h3>${button("newEvent", "newTournament", "primary")}</div>`;
  const info = eventInfo(e);
  const url = location.origin + "/?event=" + encodeURIComponent(e.code);
  const teams = eventTeams(),
    refs = new Set(teams.map((x) => x.ref));
  const games = dashboard.games.filter((g) => refs.has(g.home));
  const featured =
    games.find((g) => g.status === "live") || games.find((g) => g.status === "scheduled") || games.at(-1);
  const metrics = [
    ["teams", teams.length, "teams"],
    ["playerList", teams.reduce((n, x) => n + x.roster.length, 0), "teams"],
    ["games", games.length, "games"],
    ["live", games.filter((g) => g.status === "live").length, "games"],
  ];
  return `<div class="tournament-layout">
 <aside class="directory">
 <div class="tools"><h3>${t("events")} <span class="count">${dashboard.events.length}</span></h3>
 <button type="button" class="new-event" data-action="newEvent">${icon("plus")}${t("newEvent")}</button></div>
 ${dashboard.events.length > 3 ? searchBox("eventSearch", "findEvent", eventSearch) : ""}
 <div id="eventDirectory">${eventDirectory()}</div>
 </aside>
 <div class="event-focus">
 <div class="qr-layout" id="focusEvent">
 <div class="event-main">
 <div class="event-kicker">${eventLogo(e) || icon("trophy")} <bdi>${html(e.format)}</bdi> ${t("registrationStatus")} ${eventStatus(e)}</div>
 <h3>${html(e.title)}</h3>
 ${info ? `<p>${info}</p>` : ""}
 <div class="tools">
 <button type="button" class="outline event-switch" role="switch" aria-checked="${e.active}" aria-label="${t("switchTournament")} · ${html(e.title)}" data-action="toggleEvent" data-value="${html(e.code)}">
 <span class="switch-track" aria-hidden="true"></span>${t("switchTournament")} · ${t(e.active ? "onLabel" : "offLabel")}</button>
 ${button("editEvent", "editTournament", "primary", e.code)}
 <button type="button" class="outline" data-action="editDivisions" data-value="${html(e.code)}">${t("manageDivisions")} <bdi>${enabledDivisions(e).length}/${divisions.length}</bdi></button>
 <button type="button" class="outline" data-action="editCategories" data-value="${html(e.code)}">${t("manageCategories")} <bdi>${enabledCategories(e).length}/${categories.length}</bdi></button>
 </div>
 </div>
 <div class="qr-card"><canvas id="qr" data-url="${html(url)}" aria-label="${t("scan")}"></canvas>
 <div>${button("qr", "downloadQR", "link")}${button("link", "link", "link", url)}</div></div>
 </div>
 <div class="metrics">${metrics.map(([k, n, dest]) => `<button type="button" data-action="tab" data-value="${dest}"><span>${t(k)}</span><strong>${n}</strong></button>`).join("")}</div>
 <div class="tournament-actions">
 ${button("tab", "fullBoard", "outline", "leaderboard")}
 ${button("duplicateEvent", "duplicateEvent", "outline", e.code)}
 ${deleteButton("deleteEvent", e.code, e.title)}
 </div>
 <div class="activity">
 <div><div class="tools"><h3>${t("recentTeams")}</h3>${button("tab", "viewAll", "link", "teams")}</div>
 ${
   teams
     .slice(0, 3)
     .map(
       (x) =>
         `<button class="recent" data-action="editTeam" data-value="${html(x.ref)}">${teamMark(x)}<span><strong>${html(x.name)}</strong><small>${html(x.details.p1name)}</small></span>${icon("edit")}</button>`,
     )
     .join("") || empty("noTeams")
 }</div>
 <div><div class="tools"><h3>${t(featured?.status === "live" ? "live" : featured?.status === "finished" ? "lastResult" : "nextGame")}</h3>${button("tab", "games", "link", "games")}</div>
 ${
   featured
     ? `<div class="next-game">
 ${["home", "away"]
   .map(
     (side) => `<div class="tools"><bdi>${html(teamBy(featured[side]).name)}</bdi>
 ${featured.status !== "scheduled" ? `<strong>${featured[side + "Score"]}</strong>` : ""}</div>`,
   )
   .join("")}
 <small>${tipDate(featured)} · ${html(featured.venue)}</small>
 ${button("open", "openSheet", "outline", featured.id)}</div>`
     : empty("noUpcoming")
 }</div>
 </div>
 </div></div>`;
}
function teamMark(x) {
  return `<b class="team-mark" style="--kit:${kitColor(x)}">${html(x.tag)}</b>`;
}
function teamsView() {
  return `<div class="tools team-heading"><h3>${t("teams")} <span class="count">${eventTeams().length}</span></h3>
 ${searchBox("teamSearch", "findTeam", teamSearch)}</div><div id="teamList">${teamList()}</div>`;
}
function teamList() {
  const teams = eventTeams();
  return (
    teams
      .filter((x) =>
        matches(
          teamSearch,
          x.name,
          x.tag,
          x.ref,
          x.details.city,
          x.details.p1email,
          ...x.roster.map((p) => p.name),
        ),
      )
      .map((x) => {
        const d = x.details;
        return `<article class="roster-card">
 <div class="roster-heading">${teamMark(x)}<div><h3>${html(x.name)}</h3>
 <small><bdi>${html(x.ref)}</bdi> · ${t("categories")[x.category]} · ${t(x.division)} · ${html(d.city)}</small></div>
 <div class="manage-actions">${button("editTeam", "editTeam", "outline", x.ref)}${deleteButton("deleteTeam", x.ref, x.name)}</div></div>
 <div class="roster-actions"><span>${t("captain")} · <bdi>${html(d.p1name)}</bdi></span>${button("changeCaptain", "changeCaptain", "link", x.ref)}</div>
 <details><summary>${t("playerList")} (${x.roster.length}) · ${t("cards")}</summary>
 <p><bdi>${html(d.p1email)}</bdi> · <bdi>${html(d.p1phone)}</bdi></p>
 <p>${t("payment")} · ${d.payment === "free" ? t("freeEntry") : t("methods")[d.payment]} · ${price(x.signupFee ?? categories[x.category].fee[Number(x.division === "pro")])}</p>
 ${x.roster
   .map(
     (
       p,
       i,
     ) => `<div class="player-line"><span><strong>#${p.number} · ${html(p.name)}</strong> · ${t("positions")[p.position]}
 <small>${p.height} ${t("cm")} · <bdi>${html(d["p" + (i + 1) + "dob"])}</bdi></small></span>
 ${button("editPlayer", "edit", "link", x.ref + "|" + (i + 1))}</div>`,
   )
   .join("")}
 <small>${t("accepted")}</small>${playerCards(x)}</details></article>`;
      })
      .join("") || empty(teams.length ? "noMatches" : "noTeams")
  );
}
root.addEventListener("input", (e) => {
  if (e.target.id === "eventSearch") {
    eventSearch = e.target.value;
    $("eventDirectory").innerHTML = eventDirectory();
  }
  if (e.target.id === "teamSearch") {
    teamSearch = e.target.value;
    $("teamList").innerHTML = teamList();
  }
});

function showSetupLink(ref) {
  const user = captainFor(ref);
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${t("captainAccess")}</h2><button id="dismiss" aria-label="${t("close")}">${icon("close")}</button></div>
 <div class="modal-body setup-note"><h3><bdi>${html(user.displayName)}</bdi> · <bdi>${html(ref)}</bdi></h3>
 <p><bdi>${html(user.email)}</bdi></p><p>${t("handoffHelp")}</p><small dir="ltr">${html(invitation)}</small>
 ${button("link", "link", "primary", invitation)} <span id="copyState" role="status"></span></div>`;
  $("dismiss").onclick = () => dialog.close();
  dialog.showModal();
}
function deleteButton(action, id, name) {
  return `<button type="button" class="remove-entry" data-action="${action}" data-value="${html(id)}"
    aria-label="${t(action)} · ${html(name)}">${icon("trash")}${t(action)}</button>`;
}
const practiceGame = (g) => teamBy(g.home).isMock && teamBy(g.away).isMock;
function gameDeleteButton(g) {
  if (dashboard.role !== "admin" || (g.status !== "scheduled" && !practiceGame(g))) return "";
  return deleteButton("deleteGame", g.id, matchup(g));
}
function deletionNotice(name, reason, review = "") {
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title"><bdi>${html(name)}</bdi></h2>
    <button id="dismiss" aria-label="${t("close")}">${icon("close")}</button></div>
    <p class="modal-body">${t(reason)}</p>
    <div class="actions"><button class="outline" id="cancel">${t("cancel")}</button>
    ${review ? `<button id="review-${review}" class="primary">${t(review === "teams" ? "reviewTeams" : "reviewGames")}${icon("next")}</button>` : ""}</div>`;
  $("dismiss").onclick = $("cancel").onclick = () => dialog.close();
  if (review) $("review-" + review).onclick = () => {
    dialog.close();
    teamSearch = "";
    tab = review;
    paint();
  };
  dialog.showModal();
}
function confirmDeletion(op, id) {
  if (dashboard.role !== "admin") return;
  const event = selectedEvent;
  let summary, warning, payload;
  if (op === "deleteEvent") {
    const tournament = dashboard.events.find((e) => e.code === id);
    if (!tournament || id !== event) return;
    if (eventTeams().length) return deletionNotice(tournament.title, "eventHasTeams", "teams");
    summary = `<strong><bdi>${html(tournament.title)}</bdi></strong>
      <small>${html(tournament.format)} · ${t("teams")} (0)</small>`;
    warning = "deleteEventWarning";
    payload = { event, revision: tournament.revision };
  } else if (op === "deleteTeam") {
    const team = teamBy(id), captain = captainFor(id);
    if (dashboard.games.some((g) => g.home === id || g.away === id))
      return deletionNotice(team.name, "teamHasGames", "games");
    summary = `<strong><bdi>${html(team.name)}</bdi></strong><small><bdi>${html(id)}</bdi> · ${t("playerList")} (${team.roster.length})</small>`;
    warning = "deleteTeamWarning";
    payload = { event, ref: id, userId: captain.userId, revision: captain.revision };
  } else {
    const g = dashboard.games.find((game) => game.id === id);
    const practice = practiceGame(g);
    if (!practice && g.clock.running) return deletionNotice(matchup(g), "pauseBeforeDelete");
    summary = `<strong><bdi>${html(matchup(g))}</bdi></strong>
      <small>${html(g.venue)} · ${tipDate(g)}</small><small>${t(g.status)} · <bdi>${g.homeScore} – ${g.awayScore}</bdi></small>`;
    warning = practice ? "deletePracticeWarning" : "deleteGameWarning";
    payload = { event, id, status: g.status, revision: g.revision, clockVersion: g.clock.version, confirmPractice: practice };
  }
  adminForm(t(op), `<div class="delete-summary">${summary}</div><p>${t(warning)}</p>`, op, op, () => payload, () => {
    if (op === "deleteEvent") {
      eventSearch = teamSearch = selectedEvent = "";
    } else if (op === "deleteTeam") {
      teamSearch = "";
      if (state.ref === id && event === eventCode) {
        state = initial(state.lang);
        try {
          if (JSON.parse(localStorage.getItem(key))?.ref === id) localStorage.removeItem(key);
        } catch {}
      }
    } else {
      try { sessionStorage.removeItem("draft-" + dashboard.login + id); } catch {}
    }
  });
}
function adminForm(title, fields, op, submitLabel, read, afterSave) {
  const deletedMessage = { deleteTeam: "teamDeleted", deleteGame: "gameDeleted", deleteEvent: "eventDeleted" }[op];
  const deleting = !!deletedMessage;
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${html(title)}</h2>
  <button id="dismiss" aria-label="${t("close")}" type="button">${icon("close")}</button></div>
  <form id="admin-edit" data-task="${op}"><div class="modal-body">${fields}</div>
  <div class="error" role="alert" id="editError"></div><div class="actions">
  <button type="button" id="cancel" class="outline">${t("cancel")}</button>${deleting ? `<button class="confirm-delete" type="submit">${icon("trash")}${t(submitLabel)}</button>` : submitButton(submitLabel)}</div></form>`;
  const editor = $("admin-edit");
  $("dismiss").onclick = $("cancel").onclick = () => dialog.close();
  editor.onsubmit = (event) => {
    event.preventDefault();
    locked(async () => {
      const payload = await read(Object.fromEntries(new FormData(editor)));
      if (!payload) return;
      editor.inert = true;
      $("dismiss").disabled = true;
      $("editError").textContent = "";
      let result;
      try {
        if (op === "editUser") payload.lang = state.lang;
        result = await dashboardRequest(op, payload);
      } catch (e) {
        if (e.message === "signIn") {
          dialog.close();
          throw e;
        }
        $("editError").textContent = messageFor(e);
        return;
      } finally {
        editor.inert = false;
        $("dismiss").disabled = false;
      }
      dialog.close();
      afterSave?.(payload, result);
      if (result.event) {
        selectedEvent = result.event;
        eventSearch = "";
        teamSearch = "";
      }
      if (result.setupEmail || result.invite) setInvite(result.invite, result.setupEmail || result.ref || payload.email);
      await loadDashboard(result.dashboard);
      toast(t(deletedMessage || "updated"));
      if (result.invite && result.ref) showSetupLink(result.ref);
      else if (result.setupEmail || result.invite) root.querySelector(".invitation")?.scrollIntoView({ block: "center" });
    });
  };
  dialog.showModal();
  const focusTarget = deleting ? $("cancel") : editor.querySelector("input:not([type=file])");
  focusTarget.focus({ preventScroll: true });
  editor.querySelector(".modal-body").scrollTop = 0;
  return editor;
}
function registrationSwitch(value, label, checked, hint = "") {
  return `<label><input type="checkbox" role="switch" value="${value}" ${checked ? "checked" : ""}>
    <span>${label}${hint ? `<small>${hint}</small>` : ""}</span><span class="switch-track" aria-hidden="true"></span></label>`;
}
function tournamentEditor(e = null, focusSection = "", duplicate = false) {
  const isEdit = !!e && !duplicate,
    lockedFormat = isEdit && dashboard.teams.some((x) => x.event === e.code),
    v = duplicate ? {
      ...e, active: false, title: (t("copyPrefix") + e.title).slice(0, 80),
      event_date: "", end_date: "", opens_on: "", closes_on: "",
    } : e || {};
  let logo = v.logo || "";
  const date = (id, key, val) => editInput(id, key, val, "date", 10, true);
  const number = (id, key, val, min, max, step = 1) =>
    `<div class="field"><label for="${id}">${t(key)}</label><input type="number" id="${id}" name="${id}" value="${val ?? ""}" min="${min}" max="${max}" step="${step}" ${id === "minutes" ? "required" : ""}></div>`;
  const formats = ["3X3", "5X5", "1V1"];
  const fields = `<div class="tournament-brand">
 <button id="logoPick" type="button" aria-label="${t("uploadLogo")}"><span id="logoPreview"></span></button>
 <div><h3>${t("eventLogo")}</h3><div class="logo-tools"><button id="logoChange" type="button" class="link">${t("uploadLogo")}</button>
 <button id="logoClear" type="button" class="link">${t("removePhoto")}</button></div>
 <input type="file" id="logoFile" accept="image/jpeg,image/png,image/webp" hidden></div></div>
 ${editInput(isEdit ? "titleEdit" : "title", "eventName", v.title)}
 <fieldset class="pick-format"><legend>${t("eventFormat")}</legend><div>${formats.map((f) => `<label><input type="radio" name="format" value="${f}" ${(v.format || "3X3") === f ? "checked" : ""} ${lockedFormat ? "disabled" : ""}><span><strong dir="ltr">${f}</strong><small>${rosterLabel(f)}</small></span></label>`).join("")}</div>
 ${lockedFormat ? `<small>${t("formatLocked")}</small>` : ""}</fieldset>
 <section class="tournament-group"><h3>${icon("calendar")}${t("scheduleDetails")}</h3>
 <div class="edit-grid">${date("eventDate", "startDate", v.event_date)}${date("endDate", "endDate", v.end_date)}
 ${editInput("venueEdit", "venue", v.venue, "text", 100, true)}${number("minutes", "gameMinutes", v.minutes ?? 10, 1, 120)}</div></section>
 <section class="tournament-group"><h3>${icon("users")}${t("registrationStatus")}</h3>
 <div class="edit-grid">${date("opensOn", "opensOn", v.opens_on)}${date("closesOn", "closesOn", v.closes_on)}
 ${number("teamLimit", "teamLimit", v.team_limit, 1, 10000)}
 ${combo(
   "active",
   "manualStatus",
   [
     ["yes", t("onLabel")],
     ["no", t("offLabel")],
   ],
   v.active === false ? "no" : "yes",
 )}</div>
 <small>${t("registrationHint")}</small>
 </section>
 <section class="tournament-group" id="divisionSettings" aria-labelledby="divisionsTitle">
 <h3 id="divisionsTitle">${icon("trophy")}${t("manageDivisions")}</h3>
 <div class="registration-switches">${divisions.map((id) =>
   registrationSwitch(id, t(id), enabledDivisions(v).includes(id))
 ).join("")}</div>
 <small>${t("divisionHelp")}</small>
 <fieldset class="division-fees"><legend>${t("eventFee")}</legend>
 <div class="edit-grid">${divisions.map((id) =>
   `<div class="field"><label for="${id}Fee">${t(id)}</label>
    <input type="number" name="${id}Fee" id="${id}Fee" min="0" max="99999999.99" step="0.01"
      inputmode="decimal" dir="ltr" aria-describedby="feeHelp" value="${divisionFee(v, id) ?? ""}" placeholder="${t("categoryRates")}"></div>`
 ).join("")}</div>
 <small id="feeHelp">${t("divisionFeeHelp")}</small></fieldset></section>
 <section class="tournament-group" id="categorySettings" aria-labelledby="categoriesTitle">
 <h3 id="categoriesTitle">${icon("ball")}${t("manageCategories")}</h3>
 <div class="registration-switches category-switches">${t("categories").map((label, i) =>
   registrationSwitch(i, label, enabledCategories(v).includes(String(i)), ageHint(categories[i]))
 ).join("")}</div>
 <small>${t("categoryHelp")}</small></section>
 <div class="field"><label for="description">${t("eventDescription")}</label>
 <textarea name="description" id="description" rows="3" maxlength="500" dir="auto">${html(v.description)}</textarea></div>
 <small>${t(duplicate ? "duplicateHint" : "editEventHint")}</small>`;
  const form = adminForm(
    t(duplicate ? "duplicateEvent" : isEdit ? "editTournament" : "newTournament"),
    fields,
    isEdit ? "editEvent" : "createEvent",
    isEdit ? "saveChanges" : "createEvent",
    (d) => {
      const { endDate, eventDate, opensOn, closesOn } = d;
      if (
        (endDate && (!eventDate || endDate < eventDate)) ||
        (opensOn && closesOn && opensOn > closesOn) ||
        ((endDate || eventDate) && [opensOn, closesOn].some((day) => day > (endDate || eventDate)))
      ) {
        $("editError").textContent = t("badEventDates");
        return;
      }
      return {
        ...d,
        title: (d.titleEdit || d.title || "").trim(),
        venue: d.venueEdit.trim(),
        format: d.format || v.format,
        logo,
        active: d.active === "yes",
        enabledDivisions: Array.from(form.querySelectorAll("#divisionSettings input:checked"), (input) => input.value),
        enabledCategories: Array.from(form.querySelectorAll("#categorySettings input:checked"), (input) => input.value),
        ...(isEdit ? { revision: v.revision, event: v.code } : {}),
      };
    },
  );
  if (focusSection) {
    $(focusSection).scrollIntoView({ block: "start" });
    $(focusSection).querySelector("input").focus({ preventScroll: true });
  }
  function showLogo() {
    $("logoPreview").innerHTML = logo ? eventLogo({ logo }) : icon("plus");
    $("logoClear").hidden = !logo;
  }
  showLogo();
  $("logoPick").onclick = $("logoChange").onclick = () => $("logoFile").click();
  $("logoClear").onclick = () => {
    logo = "";
    showLogo();
  };
  $("logoFile").onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    ev.target.value = "";
    const error = $("editError");
    error.textContent = "";
    form.inert = true;
    try {
      logo = await prepareAvatar(file, true);
      if (form.isConnected) showLogo();
    } catch {
      error.textContent = t("photoError");
    } finally {
      form.inert = false;
    }
  };
}
const labeledOptions = (key) => t(key).map((s, i) => [String(i), s]);
function playerFields(i, d) {
  const k = "p" + i;
  return `<fieldset class="editor-group" id="slot${i}">
 <legend>${t("player", { n: i })} <span class="badge" id="badge${i}"></span></legend>
 <div class="edit-grid">${editInput(k + "name", "name", d[k + "name"])}
 ${editInput(k + "dob", "dob", d[k + "dob"], "date")}
 ${editInput(k + "number", "number", d[k + "number"], "text", 2)}
 ${editInput(k + "height", "height", d[k + "height"], "text", 3)}
 ${combo(k + "position", "position", labeledOptions("positions"), String(d[k + "position"] ?? 0))}
 </div></fieldset>`;
}
function editTeamDialog(x, focus) {
  const d = x.details,
    user = captainFor(x.ref);
  const base = starters(x.format),
    max = maxRoster(x.format);
  let size = x.roster.length;
  const sizeLocked = dashboard.games.some(
    (g) => (x.ref === g.home || x.ref === g.away) && g.status !== "scheduled",
  );
  const fields = `<nav class="editor-nav">
 ${[
   ["identity", "teamInfo"],
   ["contact", "captain"],
   ["slot1", "playerList"],
 ]
   .map(([id, key]) => `<button type="button" data-section="${id}">${t(key)}</button>`)
   .join("")}</nav>
 <fieldset class="editor-group" id="identity"><legend>${t("teamInfo")}</legend>
 <div class="edit-grid">
 ${editInput("team", "team", d.team)}${editInput("tag", "tag", d.tag, "text", 3)}
 ${editInput("city", "city", d.city)}${combo("category", "category", labeledOptions("categories"), d.category)}
 ${combo(
   "division",
   "division",
   [
     ["rec", t("rec")],
     ["pro", t("pro")],
   ],
   d.division,
 )}
 ${combo("payment", "payment", d.payment === "free" ? [["free", t("freeEntry")]] : labeledOptions("methods"), d.payment)}
 ${combo("jersey", "jersey", [...labeledOptions("colors"), ["custom", t("custom")]], d.jersey)}
 ${editInput("custom", "custom", kitColor(x), "color")}</div></fieldset>
 <fieldset class="editor-group" id="contact"><legend>${t("captain")}</legend>
 ${combo("captainSelect", "captain", [])}
 <div class="edit-grid">${editInput("p1email", "email", d.p1email, "email")}${editInput("p1phone", "phone", d.p1phone, "tel")}</div>
 <label class="reset-option"><input type="checkbox" name="resetAccess" id="resetAccess"> ${t("replaceAccess")}</label>
 <small id="handoff" role="status"></small></fieldset>
 ${Array.from({ length: max }, (_, i) => playerFields(i + 1, d)).join("")}
 ${max === base ? "" : sizeLocked ? `<small>${t("sizeLocked")}</small>` : `<div class="reserve-tools"><button type="button" class="outline" id="substitute"></button><button type="button" class="outline" id="removeBench">${t("remove")}</button></div>`}`;
  const editor = adminForm(
    t("editTeam") + " · " + x.tag,
    fields,
    "editTeam",
    "saveChanges",
    async (data) => {
      const { captainSelect, resetAccess, ...details } = data;
      if (
        (captainSelect !== "1" || resetAccess) &&
        !(await ask("resetAccess", "person", data["p" + captainSelect + "name"], t("confirmCaptain"), "captainAccess"))
      )
        return;
      details.tag = details.tag.trim().toUpperCase();
      details.substitute = size > base;
      if (base === 5) details.rosterSize = size;
      for (const k in details) details[k] = typeof details[k] === "string" ? details[k].trim() : details[k];
      return {
        ref: x.ref,
        revision: user.revision,
        captain: Number(captainSelect),
        resetAccess: !!resetAccess,
        details,
      };
    },
    () => {
      teamSearch = "";
    },
  );
  const captain = $("captainSelect"),
    reset = $("resetAccess"),
    email = $("p1email"),
    phone = $("p1phone");
  const contacts = { 1: [email.value, phone.value] };
  let current = "1";
  const syncCaptain = () => {
    const selected = Number(current) > size ? "1" : current;
    captain.innerHTML = options(
      Array.from({ length: size }, (_, idx) => {
        const n = idx + 1;
        return [String(n), t("player", { n }) + " · " + $("p" + n + "name").value];
      }),
      selected,
    );
    if (current !== selected) switchContact();
    updateNote();
  };
  function updateNote() {
    const switching = current !== "1";
    reset.closest("label").hidden = switching || !user.enabled || user.pending;
    $("handoff").textContent = t(
      !user.enabled
        ? "disabledCaptain"
        : switching || reset.checked
          ? "handoffWarning"
          : user.pending
            ? "pendingNote"
            : "preserveAccess",
    );
    for (let i = 1; i <= max; i++) {
      const label =
        String(i) === current ? t("captain") : (i === 1 ? Number(current) : i) > base ? t("sub") : "";
      $("badge" + i).textContent = label;
      $("badge" + i).hidden = !label;
    }
  }
  function switchContact() {
    contacts[current] = [email.value, phone.value];
    current = captain.value;
    [email.value, phone.value] = contacts[current] || ["", ""];
    reset.checked = false;
    updateNote();
  }
  function setSize(n) {
    size = n;
    for (let i = base + 1; i <= max; i++) $("slot" + i).hidden = $("slot" + i).disabled = i > size;
    if ($("substitute")) {
      $("substitute").textContent = t(size === max ? "remove" : "add");
      $("removeBench").hidden = size === base || size === max;
    }
    syncCaptain();
  }
  function go(id) {
    const section = $(id);
    section.scrollIntoView({ block: "start" });
    section.querySelector("input,select").focus({ preventScroll: true });
  }
  for (const b of editor.querySelectorAll("[data-section]")) b.onclick = () => go(b.dataset.section);
  for (const input of editor.querySelectorAll("input[name$=number],input[name$=height]")) {
    input.inputMode = "numeric";
    input.pattern = "[0-9]+";
  }
  for (const input of editor.querySelectorAll("input[name$=dob]")) {
    input.min = "1900-01-01";
    input.max = today();
  }
  for (const input of editor.querySelectorAll("input[name$=name]")) input.oninput = syncCaptain;
  $("tag").pattern = "[a-zA-Z]{3}";
  $("tag").title = t("tagNote");
  $("jersey").onchange = () => {
    $("custom").closest(".field").hidden = $("jersey").value !== "custom";
  };
  $("jersey").onchange();
  captain.onchange = switchContact;
  reset.onchange = updateNote;
  if ($("substitute")) {
    const remove = async () => {
      if (await confirmRemoval($("p" + size + "name").value, size)) setSize(size - 1);
    };
    $("removeBench").onclick = remove;
    $("substitute").onclick = () => {
      if (size === max) return remove();
      setSize(size + 1);
      go("slot" + size);
    };
  }
  setSize(size);
  if (focus) go(focus);
}

function inviteBlock() {
  if (!inviteEmail) return "";
  const u = dashboard.staff.find((s) => s.login === inviteEmail);
  if (!u) return "";
  if (!invitation) {
    const status = dashboard.setupDelivery?.[u.userId];
    if (!status) return "";
    const help = ["setupExpired", "setupFailed"].includes(status) ? "setupRetry" : status === "setupDelayed" ? "setupWait" : "setupHelp";
    return `<div class="block invitation" role="status"><h3>${t(status)} · <bdi>${html(u.email)}</bdi></h3><p>${t(help)}</p></div>`;
  }
  return `<div class="block invitation"><h3>${html(t("inviteFor", { email: u.email }))}</h3><p>${t(u.team ? "handoffHelp" : "sendInvite")}</p><small dir="ltr">${html(invitation)}</small>${button("link", "link", "primary", invitation)}</div>`;
}
