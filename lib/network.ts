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
    signal: AbortSignal.timeout(6500),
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
  return { events, radarAt: new Date().toISOString() };
}
