const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    for (const mobile of [false, true]) {
      const p = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1366, height: 768 },
        hasTouch: mobile,
        reducedMotion: "reduce",
      });
      await p.route("**/api/network", (r) =>
        r.fulfill({
          json: {
            events: [],
            routing: [1, 2, 10, 11].map((day) => ({
              date: "2026-12-" + String(day).padStart(2, "0"),
              value: 600 + day,
            })),
          },
        }),
      );
      await p.goto(process.env.TEST_URL || "http://127.0.0.1:3250");
      const slider = p.locator(".graph input");
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      for (const [fraction, i] of [
        [0.11, "1"],
        [0.89, "2"],
      ]) {
        const x = box.x + box.width * fraction,
          y = box.y + 55;
        if (mobile) await p.touchscreen.tap(x, y);
        else await p.mouse.click(x, y);
        assert.equal(await slider.inputValue(), i);
      }
      await slider.press("ArrowLeft");
      assert.equal(await slider.inputValue(), "1");
      console.log(mobile ? "touch passed" : "mouse passed");
    }
  } finally {
    await browser.close();
  }
})();
