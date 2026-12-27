// node tests/mail_delivery.cjs — fake Google services, no network or live accounts.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../supabase/mail/ResetDelivery.gs"), "utf8");
const sent = [], acknowledged = [];
const jobs = ["en", "ar", "en", "ar"].map((lang, i) => ({
  address: "staff+" + i + "@example.test", token: String(i).repeat(64), ticket: i + 1, lang,
  setup: i < 2, expires: "2030-12-21T16:30:00+00:00",
}));
let locked = false;
vm.runInNewContext(source + "\ndeliver();", {
  LockService: {getScriptLock: () => ({tryLock: () => locked = true, releaseLock: () => locked = false})},
  MailApp: {getRemainingDailyQuota: () => 4, sendEmail: message => sent.push(message)},
  PropertiesService: {getScriptProperties: () => ({getProperty: () => "test-only"})},
  Utilities: {formatDate(date, zone) {
    assert.equal(zone, "Asia/Riyadh");
    assert.equal(date.toISOString(), "2030-12-21T16:30:00.000Z");
    return "2030-12-21 19:30";
  }},
  UrlFetchApp: {fetch(url, options) {
    const {op, p} = JSON.parse(options.payload);
    assert.equal(op, "deliverResets");
    assert.equal(p.key, "test-only");
    if (p.sent) acknowledged.push(p.sent);
    else assert.deepEqual([p.quota, p.setup], [4, true]);
    return {getResponseCode: () => 200, getContentText: () => JSON.stringify(p.sent ? {} : {jobs})};
  }},
});
assert.equal(locked, false);
assert.deepEqual(acknowledged, [1, 2, 3, 4]);
assert.equal(sent.length, jobs.length);
sent.forEach((message, i) => {
  const job = jobs[i];
  const target = "https://3x3-registration-xi.vercel.app/?portal=1&lang=" + job.lang +
    (job.setup ? "#setup=" : "#reset=") + job.token;
  assert.equal(message.to, job.address);
  assert.ok(message.body.includes(target));
  assert.ok(message.htmlBody.includes('href="' + target.replace("&","&amp;") + '"'));
  assert.ok(message.htmlBody.includes(job.lang === "ar" ? 'dir="rtl"' : 'dir="ltr"'));
  assert.equal(message.body.includes("2030-12-21 19:30"), job.setup);
  assert.equal(message.subject.includes("Reset") || message.subject.includes("إعادة"), !job.setup);
});
console.log("Setup and recovery emails passed in English and Arabic.");
