import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRadar, parseIoda, parseRouting } from "../lib/network";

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
