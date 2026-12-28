"use strict";

function wallView() {
  const admin = dashboard.role === "admin";
  const games = dashboard.games;
  const game =
    games.find((g) => g.status === "live") ||
    games.filter((g) => g.status === "scheduled").sort((a, b) => Date.parse(a.tip) - Date.parse(b.tip))[0] ||
    games.filter((g) => g.status === "finished").sort((a, b) => Date.parse(b.tip) - Date.parse(a.tip))[0];
  const target = dashboard.team ? "teamStats" : "games";
  return `<div class="news-layout">
    <div class="news-feed">
      <section class="news-banner">
        <div class="eyebrow"><i></i>KD COURT</div><h2>${t("wallTitle")}</h2>
        ${admin ? `<button type="button" class="primary" data-action="composePost">${icon("plus")}${t("composePost")}</button>` : ""}
      </section>
      <div id="newsList" aria-live="polite">${empty("loadingNews")}</div>
    </div>
    <aside class="news-side">
      <section class="news-card"><h3>${icon("ball")}${t(!game || game.status === "scheduled" ? "nextGame" : game.status === "live" ? "live" : "lastResult")}</h3>
        ${
          game
            ? `<strong dir="auto">${html(matchup(game))}</strong>
          ${game.status !== "scheduled" ? `<bdi class="score-line">${game.homeScore} – ${game.awayScore}</bdi>` : ""}
          <small>${tipDate(game)} · ${html(game.venue)}</small>`
            : `<p>${t("noUpcoming")}</p>`
        }
        ${button("tab", target, "outline", target)}
      </section>
      ${
        admin
          ? `<section class="news-card"><h3>${icon("trophy")}${t("events")}</h3>
        ${dashboard.events
          .slice(0, 4)
          .map(
            (e) =>
              `<button class="wall-event" data-action="wallEvent" data-value="${html(e.code)}"><bdi>${html(e.title)}</bdi>${eventStatus(e)}</button>`,
          )
          .join("")}
        ${button("tab", "viewAll", "link", "events")}</section>`
          : ""
      }
    </aside></div>`;
}
function newsTime(date) {
  return new Date(date).toLocaleString(state.lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function newsAsset(file) {
  if (!file.url) return empty("mediaUnavailable");
  const url = html(file.url);
  return file.mime.startsWith("video/")
    ? `<video src="${url}" controls preload="metadata" playsinline aria-label="${t("wallClip")}"></video>`
    : `<a href="${url}" target="_blank" rel="noreferrer"><img src="${url}" loading="lazy" alt="${t("wallPhoto")}"></a>`;
}
function newsPost(post) {
  return `<article class="news-card${post.announcement ? " announcement-card" : ""}" data-post="${post.id}">
    ${post.announcement ? `<div class="announcement-tag">${icon("announce")}${t("noticeAnnouncement")}</div>` : ""}
    <div class="news-author">
      <img alt="" src="${html(post.photo || "assets/kd-icon.png")}">
      <div><strong><bdi>${html(post.name || t("admin"))}</bdi></strong><small>${newsTime(post.created)}</small></div>
      ${dashboard.role === "admin" ? `<button data-action="deletePost" aria-label="${t("deletePost")}">${icon("trash")}</button>` : ""}
    </div>
    ${post.tournament ? `<span class="news-tag">${icon("trophy")} <bdi>${html(post.tournament)}</bdi></span>` : ""}
    ${post.body ? `<p class="post-body" dir="auto">${html(post.body)}</p>` : ""}
    ${post.media.length ? `<div class="news-media">${post.media.map(newsAsset).join("")}</div>` : ""}
    <div class="news-actions">
      <button data-action="likePost" aria-pressed="${post.liked}">${icon("heart")}${t("likePost")} <span>${post.likes}</span></button>
      <button data-action="comments" aria-expanded="false">${icon("chat")}${t("comments")} <span>${post.comments}</span></button>
    </div>
    <section class="discussion" hidden>
      <div class="thread"></div>
      <form data-task="comment" class="field"><input maxlength="500" required dir="auto" name="body" aria-label="${t("writeComment")}" placeholder="${t("writeComment")}"><button type="submit" class="primary">${t("sendComment")}</button></form>
    </section>
  </article>`;
}
async function loadNews(before) {
  const list = $("newsList");
  try {
    const { posts } = await (before ? api("wall", { before }) : viewData("wall"));
    if (!list.isConnected) return;
    if (!before) list.innerHTML = posts.length ? "" : empty("noNews");
    list.querySelector('[data-action="moreNews"]')?.remove();
    list.insertAdjacentHTML("beforeend", posts.map(newsPost).join(""));
    if (posts.length === 8)
      list.insertAdjacentHTML("beforeend", button("moreNews", "moreNews", "outline", posts.at(-1).id));
  } catch (err) {
    if (!list.isConnected) return;
    if (!before) list.innerHTML = button("refresh", "refresh");
    showProblem(err);
  }
}
function newsReply(c) {
  return `<div class="reply" data-comment="${c.id}"><div><strong><bdi>${html(c.name || t(c.role))}</bdi></strong>
      <small>${newsTime(c.created)}</small><p dir="auto">${html(c.body)}</p></div>
      ${c.removable ? `<button data-action="deleteComment" data-value="${c.id}" aria-label="${t("deleteComment")}">${icon("trash")}</button>` : ""}
    </div>`;
}
function showComments(card, result, older = false) {
  // Remove the focused older reply when the user refreshes or pages the thread.
  card.querySelector(".discussion > .reply")?.remove();
  card.querySelector('[data-action="comments"] span').textContent = result.comments;
  const thread = card.querySelector(".thread");
  if (!older) thread.replaceChildren();
  thread.querySelector('[data-action="olderComments"]')?.remove();
  const remaining = result.comments - thread.children.length - result.items.length;
  const more =
    remaining > 0 && result.items.length
      ? button("olderComments", "olderComments", "link", result.items[0].id)
      : "";
  thread.insertAdjacentHTML(
    "afterbegin",
    more +
      result.items.map(newsReply).join(""),
  );
}
async function submitComment(f) {
  const card = f.closest("[data-post]");
  const body = f.elements.body.value.trim();
  if (!body) return f.elements.body.focus();
  const result = await api("addComment", { post: card.dataset.post, body });
  showComments(card, result);
  if (f.elements.body.value.trim() === body) f.reset();
}
async function newsAction(action, btn) {
  if (action === "composePost") return composeNews();
  if (action === "moreNews") return loadNews(btn.dataset.value);
  if (action === "wallEvent") {
    selectedEvent = btn.dataset.value;
    eventSearch = teamSearch = "";
    tab = "events";
    return paint();
  }
  const card = btn.closest("[data-post]");
  const post = card.dataset.post;
  if (action === "likePost") {
    const data = await api(action, { post, liked: btn.getAttribute("aria-pressed") !== "true" });
    btn.setAttribute("aria-pressed", data.liked);
    btn.querySelector("span").textContent = data.likes;
  } else if (action === "deletePost" || action === "deleteComment") {
    const subject = (btn.closest(".reply") || card).querySelector("p")?.textContent || t("mediaLabel");
    if (!(await ask(action, "trash", subject.slice(0, 90), t(action + "Warning")))) return;
    const result = await api(action, { post, comment: btn.dataset.value });
    if (action === "deleteComment") showComments(card, result);
    else {
      card.remove();
      if (!$("newsList").querySelector("article")) await loadNews();
    }
  } else {
    const box = card.querySelector(".discussion");
    if (action === "comments" && !box.hidden) {
      box.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      return;
    }
    const older = action === "olderComments";
    showComments(card, await api("comments", { post, before: btn.dataset.value || undefined }), older);
    box.hidden = false;
    card.querySelector('[data-action="comments"]').setAttribute("aria-expanded", "true");
  }
}

function composeNews() {
  if (dashboard.role !== "admin") return;
  const types = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
  const items = [];
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${t("composePost")}</h2>
    <button id="dismiss" aria-label="${t("close")}">${icon("close")}</button></div>
    <form id="admin-edit"><div class="modal-body">
      <label class="announcement-choice"><input id="announcePost" type="checkbox">
        <span>${t("makeAnnouncement")}<small>${t("announcementHelp")}</small></span></label>
      <div class="field"><label for="topic">${t("event")}</label>
      <select id="topic">${options([["", t("generalNews")], ...dashboard.events.map((e) => [e.code, e.title])], "")}</select></div>
      <div class="field"><label for="newsBody">${t("postText")}</label>
      <textarea id="newsBody" dir="auto" maxlength="2000" rows="5" placeholder="${t("postPrompt")}"></textarea></div>
      <input type="file" id="newsFiles" multiple hidden accept="${types.join(",")}">
      <button id="pickFiles" type="button" class="outline">${icon("media")}${t("mediaLabel")}</button>
      <small>${t("mediaHelp")}</small>
      <div id="newsPreview" class="news-preview"></div></div>
      <div id="editError" role="status" aria-live="polite"></div>
      <div class="actions"><button id="cancel" class="outline" type="button">${t("cancel")}</button>${submitButton("publishPost")}</div>
    </form>`;
  const form = $("admin-edit"),
    input = $("newsFiles"),
    preview = $("newsPreview"),
    status = $("editError");
  $("dismiss").onclick = $("cancel").onclick = () => dialog.close();
  dialog.addEventListener("close", () => items.forEach((x) => URL.revokeObjectURL(x.url)), { once: true });
  $("pickFiles").onclick = () => input.click();
  function renderItems() {
    preview.replaceChildren();
    items.forEach((x, i) => {
      const tile = document.createElement("div");
      tile.innerHTML =
        newsAsset(x) +
        `<button type="button" aria-label="${t("removeMedia")} ${i + 1}">${icon("close")}</button>`;
      tile.querySelector("button").onclick = () => {
        URL.revokeObjectURL(x.url);
        items.splice(i, 1);
        renderItems();
      };
      preview.append(tile);
    });
    $("pickFiles").disabled = items.length === 4;
  }
  input.onchange = () => {
    const files = Array.from(input.files);
    input.value = "";
    if (
      items.length + files.length > 4 ||
      files.some((f) => !types.includes(f.type) || !f.size || f.size > 25 * 1024 * 1024)
    ) {
      status.textContent = t("mediaHelp");
      return;
    }
    status.textContent = "";
    for (const file of files) items.push({ file, mime: file.type, url: URL.createObjectURL(file) });
    renderItems();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    locked(async () => {
      const body = $("newsBody").value.trim();
      if (!body && !items.length) return (status.textContent = t("emptyPost"));
      form.inert = true;
      $("dismiss").disabled = true;
      try {
        const pending = items.filter((x) => !x.path);
        if (pending.length) {
          const { uploads } = await api("prepareMedia", { media: pending.map((x) => x.mime) });
          for (const [i, upload] of uploads.entries()) {
            status.textContent = t("uploadingNews") + " " + (i + 1) + " / " + pending.length;
            const res = await fetch(upload.url, {
              method: "PUT",
              headers: { "Content-Type": pending[i].mime },
              body: pending[i].file,
            });
            if (!res.ok) throw Error("mediaFailed");
            pending[i].path = upload.path;
          }
        }
        status.textContent = t("publishing");
        await api("publishPost", {
          body, event: $("topic").value, media: items.map((x) => x.path),
          announcement: $("announcePost").checked,
        });
        dialog.close();
        await loadNews();
        toast(t("published"));
      } catch (err) {
        if (err.message === "signIn") {
          dialog.close();
          throw err;
        }
        if (err.message === "invalid") items.forEach((x) => delete x.path);
        status.textContent = messageFor(err);
      } finally {
        form.inert = false;
        $("dismiss").disabled = false;
      }
    });
  };
  dialog.showModal();
  $("newsBody").focus();
}
