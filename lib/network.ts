import { z } from "zod";

type Event = {
  title: string;
  start: string;
  end: string | null;
  url?: string;
  provider?: string;
};
export type Network = {
  events: Event[];
  atlas: Atlas | null;
  alerts: Alerts | null;
  routing: { date: string; value: number; ipv4?: number; ipv6?: number }[];
  radarSource: "Cloudflare Radar" | "IODA";
  radarAt: string | null;
  ripeAt: string | null;
  radarStale: boolean;
  ripeStale: boolean;
};

const stamp = z.iso
  .datetime({ offset: true, local: true })
  .transform((value) =>
    new Date(
      /[Z+-]\d{2}:\d{2}$|Z$/.test(value) ? value : value + "Z",
    ).toISOString(),
  );

export function parseRouting(raw: unknown): Network["routing"] {
  const { data } = z
    .object({
      status: z.literal("ok"),
      data: z.object({
        stats: z.array(
          z.object({
            stats_date: stamp,
            asns_ris: z.number(),
            v4_prefixes_ris: z.number().nullish(),
            v6_prefixes_ris: z.number().nullish(),
          }),
        ),
      }),
    })
    .parse(raw);
  const days = new Map<string, Network["routing"][number]>();
  for (const point of data.stats) {
    if (point.asns_ris >= 0)
      days.set(point.stats_date, {
        date: point.stats_date,
        value: point.asns_ris,
        ...(point.v4_prefixes_ris != null && point.v4_prefixes_ris >= 0
          ? { ipv4: point.v4_prefixes_ris }
          : {}),
        ...(point.v6_prefixes_ris != null && point.v6_prefixes_ris >= 0
          ? { ipv6: point.v6_prefixes_ris }
          : {}),
      });
  }
  if (!days.size) throw new Error("Missing routing history");
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([, point]) => point);
}

export function parseRadar(raw: unknown): Event[] {
  const { result } = z
    .object({
      success: z.literal(true),
      result: z.object({
        annotations: z.array(
          z.object({
            description: z.string().nullish(),
            startDate: stamp,
            endDate: stamp.nullable(),
            linkedUrl: z.string().nullish(),
          }),
        ),
      }),
    })
    .parse(raw);
  return result.annotations
    .map((item) => ({
      title: item.description?.trim() || "Network disruption in Sweden",
      start: item.startDate,
      end: item.endDate,
      url: z.url({ protocol: /^https$/ }).safeParse(item.linkedUrl).success
        ? item.linkedUrl!
        : "https://radar.cloudflare.com/outage-center?location=SE",
    }))
    .sort((a, b) => b.start.localeCompare(a.start));
}

export function parseIoda(raw: unknown): Event[] {
  const { data } = z
    .object({
      type: z.literal("outages.events"),
      error: z.null(),
      data: z.array(
        z.object({
          location: z.literal("country/SE"),
          start: z.number().int().positive(),
          duration: z.number().nonnegative().nullable(),
        }),
      ),
    })
    .parse(raw);
  return data
    .map((item) => ({
      title: "Possible connectivity disruption in Sweden",
      start: new Date(item.start * 1000).toISOString(),
      end: item.duration
        ? new Date((item.start + item.duration) * 1000).toISOString()
        : null,
      url: "https://ioda.inetintel.cc.gatech.edu/country/SE",
    }))
    .sort((a, b) => b.start.localeCompare(a.start));
}

async function getJSON(url: string, token?: string) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: token ? { Authorization: "Bearer " + token } : undefined,
  });
  if (!response.ok)
    throw new Error("Network source returned " + response.status);
  return response.json();
}

export async function fetchRouting() {
  const day = (offset: number) =>
    new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
  const query = new URLSearchParams({
    resource: "se",
    starttime: day(29),
    endtime: day(0),
    resolution: "1d",
  });
  const routing = parseRouting(
    await getJSON(
      "https://stat.ripe.net/data/country-resource-stats/data.json?" + query,
    ),
  );
  return { routing, ripeAt: new Date().toISOString() };
}

export async function fetchEvents(source: Network["radarSource"]) {
  const until = Math.floor(Date.now() / 1000);
  const events =
    source === "Cloudflare Radar"
      ? parseRadar(
          await getJSON(
            "https://api.cloudflare.com/client/v4/radar/annotations/outages?location=SE&dateRange=7d",
            process.env.RADAR_TOKEN,
          ),
        )
      : parseIoda(
          await getJSON(
            "https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?entityType=country&entityCode=SE&from=" +
              (until - 604800) +
              "&until=" +
              until,
          ),
        );
  return {
    events,
    radarSource: source,
    radarAt: new Date(until * 1000).toISOString(),
  };
}

export const fresh = (at?: string | null, now = Date.now()) =>
  !!at && Date.parse(at) <= now && now - Date.parse(at) < 300000;

type Reading = Awaited<ReturnType<typeof fetchEvents>>;
export async function incidents(
  cached: (source: Network["radarSource"]) => Promise<Reading>,
  refresh: typeof fetchEvents,
  radar: boolean,
) {
  let last: Reading | null = null;
  const sources: Network["radarSource"][] = radar
    ? ["Cloudflare Radar", "IODA"]
    : ["IODA"];
  for (const source of sources) {
    const sample = await cached(source).catch(() => null);
    if (sample && fresh(sample.radarAt)) return sample;
    if (sample && (!last || sample.radarAt > last.radarAt)) last = sample;
    // A cold miss already attempted the upstream. Only force a refresh
    // when Next served an expired snapshot during revalidation.
    if (sample) {
      const current = await refresh(source).catch(() => null);
      if (current && fresh(current.radarAt)) return current;
    }
  }
  return last;
}

type Alerts = { at: string; signals: number };
export async function fetchAlerts(): Promise<Alerts> {
  const end = Math.floor(Date.now() / 1000);
  const raw = await getJSON(
    "https://api.ioda.inetintel.cc.gatech.edu/v2/outages/alerts?entityType=country&entityCode=SE&from=" +
      (end - 3600) +
      "&until=" +
      end,
  );
  const { data } = z
    .object({
      type: z.literal("outages.alerts"),
      error: z.null(),
      data: z.array(
        z.object({
          entity: z.object({
            type: z.literal("country"),
            code: z.literal("SE"),
          }),
          time: z.number().int(),
        }),
      ),
    })
    .parse(raw);
  return {
    at: new Date(end * 1000).toISOString(),
    signals: data.filter((a) => a.time >= end - 3600 && a.time <= end).length,
  };
}

// WGS84 city centres, independent of the atlas illustration.
const centres: Record<string, [number, number]> = {
  Stockholm: [59.33, 18.07],
  Uppsala: [59.86, 17.64],
  Göteborg: [57.71, 11.97],
  Malmö: [55.61, 13],
  Luleå: [65.58, 22.15],
  Umeå: [63.83, 20.26],
  Kiruna: [67.86, 20.23],
  Sundsvall: [62.39, 17.31],
  Östersund: [63.18, 14.64],
  Karlstad: [59.38, 13.5],
  Linköping: [58.41, 15.62],
  Visby: [57.64, 18.3],
};
type Atlas = { at: string; connected: number; nearby: Record<string, number> };
export function parseAtlas(raw: unknown) {
  const { count, results } = z
    .object({
      count: z.number().int().positive(),
      next: z.null(),
      results: z.array(
        z.object({
          id: z.number().int(),
          country_code: z.literal("SE"),
          is_public: z.literal(true),
          status: z.object({ id: z.literal(1) }),
          geometry: z
            .object({
              type: z.literal("Point"),
              coordinates: z.tuple([z.number(), z.number()]),
            })
            .nullable(),
        }),
      ),
    })
    .parse(raw);
  if (
    new Set(results.map((r) => r.id)).size !== count ||
    results.length !== count
  )
    throw Error("Incomplete Swedish probe data");
  const nearby: Record<string, number> = {};
  const rad = Math.PI / 180;
  for (const [city, [lat, lon]] of Object.entries(centres)) {
    nearby[city] = results.filter(({ geometry }) => {
      if (!geometry) return false;
      const [x, y] = geometry.coordinates;
      const h =
        Math.sin(((y - lat) * rad) / 2) ** 2 +
        Math.cos(lat * rad) *
          Math.cos(y * rad) *
          Math.sin(((x - lon) * rad) / 2) ** 2;
      return 12742 * Math.asin(Math.sqrt(h)) <= 25;
    }).length;
  }
  return { connected: count, nearby };
}

export async function fetchAtlas(): Promise<Atlas> {
  const at = new Date().toISOString();
  const raw = await getJSON(
    "https://atlas.ripe.net/api/v2/probes/?country_code=SE&status=1&is_public=true&page_size=500",
  );
  return { at, ...parseAtlas(raw) };
}
