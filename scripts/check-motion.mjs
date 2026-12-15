import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const site = process.env.TEST_URL || "http://127.0.0.1:3250";
const errors = [];
async function check(width, reduce) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 740 : 820 },
    reducedMotion: reduce ? "reduce" : "no-preference",
    hasTouch: width < 600,
  });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(site, { waitUntil: "networkidle" });
    const fits = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert(await fits());
    const stage = page.locator(".flight");
    if (!reduce) {
      const lens = page.locator("#liquid path");
      await page.locator(".geo").hover();
      await page.waitForFunction(
        () =>
          document.querySelector("#liquid path")?.getAttribute("d")?.length >
          20,
      );
      await page.locator(".secondary").click();
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        const r = document.querySelector("#flight"),
          s = r.firstElementChild;
        window.scrollBy({
          top:
            r.getBoundingClientRect().top -
            parseFloat(getComputedStyle(s).top) +
            (r.clientHeight - s.clientHeight) * 0.5,
          behavior: "instant",
        });
      });
      await page.waitForFunction(
        () =>
          Math.abs(
            +document
              .querySelector(".flight")
              .style.getPropertyValue("--distance") - 0.5,
          ) < 0.05,
      );
      assert(
        await stage
          .locator("canvas")
          .evaluate(
            (c) =>
              c.width > 100 &&
              c.getContext("2d").getImageData(5, 5, 1, 1).data[3] === 255,
          ),
      );
      await page.locator(".motion-switch").click();
      await page.locator(".runway.still").waitFor({ state: "attached" });
      await page.locator(".motion-switch").click();
      await page.locator(".runway:not(.still)").waitFor({ state: "attached" });
    } else {
      assert.equal(
        await stage.evaluate((s) => getComputedStyle(s).position),
        "relative",
      );
      assert.equal(await page.locator(".motion-switch").isVisible(), false);
    }
    await page.locator(".lablink").click();
    await page.waitForURL("**/lab");
    await page.waitForLoadState("networkidle");
    assert(await fits());
    const current = page.locator(".route-face.current");
    const chosen = async (name) => {
      await page.locator(".nl-details h2").filter({ hasText: name }).waitFor();
      assert.equal(await current.locator("strong").innerText(), name);
    };
    await chosen("Treriksröset");
    await current.click();
    assert(await current.evaluate((el) => el.classList.contains("flipped")));
    await page.getByRole("button", { name: "Next link" }).click();
    await chosen("Västerås");
    await page
      .getByRole("button", { name: "Previous link" })
      .press("ArrowLeft");
    await chosen("Treriksröset");
    await page.waitForTimeout(820);
    const b = await current.boundingBox();
    await page.mouse.move(b.x + b.width * 0.75, b.y + 80);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.75 - 140, b.y + 80, { steps: 10 });
    await page.waitForTimeout(130);
    await page.mouse.up();
    await chosen("Västerås");
    await page.getByRole("button", { name: /Visby/ }).click();
    await chosen("Visby");
    console.log(width, reduce ? "reduced" : "motion", "passed");
  } finally {
    await page.close();
  }
}
try {
  await check(1366, false);
  await check(390, false);
  await check(360, true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
