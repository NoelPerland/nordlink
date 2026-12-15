import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseAtlas,
  fresh,
  incidents,
  parseRadar,
  parseIoda,
  parseRouting,
} from "../lib/network";

test("routing uses observed ASNs, preserves gaps and ignores missing samples", () => {
  const stats = [620, -1, 633].map((asns_ris, i) => ({
    stats_date: "2026-01-0" + (3 - i) + "T00:00:00",
    asns_ris,
    asns_stats: 800,
  }));
  assert.deepEqual(parseRouting({ status: "ok", data: { stats } }), [
    { date: "2026-01-01T00:00:00.000Z", value: 633 },
    { date: "2026-01-03T00:00:00.000Z", value: 620 },
  ]);
});

test("quiet and broken responses stay distinct", () => {
  assert.deepEqual(
    parseRadar({ success: true, result: { annotations: [] } }),
    [],
  );
  assert.throws(() =>
    parseRadar({ success: false, result: { annotations: [] } }),
  );
  assert.throws(() => parseRouting({ status: "ok", data: { stats: [] } }));
  assert.throws(() =>
    parseIoda({ type: "outages.events", error: "offline", data: [] }),
  );
});

test("an open event stays open and rejects non-HTTPS links", () => {
  const [event] = parseRadar({
    success: true,
    result: {
      annotations: [
        {
          startDate: "2026-01-01T01:00:00+01:00",
          endDate: null,
          linkedUrl: "javascript:alert(0)",
        },
      ],
    },
  });
  assert.equal(event.start, "2026-01-01T00:00:00.000Z");
  assert.equal(event.end, null);
  assert.match(event.url!, /^https:\/\/radar\.cloudflare\.com/);
});

test("IODA signals use seconds and retain uncertainty", () => {
  const [event] = parseIoda({
    type: "outages.events",
    error: null,
    data: [{ location: "country/SE", start: 1700000000, duration: 65 }],
  });
  assert.equal(Date.parse(event.end!) - Date.parse(event.start), 65000);
  assert.match(event.title, /Possible/);
});

test("daily prefix series preserve fractions, zeros and unavailable readings", () => {
  const stats = [
    {
      stats_date: "2026-12-01T00:00:00",
      asns_ris: 639,
      v4_prefixes_ris: 5827,
      v6_prefixes_ris: 942.5,
    },
    {
      stats_date: "2026-12-02T00:00:00",
      asns_ris: 638.5,
      v4_prefixes_ris: 0,
      v6_prefixes_ris: -1,
    },
  ];
  const days = parseRouting({ status: "ok", data: { stats } });
  assert.equal(days[0].ipv6, 942.5);
  assert.equal(days[1].ipv4, 0);
  assert.equal(days[1].ipv6, undefined);
  assert.equal(days[1].value, 638.5);
});

test("refresh overdue events, fall back on failure and preserve the original source time", async () => {
  const now = Date.now();
  const old = {
    radarSource: "IODA" as const,
    events: [],
    radarAt: new Date(now - 300000).toISOString(),
  };
  const next = { ...old, radarAt: new Date(now).toISOString() };
  const fail = async () => {
    throw Error("offline");
  };
  assert.equal(fresh(old.radarAt, now), false);
  assert.equal(fresh(old.radarAt, now - 1), true);
  assert.equal(
    await incidents(
      async () => old,
      async () => next,
      false,
    ),
    next,
  );
  assert.equal(
    await incidents(
      async (source) => (source === "IODA" ? next : fail()),
      fail,
      true,
    ),
    next,
  );
  assert.equal(await incidents(async () => old, fail, false), old);
  assert.equal(await incidents(fail, fail, true), null);
});
test("public probes are aggregated by distance and partial snapshots rejected", () => {
  const probe = {
    id: 1,
    country_code: "SE",
    is_public: true,
    status: { id: 1 },
    geometry: { type: "Point", coordinates: [18.03, 59.31] },
  };
  const page = {
    count: 2,
    next: null,
    results: [probe, { ...probe, id: 2, geometry: null }],
  };
  const result = parseAtlas(page);
  assert.equal(result.connected, 2);
  assert.equal(result.nearby.Stockholm, 1);
  assert.equal(result.nearby.Kiruna, 0);
  assert.throws(() => parseAtlas({ ...page, next: "more" }));
  assert.throws(() => parseAtlas({ ...page, count: 3 }));
  assert.throws(() => parseAtlas({ ...page, results: [probe, probe] }));
  assert.throws(() => parseAtlas({ ...page, count: 0, results: [] }));
});
