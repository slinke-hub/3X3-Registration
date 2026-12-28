"use strict";

// Tournament settings. Each pair is [recreational, competitive].
const categories = [
  { min: 18, fee: [400, 700], spots: [6, 4], ink: "#ff792b" },
  { min: 18, fee: [400, 700], spots: [8, 6], ink: "#f880b8" },
  { max: 20, fee: [350, 600], spots: [4, 3], ink: "#60a5ff" },
  { max: 18, fee: [300, 500], spots: [5, 4], ink: "#b294ff" },
  { max: 16, fee: [250, 450], spots: [3, 2], ink: "#33d9bf" },
  { max: 14, fee: [200, 400], spots: [8, 5], ink: "#f8c04d" },
];
const palette = ["#183262", "#e33946", "#ffffff", "#08090b", "#f5b800", "#ff6b00", "#3965ef", "#13a765"];
const consent = ["game", "start", "ids", "accept"];
const params = new URLSearchParams(location.search);
// QR and team entry links carry an event. Bare and language-only URLs open sign-in.
const offline = location.protocol === "file:";
const browseEvents = params.has("register") && !params.has("event") && !offline;
const portalMode = params.has("portal") || (!params.has("event") && !browseEvents);
let availableEvents = null;
const eventCode = params.get("event") || "open";
const key = "3x3-registration-v2-" + eventCode;
let eventData = null,
  eventTitle = "",
  busy = false,
  entryError = "";
const portalUrl = () => "?portal=1&lang=" + state.lang + (browseEvents ? "" : "&event=" + encodeURIComponent(eventCode));
const tournamentUrl = (code) => "?lang=" + state.lang + "&event=" + encodeURIComponent(code);
const entryUrl = () => offline ? tournamentUrl(eventCode) : "?register=1&lang=" + state.lang;
const $ = (id) => document.getElementById(id);
const form = $("wizard"),
  dialog = $("dialog");
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const html = escapeHtml;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Riyadh" });
function initial(lang = "en") {
  return {
    requestId: crypto.randomUUID(),
    lang,
    step: 1,
    division: "rec",
    category: "0",
    jersey: "5",
    substitute: false,
    ref: "",
  };
}
let state = initial(),
  restored = false,
  saved = false;
try {
  const draft = JSON.parse(localStorage.getItem(key));
  if (
    draft &&
    ["en", "ar"].includes(draft.lang) &&
    [1, 2, 3, 4, 5].includes(draft.step) &&
    ["rec", "pro"].includes(draft.division) &&
    /^[0-5]$/.test(draft.category) &&
    (/^[0-7]$/.test(draft.jersey) || (draft.jersey === "custom" && /^#[a-f\d]{6}$/i.test(draft.custom))) &&
    (!draft.ref || /^(3X3|5X5|1V1)-\d{4}-[A-Z0-9]{4}$/.test(draft.ref))
  ) {
    state = draft;
    restored = !draft.ref;
  }
} catch {
  /* Storage may be disabled for local files. */
}

if (["ar", "en"].includes(params.get("lang"))) state.lang = params.get("lang");
function t(name, data = {}) {
  if (!portalMode && formatOf() === "1V1") {
    name =
      {
        title: "soloTitle",
        team: "entryName",
        teamHint: "soloHint",
        captainInfo: "soloContact",
        captain: "soloPlayer",
        size: "size1",
        steps: "soloSteps",
        headings: "soloHeadings",
      }[name] || name;
  }
  const value = translations[state.lang][name];
  return typeof value === "string" ? value.replace(/{(\w+)}/g, (_, k) => data[k]) : value;
}
const divisions = ["rec", "pro"];
const enabledDivisions = (e) => e?.enabled_divisions ?? divisions;
const enabledCategories = (e) => e?.enabled_categories ?? categories.map((_, i) => String(i));
const category = () => categories[state.category];
const tier = () => Number(state.division === "pro");
const formatOf = () => (["5X5", "1V1"].includes(eventData?.format) ? eventData.format : "3X3");
const starters = (kind) => (kind === "5X5" ? 5 : kind === "1V1" ? 1 : 3);
const maxRoster = (kind) => (kind === "5X5" ? 12 : kind === "1V1" ? 1 : 4);
const rosterLabel = (kind) => t(kind === "5X5" ? "size5" : kind === "1V1" ? "size1" : "size");
const count = () =>
  Math.min(
    maxRoster(formatOf()),
    starters(formatOf()) + (state.substitute ? Math.max(1, parseInt(state.reserves, 10) || 1) : 0),
  );
const eventLogo = (e) =>
  e?.logo ? `<img class="event-logo" alt="" src="data:image/jpeg;base64,${html(e.logo)}">` : "";
const jerseyColor = () => palette[state.jersey] || state.custom;
const value = (id) => String(state[id] ?? "").trim();
const ageHint = (c) => (c.min ? t("adult", { n: c.min }) : t("under", { n: c.max }));
const dateLabel = (iso) =>
  iso
    ? new Date(iso + "T12:00:00").toLocaleDateString(state.lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
const divisionFee = (event, id) => event?.[id + "_fee"] ?? event?.fee ?? null;
const entryFee = (c = category()) => divisionFee(eventData, state.division) ?? c.fee[tier()];
const feeAmount = (fee) => Number.isInteger(fee) ? String(fee) : Number(fee).toFixed(2);
const price = (fee) => `<bdi class="price"><small>${t("currency")}</small> ${feeAmount(fee)}</bdi>`;
const icons = {
  bell: '<path d="M18 9a6 6 0 1 0-12 0c0 5-2.5 6-2.5 8h17C20.5 15 18 14 18 9ZM10 20a2.3 2.3 0 0 0 4 0"/>',
  announce: '<path d="M3 9h5l12-5v16L8 15H3ZM8 9v6m-3 0 2 6h4l-2-5"/>',
  standings: '<path d="M3 20V10h6v10M9 20V4h6v16m0-7h6v7H3"/>',
  news: '<path d="M4 4h14v14a2 2 0 0 0 4 0V8h-4M20 20H4a2 2 0 0 1-2-2V4Z"/><path d="M6 8h8m-8 4h8m-8 4h4"/>',
  heart: '<path d="M12 21 3.7 12.4C-2 5.9 6.1-.7 12 5.5 17.9-.7 26 5.9 20.3 12.4Z"/>',
  chat: '<path d="M20 15a4 4 0 0 1-4 4H9l-6 3 1-6a7 7 0 0 1-1-4V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5Z"/><path d="M8 10h8m-8 4h5"/>',
  media: '<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 18 5-5 3 3 5-6 6 7"/>',
  cloud: '<path d="M6 18a5 5 0 0 1-1-9.9A7 7 0 0 1 18.6 9a4.6 4.6 0 0 1-.6 9"/><path d="m8 15 3 3 5-6"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="m3 3 18 18"/>',
  stopwatch: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m6 2 2-2m-8 8 3-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M16 4.7a3.5 3.5 0 0 1 0 6.6m2 3a5 5 0 0 1 4 5V20"/>',
  check: '<path d="m5 12 4.5 4.5L19 7" stroke-width="2.8"/>',
  ball: '<circle cx="12" cy="12" r="10"/><path d="M5 5l14 14M5 19 19 5M2 10c6 0 12 6 12 12m-4-20c0 6 6 12 12 12"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3c0 5 2 7 4 7m10-7h4c0 5-2 7-4 7m-5 3v5m-4 1h8"/>',
  next: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  edit: '<path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V3H3v13h2"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1"/>',
  file: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  bank: '<path d="m2 9 10-6 10 6H2Zm4 3v6m6-6v6m6-6v6M3 21h18"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h3"/>',
};
const icon = (id) =>
  `<svg class="icon ${id}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`;
function kit(ink) {
  return `<svg class="kit" viewBox="0 0 48 50" aria-hidden="true" style="color:${ink}">
    <g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
    <path d="M15 3Q24 10 33 3l6 3q-3 13 5 17l-2 23H6L4 23Q12 19 9 6Z" fill="currentColor" fill-opacity=".15" stroke-width="2"/>
    <path d="M15 3q1 10 9 11Q32 13 33 3M12 5Q15 19 5 25M36 5q-3 14 7 20M6 42h36" stroke-width="1.6" fill="none"/>
    <path d="M11 28v11m26-11v11" opacity=".6" stroke-width="1.8"/></g>
    <text x="24" y="31" text-anchor="middle" font-size="10" font-weight="900" fill="currentColor" direction="ltr">${formatOf()}</text></svg>`;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    saved = true;
  } catch {
    saved = false;
  }
  $("status").innerHTML =
    (saved ? icon("cloud") : "") + t(!saved ? "unavailable" : state.ref ? "stored" : "saved");
}
let timer;
function toast(message) {
  clearTimeout(timer);
  $("toast").textContent = message;
  timer = setTimeout(() => ($("toast").textContent = ""), 2800);
}
function feeSummary(e, selected) {
  const visible = selected ? [selected] : enabledDivisions(e);
  const amounts = visible.map((id) => divisionFee(e, id));
  const label = (amount) => amount === 0 ? t("freeEntry") : t("currency") + " " + feeAmount(amount);
  if (amounts.every((amount) => amount == null)) return "";
  if (amounts.every((amount) => amount === amounts[0])) return label(amounts[0]);
  return visible.map((id, i) =>
    t(id) + " · " + (amounts[i] == null ? t("categoryRates") : label(amounts[i]))
  ).join("  /  ");
}
function eventInfo(e, selected) {
  return [
    [dateLabel(e.event_date), dateLabel(e.end_date)].filter(Boolean).join(" – "),
    e.venue,
    e.closes_on ? t("untilDate", { date: dateLabel(e.closes_on) }) : "",
    feeSummary(e, selected),
  ]
    .filter(Boolean)
    .map(html)
    .join(" · ");
}
function eventMeta() {
  return `${icon("calendar")}<span>${html(eventTitle) || t("season")}</span><b></b>${icon("users")}<span>${rosterLabel(formatOf())}</span>`;
}
function shell() {
  const ar = state.lang === "ar";
  document.documentElement.lang = state.lang;
  document.documentElement.dir = ar ? "rtl" : "ltr";
  document.title = t("title") + " | KD Court";
  const home = "?lang=" + state.lang;
  const homeLabel = t("courtHome");
  const signInLogo = document.querySelector(".court-art");
  signInLogo.href = home;
  signInLogo.setAttribute("aria-label", homeLabel);
  $("top").innerHTML =
    `<a class="brand" href="${home}" aria-label="${homeLabel}">
      ${eventLogo(eventData) || '<img src="assets/kd-icon.png" width="72" height="72" alt="">'}${eventData?.logo ? `<span>${formatOf()}</span>` : ""}
    </a>
    <span id="status"></span><a id="portalLink" href="${portalMode ? entryUrl() : portalUrl()}">${t(portalMode ? "register" : "portal")}</a><button type="button" id="language" dir="ltr" aria-label="${t("language")} · ${t(ar ? "english" : "arabic")}">
      <span class="${ar ? "" : "on"}" lang="en">${t("english")}</span><span lang="ar" class="${ar ? "on" : ""}">${t("arabic")}</span></button>`;
  if (portalMode) return;
  $("hero").innerHTML =
    `<div class="eyebrow"><i></i>${t("basketball", { format: formatOf() })}</div><h1>${t("title")}</h1>
    <div class="meta">${eventMeta()}</div><div id="event-info">${eventData ? eventInfo(eventData, state.division) : ""}</div>`;
  $("progress").setAttribute("aria-label", t("progress"));
  $("progress").hidden = !!state.ref;
  $("progress").innerHTML = `<ol>${t("steps")
    .map((label, i) => {
      const done = state.step > i + 1,
        current = state.step === i + 1;
      return `<li ${current ? 'aria-current="step"' : ""} class="${done ? "complete" : ""}">
      <button type="button" data-step="${i + 1}" ${done ? "" : "disabled"}><span>${done ? icon("check") : i + 1}</span>${label}</button></li>`;
    })
    .join("")}</ol>`;
}
const errorBox = (id) => `<small class="error" id="error-${id}" aria-live="polite"></small>`;
const radio = (id, i, body, cls) => `<label class="${cls}" for="${id}-${i}">
  <input type="radio" name="${id}" id="${id}-${i}" value="${i}" ${state[id] === String(i) ? "checked" : ""}>
  ${body}</label>`;
const tick = `<span class="tick">${icon("check")}</span>`;
function categoryStep() {
  return `<fieldset class="tiers"><legend class="sr">${t("division")}</legend>
    ${enabledDivisions(eventData).map((id) => radio("division", id, icon(id === "pro" ? "trophy" : "ball") + t(id), "tier")).join("")}</fieldset>
    <fieldset class="categories">${categoryCards()}</fieldset>${errorBox("category")}`;
}
function categoryCards() {
  const options = enabledCategories(eventData);
  return `<legend class="sr">${t("category")}</legend>${categories
    .map((c, i) => {
      if (!options.includes(String(i))) return "";
      const spots = offline ? c.spots[tier()] : eventData?.remaining;
      return radio(
        "category",
        i,
        `<span class="cat-top">${kit(c.ink)}
          <span><strong>${t("categories")[i]}</strong><small>${ageHint(c)}</small></span>${tick}</span>
          <span class="cat-bottom"><span class="spots ${spots <= 3 ? "low" : ""}">${spots == null ? "" : t(spots === 1 ? "oneSpot" : spots === 2 ? "twoSpots" : "spots", { n: spots })}</span>
          ${price(entryFee(c))}</span>`,
        "category",
      );
    })
    .join("")}`;
}

function field(id, key, options = {}) {
  const { type = "text", note, placeholder, wide = false, attrs = "", limit = 80 } = options;
  const common = `id="${id}" name="${id}" aria-describedby="error-${id}${note ? " note-" + id : ""}" required`;
  const input =
    type === "select"
      ? `<select ${common}><option value="">${t("choose")}</option>${t("positions")
          .map((p, i) => `<option value="${i}" ${value(id) === String(i) ? "selected" : ""}>${p}</option>`)
          .join("")}</select>`
      : `<input ${common} type="${type}" value="${html(state[id])}" ${placeholder ? `placeholder="${t(placeholder)}"` : ""} ${attrs} ${type === "date" ? "" : `maxlength="${limit}"`}>`;
  return `<div class="field${wide ? " wide" : ""}"><label for="${id}">${t(key)}</label>
    ${input}${errorBox(id)}${note ? `<small id="note-${id}">${note}</small>` : ""}</div>`;
}
function contact(prefix) {
  return (
    field(prefix + "email", "email", {
      type: "email",
      placeholder: "emailHint",
      attrs: 'dir="ltr" autocomplete="email"',
    }) +
    field(prefix + "phone", "phone", {
      type: "tel",
      placeholder: "phoneHint",
      attrs: 'dir="ltr" autocomplete="tel"',
    })
  );
}
function board() {
  return `<div class="board" style="--jersey:${jerseyColor()}">
    <strong dir="ltr">${html(value("tag")) || "–––"}</strong><div><bdi>${html(value("team")) || t("team")}</bdi>
      <small><bdi>${html(value("city")) || t("city")}</bdi></small></div>
    <span class="badge ${state.division}">${t(state.division)}</span></div>`;
}
function teamStep() {
  return `<div id="preview" role="region" aria-label="${t("preview")}">${board()}</div>
    <div class="fields">
      ${field("team", "team", { placeholder: "teamHint" })}
      ${field("tag", "tag", { placeholder: "tagHint", attrs: 'dir="ltr" autocapitalize="characters"', limit: 3, note: t("tagNote") })}
      ${field("city", "city", { wide: true, placeholder: "cityHint" })}
    </div>
    <fieldset class="swatches" style="--picked:${jerseyColor()}"><legend>${t("jersey")}</legend>
      ${palette.map((color, i) => radio("jersey", i, `<span style="background:${color}" title="${t("colors")[i]}">${icon("check")}<span class="sr">${t("colors")[i]}</span></span>`, "swatch")).join("")}
      <label class="swatch custom" for="custom" title="${t("custom")}">
        <input type="color" aria-label="${t("custom")}" id="custom" name="custom" value="${html(state.custom || "#974bff")}">
        <span>${icon("plus")}</span>
      </label>
      <output for="custom" id="hex">${state.jersey === "custom" ? html(state.custom) : ""}</output>
    </fieldset>
    <h3>${t("captainInfo")}</h3><div class="fields">
      ${field("name", "name", { wide: true, placeholder: "nameHint", attrs: 'autocomplete="name"' })}${contact("")}
    </div>`;
}
function player(i) {
  const prefix = "p" + i;
  return `<section class="player" id="player${i}">
    <h3>${t("player", { n: i })} ${i === 1 ? `<span class="badge captain">${t("captain")}</span>` : i > starters(formatOf()) ? `<span class="badge">${t("sub")}</span>` : ""}</h3>
    <div class="fields">
      ${field(prefix + "name", "name", { wide: true, placeholder: "nameHint" })}
      ${i === 1 ? contact(prefix) : ""}
      ${field(prefix + "dob", "dob", { type: "date", attrs: `max="${today()}" min="1900-01-01"`, note: t("ageNote", { age: ageHint(category()), date: dateLabel(today()) }) })}
      ${field(prefix + "number", "number", { placeholder: "numberHint", attrs: 'inputmode="numeric"', limit: 5 })}
      ${field(prefix + "height", "height", { placeholder: "heightHint", attrs: 'inputmode="numeric"', limit: 5 })}
      ${field(prefix + "position", "position", { type: "select" })}
    </div></section>`;
}
function rosterStep() {
  return (
    Array.from({ length: count() }, (_, i) => player(i + 1)).join("") +
    (formatOf() === "1V1"
      ? ""
      : `<div class="reserve-tools"><button type="button" class="outline" id="sub">${icon(count() === maxRoster(formatOf()) ? "trash" : "plus")}${t(count() === maxRoster(formatOf()) ? "remove" : "add")}</button>${state.substitute && count() < maxRoster(formatOf()) ? `<button type="button" class="outline" id="dropSub">${t("remove")}</button>` : ""}</div>`)
  );
}
function waiverStep() {
  const checkbox = (
    id,
  ) => `<div class="ack"><label for="${id}"><input type="checkbox" id="${id}" name="${id}" ${state[id] ? "checked" : ""} required aria-describedby="error-${id}">
    <span>${t(id === "start" ? "playersReady" : id === "game" && (formatOf() !== "3X3" || eventData?.minutes !== 10) ? "gameLength" : id, { age: ageHint(category()), n: starters(formatOf()), minutes: eventData?.minutes ?? 10 })}</span></label>${errorBox(id)}</div>`;
  return `<h3>${formatOf() === "3X3" && eventData?.minutes === 10 ? t("rules") : t("generalRules")}</h3>${consent.slice(0, 3).map(checkbox).join("")}
    <h3>${t("liability")}</h3>
    <button type="button" class="link" id="terms">${icon("file")}${t("read")}</button>${checkbox("accept")}
`;
}

function ticket() {
  const edit = (n) =>
    state.ref
      ? ""
      : `<button class="link edit" type="button" data-step="${n}" aria-label="${t("edit")} · ${t("steps")[n - 1]}">${icon("edit")}${t("edit")}</button>`;
  const section = (name, n) => `<div class="section-head"><h3>${name}</h3>${edit(n)}</div>`;
  const fee = entryFee();
  return `<article class="ticket">
    <div class="ticket-top"><strong>${state.ref ? t("ticket") : t("referencePreview")}</strong>
      <div>${state.ref ? `<small>${t("reference")}</small>` : ""}<bdi dir="ltr">${state.ref || formatOf() + "-" + (eventData?.event_date || today()).slice(0, 4) + "-XXXX"}</bdi></div></div>
    ${section(t("headings")[0], 1)}
    <b>${t("categories")[state.category]}</b> · ${t(state.division)}
    ${section(t("headings")[1], 2)}
    ${board()}
    <div class="color-note"><i style="background:${jerseyColor()}"></i>${t("jersey")} · <bdi>${t("colors")[state.jersey] || html(state.custom)}</bdi></div>
    <div class="contact"><strong>${t("captain")}</strong> ${["name", "email", "phone"].map((k) => `<bdi>${html(value("p1" + k))}</bdi>`).join("")}</div>
    ${section(t("headings")[2], 3)}
    <div class="scroll"><table><thead><tr><th>#</th>${["name", "position", "height", "dob"].map((k) => `<th>${t(k)}</th>`).join("")}<th class="print-only">${t("checkIn")}</th></tr></thead>
    <tbody>${Array.from({ length: count() }, (_, i) => {
      const get = (k) => html(value("p" + (i + 1) + k));
      return `<tr><td>${Number(get("number"))}</td><td><bdi>${get("name")}</bdi>${i === 0 ? `<small class="gold">${t("captain")}</small>` : i >= starters(formatOf()) ? `<small>${t("sub")}</small>` : ""}</td>
        <td data-label="${t("position")}">${t("positions")[get("position")]}</td><td data-label="${t("height")}">${get("height")}</td>
        <td data-label="${t("dob")}"><bdi dir="ltr">${get("dob")}</bdi></td>
        <td class="print-only"><span></span></td></tr>`;
    }).join("")}</tbody></table></div>
    ${section(t("headings")[3], 4)}
    <div class="signed">${icon("check")}${t("accepted")}</div>
    <div class="fees"><div>${t("fee")}${price(fee)}</div><div>${t("fees")}${price(0)}</div>
    <div><b>${t("total")}</b>${price(fee)}</div></div>
    ${fee === 0 ? t("freeEntry") : state.ref ? `<b>${t("payment")}</b> · ${t("methods")[state.payment]}<p class="note">${t("paymentNotes")[state.payment]}</p>` : ""}
    </article>`;
}
function reviewStep() {
  return (
    ticket() +
    `${
      entryFee() === 0
        ? ""
        : `<fieldset class="methods"><legend>${t("payment")}</legend>
    ${t("methods")
      .map((label, i) => radio("payment", i, icon(["phone", "bank", "card"][i]) + label + tick, "method"))
      .join("")}
    </fieldset>${errorBox("payment")}<p class="note" id="payment-note" aria-live="polite">${t("paymentNotes")[state.payment] || ""}</p>`
    }
    ${
      offline
        ? `<p class="note">${t("local")}</p>`
        : `<section class="access"><h3>${t("captainAccess")}</h3>
     <p class="note">${t(entryFee() === 0 ? "freeAccount" : "accessNote")}</p>${passwordFields()}<small class="error" role="alert" id="regError"></small></section>`
    }`
  );
}
function confirmation() {
  return `<div class="success">${icon("check")}<h2 tabindex="-1">${t("done")}</h2></div>
    <p class="note">${t(offline ? "local" : entryFee() === 0 ? "freeReceipt" : "receipt")}</p>${ticket()}
    ${offline ? "" : `<a class="primary team-link" href="${portalUrl()}">${t("teamStats")}${icon("next")}</a>`}
    ${playerCards(teamFromDraft())}
    <div class="actions"><button type="button" class="primary" id="print">${icon("print")}${t("print")}</button>
    <button type="button" class="outline" id="copy">${icon("copy")}${t("copy")}</button>
    <button type="button" class="link" id="another">${icon("plus")}${t("another")}</button></div>`;
}
const steps = [
  () =>
    (eventData?.description ? `<p class="event-note">${html(eventData.description)}</p>` : "") +
    categoryStep(),
  teamStep,
  rosterStep,
  waiverStep,
  reviewStep,
];
function render(animate = false) {
  shell();
  save();
  const step = state.step;
  form.innerHTML = state.ref
    ? confirmation()
    : `<div class="content${animate ? " enter" : ""}"><h2 tabindex="-1">${t("headings")[step - 1]}</h2>
    ${steps[step - 1]()}</div>
    <div class="bar">
      ${step > 1 ? `<button type="button" class="link" data-step="${step - 1}">${icon("back")}${t("back")}</button>` : ""}
      <button type="button" id="clear" class="link" aria-label="${t("clear")}">${icon("trash")}<span>${t("clear")}</span></button>
      <button type="submit" class="primary">${t(step === 5 ? "submit" : "next")}${icon("next")}</button>
    </div>`;
}
const digits = (text) => text.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16));
function validate(step) {
  const errors = {};
  const requireValue = (k) => {
    if (!value(k)) errors[k] = t("required");
  };
  function validateContact(prefix) {
    for (const key of ["name", "email", "phone"]) requireValue(prefix + key);
    const email = value(prefix + "email"),
      phone = digits(value(prefix + "phone"));
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email)) errors[prefix + "email"] = t("badEmail");
    if (phone && !/^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, "")))
      errors[prefix + "phone"] = t("badPhone");
  }
  if (step === 1 && (!category() || !enabledCategories(eventData).includes(state.category) ||
      !enabledDivisions(eventData).includes(state.division)))
    errors.category = t("selectCategory");
  if (step === 2) {
    ["team", "tag", "city"].forEach(requireValue);
    if (value("tag") && !/^[A-Z]{3}$/.test(state.tag)) errors.tag = t("badTag");
    validateContact("");
  }
  if (step === 3) {
    const seen = new Map(),
      now = today();
    for (let i = 1; i <= count(); i++) {
      const p = "p" + i;
      requireValue(p + "name");
      if (i === 1) validateContact(p);
      for (const k of ["dob", "number", "height", "position"]) requireValue(p + k);
      const birth = value(p + "dob");
      if (birth) {
        const date = new Date(birth + "T00:00:00Z");
        const age =
          Number(now.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(now.slice(5) < birth.slice(5));
        const c = category();
        if (
          !Number.isFinite(+date) ||
          date.toISOString().slice(0, 10) !== birth ||
          birth >= now ||
          birth < "1900-01-01"
        )
          errors[p + "dob"] = t("badDate");
        else if (age < c.min || age >= c.max) errors[p + "dob"] = t("badAge", { age: ageHint(c) });
      }
      const num = value(p + "number");
      if (num) {
        if (!/^\d{1,2}$/.test(num)) errors[p + "number"] = t("badNumber");
        else if (seen.has(+num)) errors[p + "number"] = errors[seen.get(+num)] = t("duplicate");
        else seen.set(+num, p + "number");
      }
      const height = value(p + "height");
      if (height && (!/^\d{2,3}$/.test(height) || +height < 50 || +height > 280))
        errors[p + "height"] = t("badHeight");
      if (!/^[0-4]$/.test(value(p + "position"))) errors[p + "position"] = t("required");
    }
  }
  if (step === 4) {
    for (const k of consent) if (state[k] !== true) errors[k] = t("confirm");
  }
  if (step === 5 && entryFee() !== 0 && !/^[0-2]$/.test(value("payment")))
    errors.payment = t("selectPayment");
  return errors;
}
let attempted = false;
const touched = new Set();
function showErrors(scroll = false) {
  const errors = validate(state.step);
  let first;
  for (const box of form.querySelectorAll(".error")) {
    const id = box.id.slice(6);
    const message = ((attempted || touched.has(id)) && errors[id]) || "";
    if (box.textContent !== message) box.textContent = message;
    for (const input of form.querySelectorAll(`[name="${id}"]`)) {
      if (message) {
        first ||= input;
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", box.id);
      } else {
        input.removeAttribute("aria-invalid");
        input.setAttribute("aria-describedby", box.id + ($("note-" + id) ? " note-" + id : ""));
      }
    }
  }
  if (scroll && first) {
    first.focus({ preventScroll: true });
    (first.closest(".field,fieldset,.ack") || first).scrollIntoView({ block: "center", behavior: motion() });
  }
  return !Object.keys(errors).length;
}
const motion = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");
function go(step) {
  state.step = step;
  attempted = false;
  touched.clear();
  render(true);
  form.querySelector("h2").focus({ preventScroll: true });
  $("panel").scrollIntoView({ behavior: motion(), block: "start" });
}
function reference() {
  const alphabet = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const recentKey = key + "-references";
  let refs = [];
  try {
    refs = JSON.parse(localStorage.getItem(recentKey)) || [];
  } catch {}
  if (!Array.isArray(refs)) refs = [];
  let ref;
  do {
    ref =
      "3X3-2026-" +
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => alphabet[n % alphabet.length]).join("");
  } while (refs.includes(ref));
  try {
    localStorage.setItem(recentKey, JSON.stringify([...refs.slice(-999), ref]));
  } catch {}
  return ref;
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.ref || browseEvents || entryError || (!offline && !eventData)) return;
  for (let n = 1; n <= state.step; n++) {
    if (Object.keys(validate(n)).length) {
      if (n !== state.step) go(n);
      attempted = true;
      showErrors(true);
      return;
    }
  }
  if (busy) return;
  if (state.step === 5) {
    if (offline) state.ref = reference();
    else {
      const password = $("password").value;
      const msg = passwordProblem(password, $("repeat").value);
      if (msg) {
        $("regError").textContent = t(msg);
        $("password").focus();
        return;
      }
      busy = true;
      form.inert = true;
      $("top").inert = true;
      const submit = form.querySelector("[type=submit]");
      submit.textContent = t("working");
      try {
        const details = registrationData();
        const result = await api("register", {
          event: eventCode,
          eventRevision: eventData?.revision,
          details,
          requestId: state.requestId,
          password,
        });
        state.ref = result.ref;
        state.receiptEvent = eventData;
      } catch (e) {
        if (e.message === "closedEvent") return showClosedRegistration();
        if (e.message === "conflict" && await refreshRegistration()) return;
        $("regError").textContent = messageFor(e);
        submit.textContent = t("submit");
        return;
      } finally {
        busy = false;
        form.inert = false;
        $("top").inert = false;
      }
    }
  }
  go(Math.min(state.step + 1, 5));
});

function invalidateConsent() {
  for (const id of consent) state[id] = false;
}
form.addEventListener("input", (event) => {
  const field = event.target,
    id = field.name;
  if (!id || state.ref || field.type === "password") return;
  if (id === "tag" || /number$|height$/.test(id)) {
    const pos = field.selectionStart;
    field.value = id === "tag" ? field.value.toUpperCase().slice(0, 3) : digits(field.value);
    field.setSelectionRange(pos, pos);
  }
  const next = field.type === "checkbox" ? field.checked : field.value;
  if (state[id] === next && id !== "custom") return;
  if (state.step < 4) invalidateConsent();
  if (["name", "email", "phone"].includes(id) && (!state["p1" + id] || state["p1" + id] === state[id])) {
    state["p1" + id] = next;
  }
  state[id] = next;
  if (id === "custom") {
    state.jersey = "custom";
    field.closest("fieldset").style.setProperty("--picked", next);
    form.querySelectorAll('[name="jersey"]').forEach((el) => (el.checked = false));
  }
  if (id === "jersey" || id === "custom") $("hex").textContent = state.jersey === "custom" ? next : "";

  if (id === "division") {
    if (eventData) $("event-info").innerHTML = eventInfo(eventData, state.division);
    form.querySelector(".categories").innerHTML = categoryCards();
  }
  if (state.step === 2) $("preview").innerHTML = board();
  if (id === "payment") $("payment-note").textContent = t("paymentNotes")[next];
  if (attempted || touched.size) showErrors();
  save();
});
form.addEventListener("focusout", (event) => {
  const field = event.target;
  if (
    field.type !== "password" &&
    field.name &&
    field.value &&
    ["text", "tel", "date", "email"].includes(field.type)
  ) {
    touched.add(field.name);
    showErrors();
  }
});
// Keep confirmations separate so a cancelled action leaves its editor and focus intact.
const promptDialog = $("prompt-dialog");
function modal(title, body, action = null) {
  if (promptDialog.onclose) return Promise.resolve(false);
  promptDialog.innerHTML = `<div class="section-head"><h2 id="prompt-title">${html(t(title))}</h2>
    <button type="button" id="prompt-dismiss" aria-label="${t("close")}">${icon("close")}</button></div>
    <div class="modal-body" id="prompt-body">${body}</div>
    <div class="actions"><button type="button" class="outline" id="prompt-cancel" autofocus>${t(action ? "cancel" : "close")}</button>
    ${action ? `<button type="button" class="primary" id="prompt-confirm">${html(t(action))}</button>` : ""}</div>`;
  return new Promise((resolve) => {
    promptDialog.returnValue = "";
    $("prompt-dismiss").onclick = $("prompt-cancel").onclick = () => promptDialog.close();
    if (action) $("prompt-confirm").onclick = () => promptDialog.close("yes");
    promptDialog.onclose = () => {
      promptDialog.onclose = null;
      promptDialog.replaceChildren();
      resolve(promptDialog.returnValue === "yes");
    };
    promptDialog.showModal();
  });
}
function preview(symbol, subject, message) {
  return `<div class="modal-preview">${icon(symbol)}<bdi>${html(subject)}</bdi></div><p>${html(message)}</p>`;
}
function ask(action, symbol, subject, message, title = action) {
  return modal(title, preview(symbol, subject, message), action);
}
function confirmRemoval(name, n) {
  return ask("remove", "person", name?.trim() || t("player", { n }), t("removeText"));
}
function copyModal(title, value) {
  const closed = modal(
    title,
    `<div class="modal-preview">${icon("copy")}<textarea id="manual-copy" readonly dir="ltr" spellcheck="false"
      aria-labelledby="prompt-title" rows="${value.length > 42 ? 4 : 1}">${html(value)}</textarea></div>
      <p>${t("manualCopy")}</p>`,
  );
  const field = $("manual-copy");
  if (field) {
    field.focus();
    field.select();
  }
  return closed;
}
// Present only the first invalid control, including forms inside the admin dialog.
document.addEventListener("invalid", (event) => {
  event.preventDefault();
  if (promptDialog.open) return;
  const field = event.target;
  const label = field.labels?.[0]?.textContent.trim() || field.getAttribute("aria-label") || t("checkField");
  const issue = field.validity;
  let message = t("invalid");
  if (issue.valueMissing && !issue.badInput) message = t(field.type === "checkbox" ? "confirm" : "required");
  else if (issue.typeMismatch && field.type === "email") message = t("badEmail");
  else if (issue.tooShort && field.type === "password") message = t("passwordRule");
  else if (issue.patternMismatch && field.id === "tag") message = t("badTag");
  else if (issue.patternMismatch && field.id.endsWith("height")) message = t("badHeight");
  else if (issue.patternMismatch && field.id.endsWith("number")) message = t("badNumber");
  else if (issue.rangeUnderflow || issue.rangeOverflow) message = t("fieldRange", field);
  else if (issue.stepMismatch) message = t("fieldStep", field);
  modal("checkField", preview("edit", label, message)).then(() => field.focus());
}, true);
function reset() {
  try {
    localStorage.removeItem(key);
  } catch {}
  state = initial(state.lang);
  selectAvailableOptions();
  go(1);
  toast("");
  window.scrollTo({ top: 0, behavior: motion() });
}
function toggleSub(remove = false) {
  const old = count();
  if (remove) for (const k of ["name", "number", "height", "position", "dob"]) delete state["p" + old + k];
  state.reserves = old - starters(formatOf()) + (remove ? -1 : 1);
  state.substitute = state.reserves > 0;
  invalidateConsent();
  render();
  showErrors();
  const target = remove ? $("sub") : $("p" + count() + "name");
  target.focus({ preventScroll: true });
  (remove ? target : $("player" + count())).scrollIntoView({ block: "start", behavior: motion() });
}
async function copyReference() {
  try {
    await navigator.clipboard.writeText(state.ref);
    toast(t("copied"));
  } catch {
    await copyModal("copy", state.ref);
  }
}
document.addEventListener("click", async (event) => {
  const btn = event.target.closest("button");
  if (!btn || btn.disabled || portalMode) return;
  if (btn.dataset.step && +btn.dataset.step < state.step) return go(+btn.dataset.step);
  switch (btn.id) {
    case "language": {
      const y = scrollY;
      state.lang = state.lang === "en" ? "ar" : "en";
      if (entryError || browseEvents) {
        showRegistrationHome();
        return;
      }
      toast("");
      const credentials = ["password", "repeat"].map((id) => $(id)?.value);
      render();
      ["password", "repeat"].forEach((id, i) => {
        if ($(id)) $(id).value = credentials[i] || "";
      });
      if (!state.ref) showErrors();
      $("language").focus({ preventScroll: true });
      window.scrollTo(0, y);
      break;
    }
    case "sub":
    case "dropSub":
      if (btn.id === "dropSub" || count() === maxRoster(formatOf())) {
        if (await confirmRemoval(state["p" + count() + "name"], count())) toggleSub(true);
      } else toggleSub();
      break;
    case "terms":
      modal(
        "waiver",
        t("terms")
          .map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`)
          .join(""),
      );
      break;
    case "another":
      if (await ask("another", "card", state.ref, t("resetText"))) {
        if (offline) reset();
        else {
          try { localStorage.removeItem(key); } catch {}
          location.replace(tournamentUrl(eventCode));
        }
      }
      break;
    case "clear":
      if (await ask("clear", "trash", state.team || t("register"), t("clearText"))) reset();
      break;
    case "print":
      window.print();
      break;
    case "copy":
      copyReference();
      break;
  }
});
function registrationData() {
  const out = {};
  for (const k of ["team", "tag", "city", "division", "category", "jersey", "payment", "p1email", "p1phone"])
    out[k] = value(k);
  if (state.jersey === "custom") out.custom = state.custom;
  for (const k of [...consent, "substitute"]) out[k] = state[k];
  for (let i = 1; i <= count(); i++)
    for (const k of ["name", "number", "position", "height", "dob"]) out["p" + i + k] = value("p" + i + k);
  if (entryFee() === 0) out.payment = "free";
  if (formatOf() === "5X5") out.rosterSize = count();
  return out;
}
function showClosedRegistration() {
  entryError = "closedEvent";
  eventData = null;
  eventTitle = "";
  showRegistrationHome();
}
function showRegistrationHome() {
  shell();
  $("progress").hidden = true;
  $("hero").innerHTML = `<div class="eyebrow"><i></i>KD Court</div><h1>${t("title")}</h1>`;
  let body;
  if (entryError || !availableEvents?.length) {
    const closed = entryError === "closedEvent";
    body = `<h2>${entryError ? msg(entryError) : t("noOpenEvents")}</h2>
      <a class="link" href="${closed ? entryUrl() : ""}">${t(closed ? "viewOpenEvents" : "retry")}</a>`;
  } else {
    body = `<h2>${t("chooseTournament")}</h2>
      <div class="open-events">${availableEvents.map((e) =>
        `<a class="event-choice" href="${tournamentUrl(e.code)}">
          ${eventLogo(e) || icon("trophy")}
          <span><small><bdi>${html(e.format)}</bdi> · ${rosterLabel(e.format)}</small>
          <strong><bdi>${html(e.title)}</bdi></strong><span>${eventInfo(e)}</span></span>${icon("next")}
        </a>`).join("")}</div>`;
  }
  form.innerHTML = `<div class="content registration-home">${body}</div>`;
}
async function findTournaments() {
  try {
    const { events } = await api("openEvents");
    if (events.length === 1) return location.replace(tournamentUrl(events[0].code));
    availableEvents = events;
    entryError = "";
  } catch (e) {
    entryError = e.message;
  }
  showRegistrationHome();
}
function updateRegistrationSettings(data) {
  eventData = data;
  eventTitle = data.title;
  if (state.savedRevision !== data.revision) {
    invalidateConsent();
    state.savedRevision = data.revision;
    if (formatOf() === "1V1") {
      state.substitute = false;
      state.reserves = 0;
    }
  }
  selectAvailableOptions();
}
function selectAvailableOptions() {
  const allowedCategories = enabledCategories(eventData);
  const allowedDivisions = enabledDivisions(eventData);
  if (allowedCategories.includes(state.category) && allowedDivisions.includes(state.division)) return;
  if (!allowedCategories.includes(state.category)) state.category = allowedCategories[0];
  if (!allowedDivisions.includes(state.division)) state.division = allowedDivisions[0];
  state.step = 1;
  invalidateConsent();
}
// Recheck a returning tab without replacing a form while its settings are unchanged.
async function refreshRegistration() {
  if (browseEvents) return findTournaments();
  if (!eventData || state.ref) return false;
  try {
    const data = await api("event", { event: eventCode });
    if (state.ref || !eventData || data.revision === eventData.revision) return false;
    updateRegistrationSettings(data);
    go(1);
    toast(t("registrationUpdated"));
    return true;
  } catch (e) {
    if (e.message !== "closedEvent" || state.ref) return false;
    showClosedRegistration();
    return true;
  }
}
if (!portalMode && !offline) {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !busy && !promptDialog.open) refreshRegistration();
  });
}
async function start() {
  if (portalMode) return openPortal();
  if (!offline) {
    $("hero").innerHTML = `<div class="eyebrow"><i></i>KD Court</div><h1>${t("title")}</h1>`;
    if (browseEvents) return findTournaments();
    try {
      const data = await api("event", { event: eventCode });
      eventData = state.ref && state.receiptEvent ? state.receiptEvent : data;
    } catch (e) {
      if (!state.ref) {
        entryError = e.message;
        showRegistrationHome();
        return;
      }
      eventData = state.receiptEvent;
    }
    if (state.ref) eventTitle = eventData?.title || "";
    else updateRegistrationSettings(eventData);
  }
  if (!state.ref)
    for (let i = 1; i < state.step; i++)
      if (Object.keys(validate(i)).length) {
        state.step = i;
        break;
      }
  render();
  if (restored) toast(t("restored"));
}
document.addEventListener("DOMContentLoaded", start);
