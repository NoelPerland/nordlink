import { test } from "node:test";
import assert from "node:assert/strict";
import { areaSlug, findArea, municipalities, searchKey } from "../lib/catalog";
test("all municipality URLs round trip including Håbo and Habo", () => {
  assert.equal(municipalities.length, 290);
  for (const name of municipalities)
    assert.equal(findArea(areaSlug(name)), name);
  assert.equal(findArea("unknown"), undefined);
  assert.equal(searchKey(" Malmö "), "malmo");
});
