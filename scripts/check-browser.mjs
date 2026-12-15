import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const origin = process.env.TEST_URL || "http://127.0.0.1:3250";
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.status() + " " + r.url().slice(0, 120));
});
try {
  await page.goto(origin);
  await page.waitForFunction(
    () => !document.querySelector(".status")?.textContent.includes("Checking"),
    null,
    { timeout: 20000 },
  );
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [360, 640],
    [844, 390],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/" + width + ".png" });
  }
  await page.setViewportSize({ width: 360, height: 640 });
  const menu = page.getByRole("button", { name: "Navigation" });
  await menu.click();
  assert(
    await page
      .locator("nav a")
      .first()
      .evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  assert(await menu.evaluate((el) => el === document.activeElement));
  await menu.click();
  await page.locator(".timestamp").click({ timeout: 4000 });
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  const search = page.getByRole("textbox", { name: "Find a provider" });
  await search.focus();
  await search.press("ArrowDown");
  assert(
    await page
      .locator(".matches a")
      .first()
      .evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".matches").count(), 0);
  await page.setViewportSize({ width: 1366, height: 768 });
  if (await page.locator(".week").count()) {
    const periods = page.locator(".week button");
    assert.equal(await periods.count(), 7);
    await periods.first().click();
    assert.equal(await periods.first().getAttribute("aria-pressed"), "true");
  }
  if (await page.locator(".graph").count()) {
    const slider = page.locator(".graph input");
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "0");
    await slider.press("End");
  }
  const zoomIn = page.getByRole("button", { name: "Zoom in", exact: true });
  for (let i = 0; i < 5; i++) await zoomIn.click();
  assert.ok(await zoomIn.isDisabled());
  const reset = page.getByRole("button", { name: "Reset map" });
  assert.equal(await reset.innerText(), "8×");
  await page.waitForTimeout(600);
  const map = page.locator(".geo");
  const box = await map.boundingBox();
  const layer = page.locator(".atlas-layer");
  const before = await layer.getAttribute("style");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, {
    steps: 5,
  });
  await page.mouse.up();
  assert.notEqual(await layer.getAttribute("style"), before);
  await reset.click();
  await page.waitForTimeout(600);
  await page.locator(".pin").first().click();
  await page.locator(".mapnote button.link").click();
  assert.equal(
    await page.locator("[name=municipality]").inputValue(),
    "Stockholm",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Quick check", { exact: true }).click();
  await page.getByText("Start quick check").click();
  await page.getByText("Test again").waitFor({ timeout: 20000 });
  assert.equal(await page.locator(".pings i").count(), 5);
  await page.keyboard.press("Escape");
  await page.locator("input[type=text],.search input").first().fill("Telia");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/providers/telia", { timeout: 10000 });
  await page.locator(".provider-place").selectOption("Kiruna");
  await page.locator(".mapnote").waitFor();
  assert.equal(await page.locator(".choose select").inputValue(), "Kiruna");
  await page.locator(".hero-actions .blue").click();
  assert.equal(
    await page.locator("[name=municipality]").inputValue(),
    "Kiruna",
  );
  assert.equal(await page.locator("[name=provider]").inputValue(), "telia");
  await page.getByLabel("Slow speeds").check();
  assert.equal(
    await page.locator("form input[name=issue]:checked").inputValue(),
    "Slow speeds",
  );
  await page.keyboard.press("Escape");
  await page.locator(".lablink").click();
  await page.waitForURL("**/lab", { timeout: 10000 });
  await page.getByRole("button", { name: /Visby/ }).click();
  assert.equal(
    await page.locator(".nl-details h2").innerText(),
    "Malmö to Visby",
  );
  await page.getByRole("button", { name: "Acknowledge" }).click();
  await page.getByRole("slider").press("End");
  assert.match(await page.getByRole("status").last().innerText(), /Recovered/);
  await page.getByText("Restart", { exact: true }).click();
  assert(await page.getByRole("button", { name: "Acknowledge" }).isVisible());
  assert.equal(
    new URL(page.url()).pathname,
    new URL(origin).pathname.replace(/\/$/, "") + "/lab",
  );
  console.log(await page.title(), page.url());
  assert.equal(errors.length, 0, errors.join(","));
} finally {
  await browser.close();
}
