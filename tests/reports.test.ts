import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clientIp,
  digest,
  identify,
  localReports,
  type LocalEntries,
} from "../lib/reports";

const report = {
  provider: "test",
  municipality: "Stockholm",
  issue: "offline",
};
const minute = 60_000;
const who = (i: number, at = 0) => identify("test", String(i), "192.0.2.1", at);

test("only signed portfolio IP or trusted Vercel header can supply client IP", () => {
  const ip = "192.0.2.2";
  const headers = new Headers({ "x-forwarded-for": ip, "x-nordlink-ip": ip });
  assert.equal(clientIp(headers, "test"), null);
  headers.set("x-vercel-forwarded-for", "192.0.2.1");
  headers.set("x-nordlink-signature", digest("bad", ip));
  assert.equal(clientIp(headers, "test"), "192.0.2.1");
  headers.set("x-nordlink-signature", digest("test", ip));
  assert.equal(clientIp(headers, "test"), ip);
});

test("five independent reports raise a warning, duplicates cannot sustain it", () => {
  const rows: LocalEntries = [];
  for (let i = 0; i < 5; i++) {
    const data = localReports(rows, 0, report, who(i));
    assert.equal(data.reports?.[0].possible, i === 4);
    assert.equal(data.hours?.[23], i + 1);
  }
  assert.equal(
    localReports(rows, 29 * minute, report, who(0)).error,
    "duplicate",
  );
  assert.equal(localReports(rows, 30 * minute).reports?.[0].possible, false);
  assert.equal(localReports(rows, 60 * minute).hours?.[22], 5);
  assert.equal(localReports(rows, 1440 * minute).reports?.length, 0);
});

test("network limits survive midnight and expire after 15 minutes", () => {
  const rows: LocalEntries = [];
  for (let i = 0; i < 12; i++) localReports(rows, -1, report, who(i, -1));
  assert.equal(localReports(rows, 0, report, who(12)).error, "limit");
  assert.equal(
    localReports(rows, 15 * minute, report, who(12)).error,
    undefined,
  );
});

test("different municipalities do not combine into one warning", () => {
  const rows: LocalEntries = [];
  for (let i = 0; i < 4; i++) localReports(rows, 0, report, who(i));
  const result = localReports(
    rows,
    0,
    { ...report, municipality: "Uppsala" },
    who(4),
  );
  assert.deepEqual(
    result.reports?.map((g) => g.possible),
    [false, false],
  );
});
