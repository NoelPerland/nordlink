import { unstable_cache } from "next/cache";
import { fetchEvents, fetchRouting, type Network } from "../../../lib/network";

// Keep the source's original fetch time through background revalidation.
// A thrown upstream error must never replace good cached data with an empty list.
const events = unstable_cache(fetchEvents, ["se-events-v1"], {
  revalidate: 300,
});
const history = unstable_cache(fetchRouting, ["se-routing-v2"], {
  revalidate: 86400,
});
let pending: Promise<Network> | undefined;

async function snapshot(): Promise<Network> {
  const radarSource = process.env.RADAR_TOKEN ? "Cloudflare Radar" : "IODA";
  const [outages, stats] = await Promise.all([
    events(radarSource).catch(() => null),
    history().catch(() => null),
  ]);
  return {
    radarSource,
    events: outages?.events ?? [],
    routing: stats?.routing ?? [],
    radarAt: outages?.radarAt ?? null,
    ripeAt: stats?.ripeAt ?? null,
    radarStale: !outages || Date.now() - Date.parse(outages.radarAt) > 300000,
    ripeStale: !stats || Date.now() - Date.parse(stats.ripeAt) > 86400000,
  };
}

export async function GET() {
  pending ??= snapshot().finally(() => {
    pending = undefined;
  });
  return Response.json(await pending, {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=30" },
  });
}
