"use strict";
const root = $("portal"),
  metricKeys = ["min", "pts", "reb", "ast", "stl", "blk", "to", "fls"];
const setupToken = portalMode ? new URLSearchParams(location.hash.slice(1)).get("setup") : null;
let dashboard = null,
  tab = "",
  selectedEvent = "",
  invitation = "",
  selection = "",
  activeGame = null,
  dirty = false,
  rows = [],
  clockStamp = 0;
const teamBy = (ref) => dashboard.teams.find((x) => x.ref === ref);
const msg = (key) =>
  Object.hasOwn(translations.en, key) && typeof translations.en[key] === "string" ? t(key) : t("network");
const messageFor = (e) => msg(e.message);
async function api(op, p = {}) {
  if (offline) throw Error("savedOnDevice");
  const res = await fetch("/api/court", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Court": "1" },
    body: JSON.stringify({ op, p }),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw Error(data.error || "network");
  return data;
}
function passwordFields() {
  return `<div class="fields credentials">${inputField("password", "newPassword", "password", 'autocomplete="new-password" minlength="10"')}${inputField("repeat", "repeat", "password", 'autocomplete="new-password" minlength="10"')}</div><small>${t("passwordRule")}</small>`;
}
function passwordProblem(a, b) {
  if (a.length < 10 || new TextEncoder().encode(a).length > 72) return "passwordRule";
  if (a !== b) return "mismatch";
}
function inputField(id, label, type = "text", extra = "") {
  return `<div class="field"><label for="${id}">${t(label)}</label><input name="${id}" id="${id}" type="${type}" required maxlength="${id === "login" ? 180 : 100}" ${extra}></div>`;
}
function button(action, label, style = "outline", value = "", extra = "") {
  return `<button type="button" class="${style}" data-action="${action}" data-value="${html(value)}" ${extra}>${html(t(label))}</button>`;
}
const submitButton = (label) => `<button class="primary" type="submit">${t(label)}${icon("next")}</button>`;
const options = (items, current) =>
  items
    .map(
      ([v, label]) => `<option value="${html(v)}" ${current === v ? "selected" : ""}>${html(label)}</option>`,
    )
    .join("");
const combo = (id, key, items, current) =>
  `<div class="field"><label for="${id}">${t(key)}</label><select id="${id}" name="${id}" required>${options(items, current)}</select></div>`;
const scriptLoads = {};
function vendor(name) {
  return (scriptLoads[name] ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "assets/vendor/" + name + ".js";
    s.onload = resolve;
    s.onerror = () => {
      delete scriptLoads[name];
      reject(Error("network"));
    };
    document.head.append(s);
  }));
}
function header(title) {
  shell();
  $("hero").hidden = true;
  $("panel").hidden = true;
  root.hidden = false;
  $("portalLink").href = entryUrl();
  $("status").innerHTML = dashboard ? button("logout", "logout", "link") : "";
  document.title = t(title) + " · 3X3";
}
function loginPage(activate = false) {
  roleFilter = "all";
  userFilter = "";
  inviteEmail = "";
  selection = "";
  rows = [];
  dashboard = null;
  tab = "";
  activeGame = null;
  dirty = false;
  invitation = "";
  header(activate ? "setup" : "portal");
  root.innerHTML = `<div class="portal-login"><div class="eyebrow"><i></i>${t("sport")}</div><h2>${t(activate ? "setup" : "portal")}</h2>
 <form data-task="${activate ? "activate" : "login"}" class="stack">
 ${activate ? passwordFields() : `<p class="note">${t("loginHelp")}</p>${inputField("login", "identifier", "text", 'dir="ltr" autocomplete="username"')}${inputField("password", "password", "password", 'autocomplete="current-password"')}`}
 <div class="error" role="alert" id="problem"></div>${submitButton(activate ? "setup" : "portal")}</form></div>`;
  if (!activate && state.ref) $("login").value = state.ref;
}
async function openPortal() {
  if (setupToken) {
    history.replaceState(null, "", location.pathname + location.search);
    return loginPage(true);
  }
  header("portal");
  root.innerHTML = `<div class="content">${t("working")}</div>`;
  try {
    await loadDashboard();
  } catch (e) {
    loginPage();
    if (e.message !== "signIn") showProblem(e);
  }
}
async function loadDashboard() {
  dashboard = await api("dashboard");
  if (invitation && !dashboard.staff?.some((s) => s.login === inviteEmail && s.pending && s.enabled))
    invitation = "";
  if (dashboard.team) tab = "teamStats";
  else if (!tab || tab === "teamStats") tab = dashboard.role === "admin" ? "events" : "games";
  if (dashboard.events && !dashboard.events.some((e) => e.code === selectedEvent))
    selectedEvent = dashboard.events[0].code;
  paint();
}
function paint() {
  if (!dashboard) return;
  const tabs =
    dashboard.role === "admin"
      ? ["events", "teams", "games", "staff"]
      : dashboard.team
        ? ["teamStats", "cards"]
        : ["games"];
  header(dashboard.role);
  const showEvents = dashboard.events && tab !== "staff" && !activeGame;
  root.innerHTML = `<div class="portal-top"><div><span class="eyebrow"><i></i>${t(dashboard.role)}</span>
 <h2>${html(dashboard.team ? teamBy(dashboard.team).name : dashboard.displayName || dashboard.login)}</h2></div>
 ${activeGame ? button("back", "back") : button("refresh", "refresh", "link")}</div>
 ${activeGame ? "" : `<nav class="tabs">${tabs.map((k) => button("tab", k, k === tab ? "chosen" : "", k)).join("")}</nav>`}
 <div class="error" id="problem" role="alert"></div>
 ${
   showEvents
     ? combo(
         "eventFilter",
         "event",
         dashboard.events.map((e) => [e.code, e.title]),
         selectedEvent,
       )
     : ""
 }
 <div id="view">${activeGame ? sheetView() : { events: eventView, teams: teamsView, staff: staffView, games: gamesView, teamStats: statsView, cards: () => playerCards(teamBy(dashboard.team)) }[tab]()}</div>`;
  if ($("qr")) drawQR().catch(showProblem);
  if (activeGame) tickClock();
}
function eventView() {
  const e = dashboard.events.find((x) => x.code === selectedEvent);
  const url = location.origin + "/?event=" + encodeURIComponent(e.code);
  return `<div class="qr-layout"><canvas id="qr" data-url="${html(url)}" aria-label="${t("scan")}"></canvas><div class="stack">
 <div class="tools"><h3>${html(e.title)}</h3>${button("editEvent", "editTournament", "outline", e.code)}</div>
 ${e.venue || e.event_date ? `<small>${eventInfo(e)}</small>` : ""}<p>${t(e.active ? "scan" : "closedEvent")}</p><small dir="ltr">${html(url)}</small>
 <div class="tools">${button("link", "link", "outline", url)}${button("qr", "downloadQR", "primary")}${button("toggleEvent", e.active ? "closeEvent" : "openEvent", "link", e.code)}</div></div></div>
 <form class="task" data-task="createEvent">${editInput("title", "eventName", "")}${submitButton("createEvent")}</form>`;
}
async function drawQR() {
  await vendor("qrcode");
  const el = $("qr");
  if (el) await QRCode.toCanvas(el, el.dataset.url, { width: 720, margin: 4, errorCorrectionLevel: "M" });
}
const eventTeams = () => dashboard.teams.filter((x) => x.event === selectedEvent);
function teamsView() {
  return (
    eventTeams()
      .map((x) => {
        const d = x.details;
        return `<details class="block"><summary><bdi>${html(x.name)}</bdi> · ${html(x.ref)}</summary>
 <p>${t("categories")[x.category]} · ${t(x.division)} · ${html(d.city)} · ${html(x.tag)}</p>
 <p>${t("captain")} · ${html(d.p1name)} · <bdi>${html(d.p1email)}</bdi> · <bdi>${html(d.p1phone)}</bdi></p>
 <p>${t("payment")} · ${t("methods")[d.payment]} · ${price(categories[x.category].fee[Number(x.division === "pro")])}</p>
 ${x.roster.map((p, i) => `<p>#${p.number} · ${html(p.name)} · ${t("positions")[p.position]} · ${p.height} ${t("cm")} · <bdi>${html(d["p" + (i + 1) + "dob"])}</bdi></p>`).join("")}
 <small>${t("accepted")}</small>${playerCards(x)}</details>`;
      })
      .join("") || empty("noTeams")
  );
}
const empty = (k) => `<p class="empty">${t(k)}</p>`;
const staffRoles = ["scorer", "referee", "admin"];
const roleChoices = () => staffRoles.map((k) => [k, t(k)]);
let roleFilter = "all",
  userFilter = "",
  inviteEmail = "";
function staffView() {
  return `<form class="task" data-task="invite">${inputField("login", "email", "email")}${combo("role", "role", roleChoices())}${submitButton("invite")}</form>
 ${invitation ? `<div class="block invitation"><h3>${html(t("inviteFor", { email: inviteEmail }))}</h3><p>${t("sendInvite")}</p><small dir="ltr">${html(invitation)}</small>${button("link", "link", "primary", invitation)}</div>` : ""}
 <div class="fields account-filters"><div class="field"><label for="findUser">${t("findUser")}</label><input type="search" id="findUser" value="${html(userFilter)}"></div>
 ${combo("filterRole", "filterRole", [["all", t("allRoles")], ...roleChoices(), ["captain", t("captain")]], roleFilter)}</div>
 <div id="accountList">${accountList()}</div>`;
}
function accountList() {
  const needle = userFilter.trim().toLowerCase();
  return (
    dashboard.staff
      .filter(
        (s) =>
          (roleFilter === "all" || s.role === roleFilter) &&
          [s.login, s.email, s.displayName, s.team, teamBy(s.team)?.name].some((field) =>
            field?.toLowerCase().includes(needle),
          ),
      )
      .map((s) => {
        const self = s.login === dashboard.login;
        const status = !s.enabled ? "inactiveStatus" : s.pending ? "pending" : "activeStatus";
        return `<article class="account-row">
    <div class="account-info"><div class="account-title"><strong><bdi>${html(s.displayName || s.email)}</bdi></strong>${self ? `<span class="badge">${t("self")}</span>` : ""}</div>
    ${s.displayName ? `<small dir="auto">${html(s.email)}</small>` : ""}
    ${s.team ? `<small>${html(teamBy(s.team).name)} · <bdi>${html(s.team)}</bdi></small>` : ""}
    <div class="account-tags"><span class="role-tag ${s.role}">${t(s.role)}</span><span class="account-status ${status}">${t(status)}</span></div></div>
    <div class="tools">${s.pending && s.enabled ? button("renew", "renew", "link", s.login) : ""}
    ${!self && !s.pending ? button("toggleStaff", s.enabled ? "disable" : "enable", "link", s.login) : ""}
    ${button("editUser", "edit", "outline", s.userId, `aria-label="${t("editAccount")} · ${html(s.email)}"`)}</div>
   </article>`;
      })
      .join("") || empty("noMatches")
  );
}
root.addEventListener("input", (e) => {
  if (e.target.id === "findUser") {
    userFilter = e.target.value;
    $("accountList").innerHTML = accountList();
  }
});
function editInput(id, key, val, type = "text", max = 80, optional = false) {
  return `<div class="field"><label for="${id}">${t(key)}${optional ? " · " + t("optional") : ""}</label>
 <input id="${id}" name="${id}" type="${type}" value="${html(val)}" maxlength="${max}" ${optional ? "" : "required"} ${["email", "tel"].includes(type) ? 'dir="ltr"' : ""}></div>`;
}
function editDialog(op, record) {
  const isEvent = op === "editEvent",
    self = record.login === dashboard.login;
  const roleLocked = record.team || self;
  const text = isEvent
    ? "editEventHint"
    : self
      ? "selfNote"
      : record.team
        ? "captainNote"
        : record.pending
          ? "pendingNote"
          : "editNote";
  const fields = isEvent
    ? `${editInput("titleEdit", "eventName", record.title)}
   ${editInput("eventDate", "eventDate", record.event_date, "date", 10, true)}
   ${editInput("venueEdit", "venue", record.venue, "text", 100, true)}
   ${combo(
     "active",
     "registrationStatus",
     [
       ["yes", t("openStatus")],
       ["no", t("closedStatus")],
     ],
     record.active ? "yes" : "no",
   )}`
    : `${editInput("displayName", "displayName", record.displayName, "text", 80, !record.team)}
   ${editInput("email", record.team ? "email" : "signInEmail", record.email, "email", record.team ? 80 : 180)}
   ${record.team ? editInput("phone", "phone", record.phone, "tel") : ""}
   ${roleLocked ? `<div class="account-tags"><span class="role-tag ${record.role}">${t(record.role)}</span><bdi>${html(record.team || t("self"))}</bdi></div>` : combo("roleEdit", "role", roleChoices(), record.role)}
   ${
     self
       ? ""
       : combo(
           "enabled",
           "accessStatus",
           [
             ["yes", t("activeStatus")],
             ["no", t("inactiveStatus")],
           ],
           record.enabled ? "yes" : "no",
         )
   }`;
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${t(isEvent ? "editTournament" : "editAccount")}</h2>
  <button id="dismiss" aria-label="${t("close")}" type="button">${icon("close")}</button></div>
  <form id="admin-edit" data-task="${op}"><div class="modal-body">${fields}<small>${t(text)}</small></div>
  <div class="error" role="alert" id="editError"></div><div class="actions">
  <button type="button" id="cancel" class="outline">${t("cancel")}</button>${submitButton("saveChanges")}</div></form>`;
  const editor = $("admin-edit");
  $("dismiss").onclick = $("cancel").onclick = () => dialog.close();
  editor.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(editor));
    const payload = isEvent
      ? {
          event: record.code,
          title: data.titleEdit.trim(),
          eventDate: data.eventDate,
          venue: data.venueEdit.trim(),
          active: data.active === "yes",
        }
      : {
          userId: record.userId,
          displayName: data.displayName.trim(),
          email: data.email.trim().toLowerCase(),
          phone: data.phone,
          role: roleLocked ? record.role : data.roleEdit,
          enabled: self || data.enabled === "yes",
        };
    if (
      !isEvent &&
      payload.role === "admin" &&
      record.role !== "admin" &&
      !confirm(t("grantAdmin", { email: payload.email }))
    )
      return;
    locked(async () => {
      editor.inert = true;
      $("dismiss").disabled = true;
      $("editError").textContent = "";
      let result;
      try {
        result = await api(op, { ...payload, revision: record.revision });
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
      if (result.invite) setInvite(result.invite, payload.email);
      if (!isEvent) {
        userFilter = "";
        roleFilter = "all";
      }
      await loadDashboard();
      toast(t("updated"));
      if (result.invite) root.querySelector(".invitation").scrollIntoView({ block: "center" });
    });
  };
  dialog.showModal();
  editor.querySelector("input").focus();
}
dialog.addEventListener("cancel", (e) => {
  if (busy && portalMode) e.preventDefault();
});
const tipDate = (g) =>
  new Date(g.tip).toLocaleString(state.lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const matchup = (g) => teamBy(g.home).name + " · " + teamBy(g.away).name;
function gamesView() {
  const admin = dashboard.role === "admin",
    opts = eventTeams().map((x) => [x.ref, x.name + " · " + x.ref]);
  const games = dashboard.games.filter((g) => !admin || teamBy(g.home).event === selectedEvent);
  return (
    (admin
      ? opts.length > 1
        ? `<form class="block fields" data-task="schedule">
 ${combo("home", "home", opts)}${combo("away", "away", opts, opts[1][0])}
 ${inputField("venue", "venue")}${inputField("tip", "tip", "datetime-local")}${submitButton("schedule")}</form>`
        : empty("needTeams")
      : "") +
    (games
      .map(
        (
          g,
        ) => `<div class="block tools"><div><strong>${html(matchup(g))}</strong><small>${html(g.venue)} · ${tipDate(g)}</small>
 <bdi class="score-line">${g.homeScore} – ${g.awayScore}</bdi> · ${t(g.status)}</div>${button("open", "openSheet", "outline", g.id)}</div>`,
      )
      .join("") || empty("noGames"))
  );
}
function showProblem(e) {
  if (e.message === "signIn" && dashboard) loginPage();
  if ($("problem")) {
    $("problem").textContent = messageFor(e);
    $("problem").scrollIntoView({ block: "center" });
  } else toast(messageFor(e));
}
async function locked(fn) {
  if (busy) return;
  busy = true;
  root.setAttribute("aria-busy", "true");
  if ($("problem")) $("problem").textContent = "";
  try {
    await fn();
  } catch (e) {
    showProblem(e);
  } finally {
    busy = false;
    root.removeAttribute("aria-busy");
  }
}
function setInvite(secret, email) {
  inviteEmail = email.trim().toLowerCase();
  invitation = location.origin + "/?portal=1&lang=" + state.lang + "#setup=" + secret;
}
root.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    op = f.dataset.task,
    p = Object.fromEntries(new FormData(f));
  locked(async () => {
    if (op === "activate") {
      const issue = passwordProblem(p.password, p.repeat);
      if (issue) throw Error(issue);
      delete p.repeat;
      p.token = setupToken;
    }
    if (op === "invite" && p.role === "admin" && !confirm(t("grantAdmin", { email: p.login }))) return;
    if (op === "schedule") p.tip = new Date(p.tip).toISOString();
    const result = await api(op, p);
    if (result.event) selectedEvent = result.event;
    if (result.invite) {
      setInvite(result.invite, p.login);
      userFilter = "";
      roleFilter = "all";
    }
    if (op === "activate" || op === "login") f.reset();
    await loadDashboard();
    if (result.id) openGame(result.id);
  });
});
function downloadFile(url, name) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const action = btn.dataset.action,
    v = btn.dataset.value;
  if (action === "card") return saveCard(btn).catch(showProblem);
  if (!portalMode || busy) return;
  if (btn.id === "language") {
    const values = Array.from(root.querySelectorAll("input,select"), (el) => [el.id, el.value]);
    state.lang = state.lang === "ar" ? "en" : "ar";
    if (dashboard) paint();
    else loginPage(!!root.querySelector('[data-task="activate"]'));
    for (const [id, val] of values) if (id && $(id)) $(id).value = val;
    return;
  }
  if (!action) return;
  locked(async () => {
    switch (action) {
      case "logout":
        if (dirty && !confirm(t("discard"))) return;
        await api("logout");
        discardSheet();
        loginPage();
        break;
      case "link":
        try {
          await navigator.clipboard.writeText(v);
          toast(t("linkCopied"));
        } catch {
          prompt(t("link"), v);
        }
        break;
      case "qr":
        await drawQR();
        downloadFile($("qr").toDataURL(), "3x3-registration.png");
        break;
      case "tab":
        tab = v;
        invitation = "";
        paint();
        break;
      case "refresh":
        await loadDashboard();
        break;
      case "editEvent":
        editDialog(
          action,
          dashboard.events.find((e) => e.code === v),
        );
        break;
      case "editUser":
        editDialog(
          action,
          dashboard.staff.find((s) => s.userId === v),
        );
        break;
      case "toggleEvent":
        const event = dashboard.events.find((e) => e.code === v);
        await api("editEvent", {
          event: v,
          revision: event.revision,
          title: event.title,
          venue: event.venue,
          eventDate: event.event_date,
          active: !event.active,
        });
        await loadDashboard();
        break;
      case "toggleStaff":
        const user = dashboard.staff.find((s) => s.login === v);
        await api("editUser", {
          userId: user.userId,
          revision: user.revision,
          displayName: user.displayName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          enabled: !user.enabled,
        });
        await loadDashboard();
        break;
      case "renew":
        setInvite(
          (await api("invite", { login: v, role: dashboard.staff.find((s) => s.login === v).role })).invite,
          v,
        );
        await loadDashboard();
        root.querySelector(".invitation").scrollIntoView({ block: "center" });
        break;
      case "open":
        openGame(v);
        break;
      case "back":
        if (dirty && !confirm(t("discard"))) return;
        discardSheet();
        activeGame = null;
        await loadDashboard();
        break;
      case "clock":
        await adjustClock(v);
        break;
      case "save":
      case "finalize":
        await saveSheet(action);
        break;
      case "printGame":
        window.print();
        break;
      case "download":
      case "share":
        await shareReport(action);
        break;
    }
  });
});
root.addEventListener("change", (e) => {
  if (e.target.id === "filterRole") {
    roleFilter = e.target.value;
    $("accountList").innerHTML = accountList();
  }
  if (e.target.id === "eventFilter") {
    selectedEvent = e.target.value;
    paint();
  }
  if (e.target.id === "gameFilter") {
    selection = e.target.value;
    paint();
  }
});

const zero = () => Object.fromEntries(metricKeys.map((k) => [k, 0]));
const totalStats = (list) =>
  list.reduce((sum, item) => {
    for (const k of metricKeys) sum[k] += item[k];
    return sum;
  }, zero());
function discardSheet() {
  if (activeGame)
    try {
      sessionStorage.removeItem("draft-" + dashboard.login + activeGame.id);
    } catch {}
  dirty = false;
}
function openGame(id) {
  activeGame = dashboard.games.find((g) => g.id === id);
  clockStamp = performance.now();
  dirty = false;
  rows = [activeGame.home, activeGame.away].flatMap((ref) => {
    const players = teamBy(ref).roster;
    const saved = activeGame.stats.filter((s) => s.team === ref);
    return [
      ...saved.map((s) => ({ ...s })),
      ...players
        .filter((p) => !saved.some((s) => s.id === p.id))
        .map((p) => ({ team: ref, id: p.id, ...zero() })),
    ];
  });
  try {
    const draft = JSON.parse(sessionStorage.getItem("draft-" + dashboard.login + id));
    if (
      canEdit() &&
      draft?.revision === activeGame.revision &&
      draft.rows.length === rows.length &&
      draft.rows.every(
        (item) =>
          rows.some((s) => s.id === item.id && s.team === item.team) &&
          metricKeys.every((k) => Number.isInteger(item[k]) && item[k] >= 0 && item[k] <= 999),
      )
    ) {
      rows = draft.rows;
      dirty = true;
      toast(t("restored"));
    }
  } catch {}
  paint();
  root.scrollIntoView({ block: "start" });
  refreshClock();
}
function teamBox(ref) {
  const x = teamBy(ref);
  return `<div><span class="monogram" style="border-bottom-color:${kitColor(x)}">${html(x.tag)}</span><h3>${html(x.name)}</h3><b id="score-${ref}"></b></div>`;
}
const canEdit = () => activeGame.status !== "finished" || dashboard.role === "admin";
function sheetView() {
  const g = activeGame,
    clock = g.clock,
    allowed = canEdit();
  const view = `<section id="match"><div class="tools"><div><h2>${t("sheet")}</h2><small>${tipDate(g)} · ${html(g.venue)}</small></div>
 ${button("printGame", "printGame", "link")}</div>
 <div class="clock-box tools"><div><h3>${t("clock")}</h3><strong role="timer" id="timer" dir="ltr"></strong></div>
 ${
   g.status === "finished"
     ? ""
     : `<div class="tools">${button("clock", clock.running ? "pause" : "play", "primary", clock.running ? "pause" : "play", 'id="clockToggle"')}
 ${inputField("minutes", "duration", "number", `min="1" max="120" value="${clock.duration / 60000}"`)}
 ${button("clock", "resetClock", "outline", "reset")}</div>`
 }</div>
 <div class="faceoff">${teamBox(g.home)}<span class="badge">${t(g.status)}</span>${teamBox(g.away)}</div>
 ${statTable(g.home, allowed)}${statTable(g.away, allowed)}
 <div id="game-tools" class="tools"><span id="dirty">${dirty ? t("dirty") : ""}</span>${allowed ? (g.status !== "finished" ? button("save", "saveGame") : "") + button("finalize", "finalize", "primary") : ""}</div>
 </section>`;
  queueMicrotask(refreshTotals);
  return view;
}
function statTable(ref, editable) {
  const x = teamBy(ref);
  return `<div class="statbox"><h3>${html(x.name)} <small>${x.roster.length} · ${t("playerList")}</small></h3>
 <div class="scroll"><table class="statgrid"><thead><tr><th>${t("playerList")}</th>${t("columns")
   .map((v, i) => `<th title="${t("longColumns")[i]}">${v}</th>`)
   .join("")}</tr></thead>
 <tbody>${rows
   .filter((s) => s.team === ref)
   .map((r, i) => {
     const p = x.roster.find((item) => item.id === r.id);
     return `<tr data-row="${p.id}" class="${i < 3 ? "starter" : ""}"><td><div class="player-cell">
 ${editable ? `<button type="button" class="grip" aria-label="${t("reorder")}" title="${t("reorder")}">⠿</button>` : ""}
 <span><bdi>${html(p.name)}</bdi><small>#${p.number} · ${t("positions")[p.position]}</small></span></div></td>
 ${metricKeys.map((k, j) => `<td>${editable ? `<input type="number" min="0" max="999" step="1" inputmode="numeric" data-stat="${k}" value="${r[k]}" aria-label="${html(p.name)} · ${t("longColumns")[j]}"><span class="printed">${r[k]}</span>` : r[k]}</td>`).join("")}</tr>`;
   })
   .join(
     "",
   )}</tbody><tfoot><tr><td>${t("teamTotals")}</td>${metricKeys.map((k) => `<td id="${ref}-${k}"></td>`).join("")}</tr></tfoot></table></div></div>`;
}
function refreshTotals() {
  if (!activeGame) return;
  for (const ref of [activeGame.home, activeGame.away]) {
    const stats = totalStats(rows.filter((r) => r.team === ref));
    for (const k of metricKeys) $(ref + "-" + k).textContent = stats[k];
    $("score-" + ref).textContent = stats.pts;
  }
}
function markDirty() {
  dirty = true;
  $("dirty").textContent = t("dirty");
  try {
    sessionStorage.setItem(
      "draft-" + dashboard.login + activeGame.id,
      JSON.stringify({ revision: activeGame.revision, rows }),
    );
  } catch {}
}
root.addEventListener("input", (e) => {
  const input = e.target,
    k = input.dataset.stat;
  if (!k || !activeGame || !canEdit()) return;
  const row = rows.find((s) => s.id === input.closest("tr").dataset.row);
  const v = Math.max(0, Math.min(999, parseInt(input.value, 10) || 0));
  row[k] = v;
  if (input.value !== "") input.value = v;
  input.nextElementSibling.textContent = v;
  markDirty();
  refreshTotals();
});
root.addEventListener("focusin", (e) => {
  if (e.target.dataset.stat) e.target.select();
});
root.addEventListener("focusout", (e) => {
  if (e.target.dataset.stat && !e.target.value) e.target.value = 0;
});
function reorder(from, to) {
  const i = rows.findIndex((r) => r.id === from),
    j = rows.findIndex((r) => r.id === to);
  if (i === j || i < 0 || j < 0 || rows[i].team !== rows[j].team) return;
  rows.splice(j, 0, ...rows.splice(i, 1));
  markDirty();
  paint();
  root.querySelector('[data-row="' + from + '"] .grip').focus({ preventScroll: true });
}
let dragging;
root.addEventListener("pointerdown", (e) => {
  if (!e.target.matches(".grip")) return;
  dragging = e.target.closest("tr");
  dragging.classList.add("moving");
  e.target.setPointerCapture(e.pointerId);
});
root.addEventListener("pointerup", (e) => {
  if (!dragging) return;
  const dest = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-row]");
  const from = dragging.dataset.row;
  dragging.classList.remove("moving");
  dragging = null;
  if (dest) reorder(from, dest.dataset.row);
});
root.addEventListener("pointercancel", () => {
  dragging?.classList.remove("moving");
  dragging = null;
});
root.addEventListener("keydown", (e) => {
  if (!e.target.matches(".grip") || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const tr = e.target.closest("tr");
  reorder(
    tr.dataset.row,
    (e.key === "ArrowUp" ? tr.previousElementSibling : tr.nextElementSibling)?.dataset.row,
  );
});
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
async function saveSheet(action) {
  if (action === "finalize" && !confirm(t("finalQuestion"))) return;
  const { id, revision } = activeGame;
  $("match").inert = true;
  try {
    dashboard = await api(action, { id, revision, stats: rows });
    try {
      sessionStorage.removeItem("draft-" + dashboard.login + id);
    } catch {}
    openGame(id);
    toast(t("savedGame"));
  } finally {
    if ($("match")) $("match").inert = false;
  }
}
function tickClock() {
  if (!$("timer") || !activeGame) return;
  const c = activeGame.clock;
  const sec = Math.ceil(Math.max(0, c.remaining - (c.running ? performance.now() - clockStamp : 0)) / 1000);
  $("timer").textContent = [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, "0")).join(":");
  $("timer").classList.toggle("ended", sec === 0);
  if ($("clockToggle")) {
    $("clockToggle").textContent = t(!sec ? "expiredClock" : c.running ? "pause" : "play");
    $("clockToggle").dataset.value = c.running ? "pause" : "play";
    $("clockToggle").disabled = !sec;
    $("minutes").disabled = !!sec && c.running;
  }
}
async function adjustClock(action) {
  if (action === "reset" && !confirm(t("resetClock") + "?")) return;
  const g = activeGame;
  try {
    g.clock = await api("clock", { id: g.id, version: g.clock.version, action, minutes: $("minutes").value });
    clockStamp = performance.now();
    tickClock();
  } catch (e) {
    await refreshClock();
    throw e;
  }
}
async function refreshClock() {
  const g = activeGame;
  if (!g || g.status === "finished" || document.hidden) return;
  try {
    const c = await api("clockRead", { id: g.id });
    if (g === activeGame && c.version >= g.clock.version) {
      if (c.duration !== g.clock.duration && $("minutes")) $("minutes").value = c.duration / 60000;
      g.clock = c;
      clockStamp = performance.now();
      tickClock();
    }
  } catch (e) {
    if (e.message === "signIn") showProblem(e);
  }
}
if (portalMode) {
  setInterval(tickClock, 250);
  setInterval(refreshClock, 6000);
  document.addEventListener("visibilitychange", refreshClock);
}
function reportData() {
  const team = teamBy(dashboard.team);
  const games = dashboard.games.filter((g) => g.status !== "scheduled" && (!selection || selection === g.id));
  const all = games.flatMap((g) => g.stats);
  const players = team.roster.map((p) => ({ ...p, stats: totalStats(all.filter((s) => s.id === p.id)) }));
  const results = games
    .filter((g) => g.status === "finished")
    .map((g) => (g.home === team.ref ? 1 : -1) * (g.homeScore - g.awayScore));
  return {
    team,
    players,
    games,
    totals: totalStats(all),
    record: [results.filter((v) => v > 0).length, results.filter((v) => v < 0).length, results.length].join(
      " · ",
    ),
  };
}
const statColors = ["#c5cfe2", "#ff8534", "#58cff4", "#46e4ac", "#c199ff", "#e8bf54", "#ff8595", "#faa578"];
function tiles(s) {
  return `<div class="tiles">${metricKeys.map((k, i) => `<div style="--ink:${statColors[i]}" title="${t("longColumns")[i]}"><b>${s[k]}</b><small>${t("columns")[i]}</small></div>`).join("")}</div>`;
}
function statsView() {
  const { team, players, totals, record } = reportData();
  vendor("jspdf").catch(showProblem);
  const list = dashboard.games.filter((g) => g.status !== "scheduled");
  return `<div class="tools">${combo("gameFilter", "games", [["", t("allGames")], ...list.map((g) => [g.id, matchup(g) + " · " + tipDate(g)])], selection)}
 <div><small>${t("record")}</small><bdi class="score-line" dir="ltr">${record}</bdi></div></div>
 <div class="block"><h3>${t("teamTotals")} · <bdi>${html(team.tag)}</bdi></h3>${tiles(totals)}</div>
 <div class="tools">${button("share", "share", "primary")}${button("download", "download")}</div><p class="note">${t("shareHelp")}</p>
 ${players.map((p) => `<div class="block"><h3>#${p.number} · <bdi>${html(p.name)}</bdi> <small>${t("positions")[p.position]}</small></h3>${tiles(p.stats)}</div>`).join("")}
 <h3>${t("games")}</h3>${dashboard.games.map((g) => `<div class="block"><strong>${html(matchup(g))}</strong><small>${tipDate(g)} · ${html(g.venue)} · ${t(g.status)}</small><bdi class="score-line">${g.homeScore} – ${g.awayScore}</bdi></div>`).join("") || empty("noGames")}`;
}
