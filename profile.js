"use strict";

function avatar(photo) {
  const label = dashboard.profile.name || dashboard.profile.email;
  const initials = label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return `<span class="avatar" aria-hidden="true">${photo ? `<img src="data:image/jpeg;base64,${html(photo)}" alt="">` : html(initials)}</span>`;
}
function accountMenu() {
  return `${activeGame ? "" : `<button type="button" data-action="profile" aria-label="${t("profile")}" title="${t("profile")}">${avatar(dashboard.profile.photo)}<span>${t("profile")}</span></button>`}
 <button type="button" class="link" data-action="logout" aria-label="${t("logout")}" title="${t("logout")}"><span>${t("logout")}</span>
 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/></svg></button>`;
}
function emailRecoveryForm() {
  return `<div class="portal-login"><div class="eyebrow"><i></i>${t("sport")}</div><h2>${t("resetPassword")}</h2>
 <form data-task="requestReset" class="stack"><p class="note">${t("emailHelp")}</p>
 ${inputField("login", "resetIdentifier", "text", 'dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false"')}
 <div class="error" role="alert" id="problem"></div>${submitButton("sendReset")}</form>
 ${button("useBackup", "useBackup", "link")}${button("loginPage", "backToLogin", "link")}</div>`;
}
function linkResetForm() {
  return `<div class="portal-login"><div class="eyebrow"><i></i>${t("sport")}</div><h2>${t("resetPassword")}</h2>
 <form data-task="resetByEmail" class="stack">${passwordFields()}
 <div class="error" role="alert" id="problem"></div>${submitButton("resetPassword")}</form>
 ${button("forgot", "sendAnother", "link")}${button("loginPage", "backToLogin", "link")}</div>`;
}
function recoveryForm() {
  return `<div class="portal-login"><div class="eyebrow"><i></i>${t("sport")}</div><h2>${t("resetPassword")}</h2>
 <form data-task="recover" class="stack">
 <p class="note">${t("recoverHelp")}</p>
 ${inputField("login", "identifier", "text", 'dir="ltr" autocomplete="username"')}
 ${inputField("code", "recoveryCode", "text", 'dir="ltr" autocomplete="one-time-code" spellcheck="false" autocapitalize="off"')}
 ${passwordFields()}
 <div class="error" role="alert" id="problem"></div>${submitButton("resetPassword")}</form>
 ${button("loginPage", "backToLogin", "link")}</div>`;
}

// Encode only the cropped pixels. The original file and its metadata stay on
// the device. Bound the encoded size to fit the existing registration gateway.
async function prepareAvatar(file, contain = false) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error("photoError");
  const bitmap = await createImageBitmap(file);
  try {
    const side = (contain ? Math.max : Math.min)(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    for (const [size, quality] of [
      [160, 0.85],
      [144, 0.75],
      [128, 0.65],
      [112, 0.5],
      [96, 0.35],
    ]) {
      canvas.width = canvas.height = size;
      ctx.fillStyle = "#182236";
      ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );
      const encoded = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      if (encoded.length <= 6800) return encoded;
    }
    throw Error("photoError");
  } finally {
    bitmap.close();
  }
}
function personalFields(p) {
  const team = dashboard.team;
  return `<div class="profile-identity">
 <div id="previewPhoto">${avatar(p.photo)}</div>
 <div><strong><bdi>${html(p.name || p.email)}</bdi></strong>
 <small>${t(dashboard.role)}${team ? " · " + html(team) : ""}</small>
 <div class="photo-tools"><button type="button" class="link" id="pickPhoto">${t("choosePhoto")}</button>
 <button type="button" class="link" id="removePhoto" ${p.photo ? "" : "hidden"}>${t("removePhoto")}</button></div>
 <input type="file" accept="image/jpeg,image/png,image/webp" id="photoFile" hidden></div></div>
 <small>${t("photoHint")}</small>
 ${editInput("name", "name", p.name, "text", 80, !team)}
 ${editInput("email", team ? "email" : "signInEmail", p.email, "email", team ? 80 : 180)}
 <div class="personal-row">${editInput("phone", "phone", p.phone, "tel", 80, !team)}${editInput("city", "homeCity", p.city, "text", 80, true)}</div>
 <small>${t(team ? "captainProfileHint" : "staffProfileHint")}</small>
 <div id="verifyEmail" hidden>${currentPassword()}</div>`;
}
function currentPassword() {
  return inputField("currentPassword", "currentPassword", "password", 'autocomplete="current-password"');
}
function securityFields(op, target) {
  if (op === "changePassword")
    return `${currentPassword()}${passwordFields()}<small>${t("passwordHelp")}</small>`;
  if (op === "issueReset")
    return `<div class="reset-target"><strong>${html(target.displayName || target.email)}</strong>
 <bdi>${html(target.team || target.login)}</bdi></div><p>${t("issueHelp")}</p>${currentPassword()}`;
  return `<h3>${t("recoveryCode")}</h3><p>${t("backupHelp")}</p>
 ${dashboard.profile.hasBackup ? `<small class="backup-active">${t("backupExists")}</small>` : ""}${currentPassword()}`;
}
function openProfile(target = null) {
  const p = dashboard.profile;
  let photo = p.photo;
  const draft = { ...p };
  const actions = { saveProfile: "personal", changePassword: "password", backupCode: "recovery" };
  const submit = {
    saveProfile: "saveChanges",
    changePassword: "changePassword",
    backupCode: "makeBackup",
    issueReset: "resetCode",
  };
  dialog.innerHTML = `<div class="section-head"><h2 id="dialog-title">${t(target ? "resetCode" : "profile")}</h2>
 <button id="dismiss" aria-label="${t("close")}" type="button">${icon("close")}</button></div>
 <div id="settings"></div>`;
  const settings = $("settings");
  $("dismiss").onclick = () => dialog.close();
  function renderSettings(op) {
    settings.innerHTML = `${
      target
        ? ""
        : `<nav class="profile-tabs">${Object.entries(actions)
            .map(
              ([id, k]) =>
                `<button type="button" data-pane="${id}" aria-pressed="${id === op}">${t(k)}</button>`,
            )
            .join("")}</nav>`
    }
  <form id="profileForm"><div class="modal-body">${op === "saveProfile" ? personalFields({ ...draft, photo }) : securityFields(op, target)}</div>
   <div id="profileError" role="alert" class="error"></div>
   <div class="actions"><button type="button" class="outline" id="cancel">${t("cancel")}</button>${submitButton(submit[op])}</div></form>`;
    const form = $("profileForm"),
      error = $("profileError");
    const setWorking = (working) => {
      settings.inert = working;
      $("dismiss").disabled = working;
    };
    $("cancel").onclick = () => dialog.close();
    for (const b of settings.querySelectorAll("[data-pane]"))
      b.onclick = () => {
        if (b.dataset.pane === op) return;
        if (op === "saveProfile")
          for (const field of ["name", "phone", "email", "city"]) draft[field] = $(field).value;
        renderSettings(b.dataset.pane);
      };
    if (op === "saveProfile") {
      const updatePhoto = (encoded) => {
        photo = encoded;
        $("previewPhoto").innerHTML = avatar(photo);
        $("removePhoto").hidden = !photo;
      };
      $("pickPhoto").onclick = () => $("photoFile").click();
      $("removePhoto").onclick = () => {
        updatePhoto("");
        error.textContent = "";
      };
      $("photoFile").onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        e.target.value = "";
        error.textContent = "";
        setWorking(true);
        try {
          const encoded = await prepareAvatar(file);
          if (form.isConnected) updatePhoto(encoded);
        } catch {
          error.textContent = t("photoError");
        } finally {
          if (form.isConnected) setWorking(false);
        }
      };
      $("email").oninput = () => {
        const changed = $("email").value.trim().toLowerCase() !== p.email.trim().toLowerCase();
        $("verifyEmail").hidden = $("currentPassword").disabled = !changed;
      };
      $("email").oninput();
    }
    form.onsubmit = (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (op === "changePassword") {
        const issue = passwordProblem(data.password, data.repeat);
        if (issue) {
          error.textContent = t(issue);
          return;
        }
        delete data.repeat;
      }
      if (op === "saveProfile") data.photo = photo;
      if (target) {
        data.target = target.userId;
        data.targetRevision = target.revision;
      }
      locked(async () => {
        error.textContent = "";
        setWorking(true);
        try {
          const result = await api(op, { ...data, userId: p.userId, revision: p.revision });
          form.reset();
          if (result.code) showCode(result.code, !!target);
          else dialog.close();
          await loadDashboard();
          if (!result.code) toast(t(op === "changePassword" ? "passwordChanged" : "updated"));
        } catch (e) {
          if (!form.isConnected || !dialog.open || e.message === "signIn") {
            dialog.close();
            throw e;
          }
          error.textContent = messageFor(e);
        } finally {
          if (settings.isConnected) setWorking(false);
        }
      });
    };
  }
  function showCode(code, assisted) {
    const grouped = code.match(/.{4}/g).join("-");
    settings.innerHTML = `<div class="modal-body code-result"><h3>${t(assisted ? "resetCode" : "recoveryCode")}</h3>
   <p>${t(assisted ? "giveCode" : "keepCode")}</p><code dir="ltr">${html(grouped)}</code>
   <div class="actions"><span role="status" id="copiedCode"></span>
   <button type="button" class="primary" id="copyCode">${icon("copy")}${t("copyCode")}</button></div></div>`;
    $("copyCode").onclick = async () => {
      try {
        await navigator.clipboard.writeText(grouped);
        $("copiedCode").textContent = t("codeCopied");
      } catch {
        await copyModal("copyCode", grouped);
      }
    };
  }
  renderSettings(target ? "issueReset" : "saveProfile");
  dialog.addEventListener(
    "close",
    () => {
      settings.remove();
    },
    { once: true },
  );
  dialog.showModal();
}
