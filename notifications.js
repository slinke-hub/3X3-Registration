"use strict";

const noticeTypes = {
  announcement: ["announce", "noticeAnnouncement"],
  post: ["news", "noticePost"],
  comment: ["chat", "noticeComment"],
  tournament: ["trophy", "noticeTournament"],
  fixture: ["calendar", "noticeFixture"],
  result: ["ball", "noticeResult"],
};
let noticeTimer, noticeOwner, noticeSummary, noticeRequest = 0;

function updateBell(summary) {
  noticeSummary = summary;
  const bell = $("noticeBell");
  if (!bell) return;
  const count = summary?.unread || 0;
  bell.lastElementChild.hidden = !count;
  bell.lastElementChild.textContent = count > 99 ? "99+" : count;
  bell.title = t("inboxTitle") + (count ? " · " + t("noticeUnread") + " " + count : "");
  bell.setAttribute("aria-label", bell.title);
}
async function checkNotices() {
  if (!$("noticeBell") || document.hidden || offline || dialog.open) return;
  const request = ++noticeRequest;
  try {
    const data = await api("noticeCount");
    if (!$("noticeBell") || request !== noticeRequest) return;
    if (noticeSummary && data.unread > noticeSummary.unread && data.latest !== noticeSummary.latest) {
      recentViews.clear();
      toast(t("newNotices"));
    }
    updateBell(data);
  } catch {
    // Background refresh must never interrupt a form or sign out a scorekeeper.
  }
}
function syncNoticeBell() {
  if (!dashboard || activeGame || noticeOwner !== dashboard.profile?.userId) {
    clearInterval(noticeTimer);
    noticeTimer = null;
    ++noticeRequest;
    noticeSummary = null;
  }
  noticeOwner = dashboard?.profile?.userId;
  if (!dashboard || activeGame) return;
  $("status").insertAdjacentHTML("afterbegin", `<button type="button" id="noticeBell" data-action="notifications"
    aria-haspopup="dialog">${icon("bell")}<span aria-hidden="true" hidden></span></button>`);
  if (dashboard.noticeCount) {
    ++noticeRequest;
    noticeSummary = dashboard.noticeCount;
    delete dashboard.noticeCount;
  }
  updateBell(noticeSummary);
  if (!noticeTimer) {
    if (!noticeSummary) checkNotices();
    noticeTimer = setInterval(checkNotices, 45000);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkNotices();
});

function noticeRow(n) {
  const [symbol, key] = noticeTypes[n.kind];
  const by = n.post ? n.author || t(n.role || "admin") : n.tournament;
  const text = n.post ? n.body || t("mediaLabel") : n.tip
    ? n.home + " " + (n.score || "·") + " " + n.away + " · " + tipDate(n)
    : [n.venue, n.dates, t(n.accepting ? "openStatus" : "closedStatus")].filter(Boolean).join(" · ");
  return `<button type="button" class="notice-row ${n.kind}" data-id="${n.id}" data-read="${n.read}">
    <span class="notice-symbol">${icon(symbol)}</span>
    <span class="notice-content">
      <strong>${t(key)}${n.read ? "" : `<span class="sr"> · ${t("noticeUnread")}</span>`}</strong>
      <bdi>${html(by)}</bdi>
      <span dir="auto">${html(text)}</span>
      <small>${newsTime(n.created)}</small>
    </span></button>`;
}

async function openInbox() {
  ++noticeRequest;
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${t("inboxTitle")}</h2>
    <button type="button" id="dismiss" aria-label="${t("close")}">${icon("close")}</button></div>
    <div id="inbox"><div class="notice-tools">
      <button type="button" data-filter="all">${t("noticeAll")}</button>
      <button type="button" data-filter="unread">${t("noticeUnread")} <bdi id="noticeCount"></bdi></button>
      <button type="button" id="readInbox" class="link" hidden>${icon("check")}${t("noticeReadAll")}</button>
    </div>
    <div id="noticeList" aria-live="polite">${empty("loadingNotices")}</div>
    <div id="noticeError" class="error" role="alert"></div></div>`;
  const panel = $("inbox"), list = $("noticeList"), error = $("noticeError");
  const filters = panel.querySelectorAll("[data-filter]");
  const mark = $("readInbox");
  let unread = false, items = [], through;
  $("dismiss").onclick = () => dialog.close();
  dialog.showModal();

  async function load(append = false) {
    const data = await api("notifications", { unread, before: append ? items.at(-1).id : undefined });
    if (!panel.isConnected) return;
    updateBell(data);
    if (!append) {
      through = data.latest;
      list.replaceChildren();
      list.scrollTop = 0;
      items = [];
    }
    for (const f of filters) f.setAttribute("aria-pressed", (f.dataset.filter === "unread") === unread);
    $("noticeCount").textContent = data.unread;
    mark.hidden = !data.unread || !through;
    $("moreNotices")?.remove();
    items.push(...data.items);
    list.insertAdjacentHTML("beforeend", data.items.map(noticeRow).join(""));
    if (!items.length) list.innerHTML = `<div class="notice-empty">${icon(unread ? "check" : "bell")}
      <strong>${t(unread ? "caughtUp" : "noNotices")}</strong><small>${t("noticeHint")}</small></div>`;
    if (data.more) list.insertAdjacentHTML("beforeend", `<button class="outline" id="moreNotices">${t("moreNotices")}</button>`);
  }
  async function run(fn) {
    error.textContent = "";
    panel.setAttribute("aria-busy","true");
    try {
      await fn();
    } catch (e) {
      if (e.message === "signIn") throw e;
      if (!items.length) list.replaceChildren();
      error.textContent = messageFor(e);
    } finally {
      panel.removeAttribute("aria-busy");
    }
  }
  panel.onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn || busy) return;
    locked(() => run(async () => {
      if (btn.dataset.filter) {
        unread = btn.dataset.filter === "unread";
        return load();
      }
      if (btn === mark) {
        updateBell(await api("readInbox", { through }));
        return load();
      }
      if (btn.id === "moreNotices") return load(true);
      const n = items.find((x) => x.id === btn.dataset.id);
      if (!n) return;
      const news = n.post ? await fetchNoticePost(n) : null;
      updateBell(await api("readNotice", { id: n.id }));
      if (!dialog.open || !panel.isConnected) return;
      if (news) {
        dialog.close();
        tab = "wall";
        paint(news);
      } else {
        showUpdate(n);
      }
    }));
  };
  await run(load);
}

function showUpdate(n) {
  const details = n.tip
    ? `<strong><bdi>${html(n.home)}</bdi> <bdi dir="ltr">${n.score || "·"}</bdi> <bdi>${html(n.away)}</bdi></strong>
      <p>${tipDate(n)}</p>`
    : `${eventStatus(n)}<p>${html(n.dates)}</p><p dir="auto">${html(n.description)}</p>`;
  $("inbox").innerHTML = `<div class="modal-body notice-update">
    <small>${t(noticeTypes[n.kind][1])}</small><h3 dir="auto">${html(n.tournament)}</h3>
    ${details}<p dir="auto">${html(n.venue)}</p></div>
    <div class="actions"><button class="outline" id="inboxBack">${t("back")}</button></div>`;
  $("inboxBack").onclick = () => locked(openInbox);
  $("inboxBack").focus();
}

async function fetchNoticePost(n) {
  // Use the wall's cursor so older posts still get freshly signed media URLs.
  const [feed, thread] = await Promise.all([
    api("wall", { before: n.post + 1 }),
    n.comment ? api("comments", { post: n.post }) : null,
  ]);
  if (feed.posts[0]?.id !== n.post) throw Error("conflict");
  const news = { post: feed.posts[0], comment: n.comment, thread };
  if (n.comment) {
    if (!news.thread.items.some(c => c.id === n.comment)) {
      const earlier = await api("comments", { post: n.post, before: n.comment + 1 });
      news.earlier = earlier.items.find(c => c.id === n.comment);
      if (!news.earlier) throw Error("conflict");
    }
  }
  return news;
}
function showNoticePost({ post, comment, thread, earlier }) {
  const list = $("newsList");
  list.innerHTML = `<button class="outline" id="allNews">${t("backToNews")}</button>` + newsPost(post);
  $("allNews").onclick = () => locked(() => loadNews());
  const card = list.querySelector("article");
  if (comment) {
    showComments(card, thread);
    card.querySelector(".discussion").hidden = false;
    card.querySelector('[data-action="comments"]').setAttribute("aria-expanded", "true");
    if (earlier) {
      card.querySelector(".thread").insertAdjacentHTML("beforebegin", newsReply(earlier));
    }
  }
  const target = comment ? card.querySelector(`[data-comment="${comment}"]`) : card;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: comment ? "center" : "start" });
}
