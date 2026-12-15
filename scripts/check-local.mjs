import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const origin = process.env.TEST_URL || "http://127.0.0.1:3250";
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 828 },
  });
  await page.goto(origin);
  await page.locator(".timestamp").waitFor();
  const map = page.locator(".geo");
  const box = await map.boundingBox();
  const x = Math.round(box.x + box.width * 0.62),
    y = Math.round(box.y + box.height * 0.7);
  const point = () =>
    page.locator(".atlas-layer").evaluate(
      (g, [x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(
          g.getScreenCTM().inverse(),
        );
        return [p.x, p.y];
      },
      [x, y],
    );
  await page.mouse.move(x, y);
  const start = await point();
  const reset = page.getByRole("button", { name: "Reset map" });
  await page.mouse.wheel(0, -100);
  await reset.waitFor({ timeout: 4000 });
  await page.waitForTimeout(240);
  assert.equal(await reset.innerText(), "1.35×");
  for (const d of [-10, -30, -90, 15]) await page.mouse.wheel(0, d);
  await page.waitForTimeout(250);
  const end = await point();
  assert.ok(
    Math.hypot(start[0] - end[0], start[1] - end[1]) < 0.1,
    "Cursor anchor drifted",
  );
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  assert.equal(await reset.innerText(), "2.25×");
  await reset.click();
  await page.waitForTimeout(600);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => window.scrollY > 0, null, { timeout: 3000 });
  await page.locator(".choose select").selectOption("Kiruna");
  assert.equal(
    await page.locator(".mapnote a").getAttribute("href"),
    new URL(origin).pathname.replace(/\/$/, "") + "/areas/kiruna",
  );
  await page.getByRole("button", { name: "Close city" }).click();
  const search = page.locator(".search input");
  await search.fill("Malmo");
  await search.press("Enter");
  await page.waitForURL("**/areas/malmo");
  await page
    .getByRole("heading", { name: "Internet outages in Malmö" })
    .waitFor();
  await page.waitForFunction(
    () => !document.body.innerText.includes("Checking local reports"),
  );
  assert.equal(await page.locator("tbody tr").count(), 5);
  await page.locator("main .btn.ink").click();
  assert.equal(await page.locator("[name=municipality]").inputValue(), "Malmö");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 800 });
  await search.fill("Upplands");
  await page.getByRole("link", { name: /Upplands Väsby/ }).click();
  await page.waitForURL("**/areas/upplands-vasby");
  await page.waitForFunction(
    () => !document.body.innerText.includes("Checking local reports"),
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
  if (process.env.AREA_SHOT)
    await page.screenshot({ path: process.env.AREA_SHOT, fullPage: true });
  console.log(
    origin,
    "wheel anchor, scrolling, deep links, search, report and mobile passed",
  );
} finally {
  await browser.close();
}
