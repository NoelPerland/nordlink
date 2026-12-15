import { unstable_cache } from "next/cache";
import {
  fetchEvents,
  fetchRouting,
  fetchAlerts,
  fetchAtlas,
  incidents,
  fresh,
  type Network,
} from "../../../lib/network";

// Revalidate well before the five-minute freshness deadline.
const events = unstable_cache(fetchEvents, ["se-events-v2"], {
  revalidate: 120,
});
// Key short-lived observations by time so the first visitor after a quiet
// period gets a new sample, not the previous period's stale response.
function observation<T>(key: string, read: () => Promise<T>) {
  const cached = unstable_cache((_period: number) => read(), [key], {
    revalidate: 300,
  });
  return () => cached(Math.floor(Date.now() / 180000));
}
const atlas = observation("se-atlas-v1", fetchAtlas);
const alerts = observation("se-alerts-v1", fetchAlerts);
const history = unstable_cache(fetchRouting, ["se-routing-v2"], {
  revalidate: 86400,
});
let pending: Promise<Network> | undefined;

async function snapshot(): Promise<Network> {
  const radar = Boolean(process.env.RADAR_TOKEN);
  const [outages, stats, probes, signals] = await Promise.all([
    incidents(events, fetchEvents, radar),
    history().catch(() => null),
    atlas().catch(() => null),
    alerts().catch(() => null),
  ]);
  return {
    radarSource: outages?.radarSource ?? (radar ? "Cloudflare Radar" : "IODA"),
    events: outages?.events ?? [],
    routing: stats?.routing ?? [],
    radarAt: outages?.radarAt ?? null,
    ripeAt: stats?.ripeAt ?? null,
    radarStale: !fresh(outages?.radarAt),
    ripeStale: !stats || Date.now() - Date.parse(stats.ripeAt) > 86400000,
    atlas: fresh(probes?.at) ? probes : null,
    alerts: fresh(signals?.at) ? signals : null,
  };
}

export async function GET() {
  pending ??= snapshot().finally(() => {
    pending = undefined;
  });
  const result = await pending;
  const times = [result.radarAt, result.atlas?.at, result.alerts?.at].filter(
    Boolean,
  );
  const ttl = result.radarStale
    ? 0
    : Math.max(
        0,
        Math.min(
          30,
          ...times.map((t) =>
            Math.floor((Date.parse(t!) + 300000 - Date.now()) / 1000),
          ),
        ),
      );
  return Response.json(result, {
    headers: {
      "Cache-Control": ttl ? "public, max-age=0, s-maxage=" + ttl : "no-store",
    },
  });
}
