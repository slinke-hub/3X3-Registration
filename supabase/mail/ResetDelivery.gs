// Private Apps Script. Run install once using the approved sender account.
// Pair only the fingerprint with the registration database. Never log the key.
function install() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty("deliveryKey")) {
    properties.setProperty("deliveryKey", Utilities.getUuid() + Utilities.getUuid());
  }
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, properties.getProperty("deliveryKey"));
  const fingerprint = bytes.map(b => ("0" + ((b + 256) % 256).toString(16)).slice(-2)).join("");
  console.log("Sender fingerprint " + fingerprint);
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "deliver")) {
    ScriptApp.newTrigger("deliver").timeBased().everyMinutes(1).create();
  }
}

function deliveryCall(data) {
  data.key = PropertiesService.getScriptProperties().getProperty("deliveryKey");
  if (!data.key) throw new Error("Run install first");
  const response = UrlFetchApp.fetch("https://pxvyjhrpuhuletlijgkg.supabase.co/functions/v1/court3-gateway", {
    method: "post", contentType: "application/json", followRedirects: false,
    payload: JSON.stringify({op: "deliverResets", p: data, session_id: ""}), muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) throw new Error("Delivery service unavailable");
  const result = JSON.parse(response.getContentText());
  if (result.error === "denied") return {jobs: []};
  if (result.error) throw new Error("Delivery request failed - " + (["network", "invalid", "badInvite", "signIn"].includes(result.error) ? result.error : "unexpected"));
  return result;
}

function deliver() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const batch = deliveryCall({setup: true, quota: MailApp.getRemainingDailyQuota()});
    for (const job of batch.jobs) {
      if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z0-9-]+$/.test(job.address) || !/^[0-9a-f]{64}$/.test(job.token)) continue;
      const ar = job.lang === "ar";
      const setup = job.setup === true;
      const url = "https://3x3-registration-xi.vercel.app/?portal=1&lang=" + (ar ? "ar" : "en") + (setup ? "#setup=" : "#reset=") + job.token;
      const team = /^(3X3|5X5|1V1)-[0-9]{4}-[A-Z0-9]{4}$/.test(job.team) ? " · " + job.team : "";
      const title = setup ? (ar ? "تعيين كلمة مرور حساب البطولة" : "Set up your tournament password") : ar ? "إعادة تعيين كلمة المرور" : "Reset your tournament password";
      const deadline = setup ? Utilities.formatDate(new Date(job.expires), "Asia/Riyadh", "yyyy-MM-dd HH:mm") : "";
      const note = setup ? (ar
        ? "أنشأ المسؤول حسابًا لك ضمن طاقم البطولة. استخدم هذا الرابط مرة واحدة لتعيين كلمة المرور قبل " + deadline + " بتوقيت الرياض. إذا لم تتوقع هذه الدعوة فتجاهل الرسالة."
        : "An admin created a tournament staff account for you. Use this link once to choose a password before " + deadline + " Riyadh time. If you didn't expect this invitation, ignore this email.")
        : ar ? "ينتهي الرابط بعد 30 دقيقة من الطلب. إذا لم تطلبه فتجاهل الرسالة." : "This private link works once and expires 30 minutes after your request. If you didn’t request it, ignore this email.";
      MailApp.sendEmail({
        to: job.address, subject: title + team, name: "3X3 Tournament",
        body: title + team + "\n\n" + url + "\n\n" + note,
        htmlBody: '<div dir="' + (ar ? "rtl" : "ltr") + '" style="font:16px Arial,sans-serif;padding:24px;color:#142039"><b>3X3 Tournament' + team +
          '</b><p><a style="display:inline-block;background:#ff792e;color:#111827;padding:15px;text-decoration:none;border-radius:8px" href="' +
          url.replace(/&/g, "&amp;") + '">' + title + '</a></p><p>' + note + '</p></div>'
      });
      deliveryCall({sent: job.ticket});
    }
  } finally {
    lock.releaseLock();
  }
}
