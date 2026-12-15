import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export type Submission = {
  provider: string;
  municipality: string;
  issue: string;
};
export type Identity = { browser: string; network: string; previous: string };
export type Summary = {
  available: boolean;
  reports: {
    provider: string;
    municipality: string;
    count: number;
    possible: boolean;
  }[];
  hours: number[];
};
export const unavailable: Summary = {
  available: false,
  reports: [],
  hours: [],
};

export function digest(secret: string, value: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function clientIp(headers: Headers, secret: string) {
  const claimed = headers.get("x-nordlink-ip") || "";
  const sig = headers.get("x-nordlink-signature") || "";
  if (
    isIP(claimed) &&
    /^[a-f0-9]{64}$/.test(sig) &&
    timingSafeEqual(Buffer.from(sig), Buffer.from(digest(secret, claimed)))
  )
    return claimed;
  const edge = headers.get("x-vercel-forwarded-for") || "";
  return isIP(edge) ? edge : null;
}

const minute = 60_000;
const day = 1440 * minute;
export function identify(
  secret: string,
  token: string,
  ip: string,
  now: number,
): Identity {
  const rotation = Math.floor(now / day);
  // Retain the previous network key for comparisons across UTC midnight.
  const key = (n: number) => digest(secret, "network/" + n + "/" + ip);
  return {
    browser: digest(secret, "browser/" + token),
    network: key(rotation),
    previous: key(rotation - 1),
  };
}

type Entry = Submission & {
  browser: string;
  network: string;
  at: number;
  spike: boolean;
};

// Development only. Synchronous read/check/write emulates the database transaction.
export function localReports(
  rows: Entry[],
  now: number,
  entry?: Submission,
  id?: Identity,
) {
  while (rows.length && rows[0].at <= now - day) rows.shift();
  const same = (e: Entry) =>
    e.provider === entry?.provider && e.municipality === entry.municipality;
  if (entry && id) {
    const recent = rows.filter((r) => r.at > now - 30 * minute);
    if (
      recent.some(
        (r) => r.provider === entry.provider && r.browser === id.browser,
      )
    )
      return { error: "duplicate" };
    const nearby = recent.filter((r) => r.at > now - 15 * minute);
    if (
      nearby.filter(
        (r) => r.network === id.network || r.network === id.previous,
      ).length >= 12 ||
      recent.filter((r) => r.browser === id.browser).length >= 3
    )
      return { error: "limit" };
    rows.push({
      ...entry,
      browser: id.browser,
      network: id.network,
      at: now,
      spike: nearby.filter(same).length >= 4,
    });
  }
  const groups = new Map<string, Summary["reports"][number]>();
  const hours = Array<number>(24).fill(0);
  for (const { provider, municipality, at, spike } of rows) {
    hours[23 - Math.floor((now - at) / (60 * minute))]++;
    const key = provider + "|" + municipality;
    const g = groups.get(key) ?? {
      provider,
      municipality,
      count: 0,
      possible: false,
    };
    g.count++;
    g.possible ||= spike && at > now - 30 * minute;
    groups.set(key, g);
  }
  return { available: true, reports: [...groups.values()], hours };
}
export type LocalEntries = Entry[];
