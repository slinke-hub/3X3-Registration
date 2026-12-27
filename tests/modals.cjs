// Run with Node and Playwright Chromium. Uses only a local file and fake records.
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
    const failures = [];
    page.setDefaultTimeout(5000);
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("dialog", (dialog) => {
      failures.push("Unexpected browser " + dialog.type());
      return dialog.dismiss();
    });
    const home = pathToFileURL(require.resolve("../index.html")).href;
    const prompt = page.locator("#prompt-dialog[open]");
    const closed = () => page.waitForSelector("#prompt-dialog:empty", { state: "attached" });
    for (const lang of ["en", "ar"]) {
      await page.goto(home + "?lang=" + lang);
      await page.click('[data-task="login"] [type="submit"]');
      await prompt.waitFor();
      await page.keyboard.press("Escape");
      await page.waitForSelector("#login:focus");

      await page.evaluate(() => {
        dashboard = { login: "admin@example.test" };
        editDialog("editUser", {
          login: "staff@example.test", email: "staff@example.test", role: "scorer", enabled: true,
        });
      });
      await page.selectOption("#roleEdit", "admin");
      await page.click("#admin-edit [type=submit]");
      await prompt.waitFor();
      assert.match(await prompt.innerText(), /staff@example\.test/);
      assert.equal(await page.evaluate(() => document.activeElement.id), "prompt-cancel");
      await page.click("#prompt-cancel");
      await closed();
      assert.equal(await page.inputValue("#roleEdit"), "admin");
      assert(await page.isVisible("#admin-edit"));

      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
        $("admin-edit").insertAdjacentHTML("beforeend", button("link", "link", "outline", "test-link"));
      });
      await page.click("#admin-edit [data-action=link]");
      assert.equal(await page.inputValue("#manual-copy"), "test-link");
      await page.click("#prompt-dismiss");
      await closed();
      assert(await page.isVisible("#admin-edit"));
      await page.click("#cancel");

      await page.evaluate(() => {
        dashboard.teams = [{ ref: "1", tag: "RED" }, { ref: "2", tag: "BLU" }];
        activeGame = { home: "1", away: "2", status: "finished" };
        rows = [{ team: "1", pts: 11 }, { team: "2", pts: 9 }];
        window.decision = confirmScore("finalize", "finalQuestion");
      });
      await prompt.waitFor();
      assert.match(await prompt.innerText(), /RED\s+11.*BLU\s+9/);
      assert(await prompt.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await page.click("#prompt-confirm");
      assert.equal(await page.evaluate(() => window.decision), true);

      // Exercise the real jsPDF error path without creating or sharing a file.
      const exportAttempt = page.evaluate(async () => {
        await vendor("jspdf");
        reportCanvas = () => document.createElement("canvas");
        const original = window.Blob;
        window.Blob = class { constructor() { throw new Error("Simulated PDF failure"); } };
        try {
          await shareReport("download");
        } finally {
          window.Blob = original;
        }
      }).catch((error) => failures.push(error.message));
      await prompt.waitFor();
      assert.match(await page.innerText("#prompt-title"), /PDF/);
      await page.click("#prompt-cancel");
      await exportAttempt;
      await closed();
      await page.goto(home + "?event=open&lang=" + lang);
      await page.click("#clear");
      await prompt.waitFor();
      await page.keyboard.press("Escape");
      await closed();
      assert.equal(await page.evaluate(() => document.activeElement.id), "clear");

      await page.focus("a.brand");
      await page.keyboard.press("Enter");
      await page.waitForSelector('[data-task="login"]');
      assert.equal(await page.getAttribute("html", "lang"), lang);
      await page.click('[data-action="forgot"]');
      await page.waitForSelector('[data-task="requestReset"]');
      await page.click("a.court-art");
      await page.waitForSelector('[data-task="login"]');
    }
    assert.deepEqual(failures, []);
    console.log("English and Arabic modal checks passed.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
