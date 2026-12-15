import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { providers, municipalities, issues } from "../../../lib/catalog";
import {
  clientIp,
  identify,
  localReports,
  unavailable,
  type LocalEntries,
  type Submission,
  type Summary,
} from "../../../lib/reports";

const local = globalThis as typeof globalThis & {
  nordlinkReports?: LocalEntries;
};
const cookie = "nordlink_reporter";
const noCache = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: noCache });

function valid(input: Partial<Submission> | null): input is Submission {
  return (
    !!input &&
    providers.some((provider) => provider.slug === input.provider) &&
    municipalities.some((city) => city === input.municipality) &&
    issues.some((issue) => issue === input.issue)
  );
}

async function handle(req: NextRequest, report?: Submission) {
  const {
    SUPABASE_URL: url,
    SUPABASE_KEY: key,
    REPORT_SECRET: secret,
  } = process.env;
  const dev =
    process.env.NODE_ENV === "development" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(req.nextUrl.hostname);
  const old = req.cookies.get(cookie)?.value || "";
  const token = /^[a-f0-9-]{36}$/.test(old) ? old : randomUUID();
  const unavailableResponse = () =>
    report
      ? error(
          "Reporting is temporarily unavailable. Please try again later.",
          503,
        )
      : NextResponse.json(unavailable, { headers: noCache });

  try {
    let result: Summary | { error: string };
    if (url && key && secret) {
      const ip = dev
        ? "127.0.0.1"
        : process.env.VERCEL === "1"
          ? clientIp(req.headers, process.env.NORDLINK_PROXY_SECRET || secret)
          : null;
      if (report && !ip) return unavailableResponse();
      const response = await fetch(
        url.replace(/\/$/, "") + "/rest/v1/rpc/nordlink_reports",
        {
          method: "POST",
          headers: { apikey: key, "Content-Type": "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
          body: JSON.stringify({
            p_secret: secret,
            p_report:
              report && ip
                ? { ...report, ...identify(secret, token, ip, Date.now()) }
                : null,
          }),
        },
      );
      if (!response.ok) return unavailableResponse();
      result = await response.json();
    } else if (dev && !url && !key && !secret) {
      const now = Date.now();
      result = localReports(
        (local.nordlinkReports ??= []),
        now,
        report,
        identify("development", token, "127.0.0.1", now),
      );
    } else return unavailableResponse();

    if ("error" in result) {
      if (result.error === "duplicate")
        return error(
          "You already reported this provider in the last 30 minutes.",
          409,
        );
      if (result.error === "limit")
        return error("Too many reports. Try again in 15 minutes.", 429);
      return unavailableResponse();
    }
    const response = NextResponse.json(result, { headers: noCache });
    if (token !== old)
      response.cookies.set(cookie, token, {
        maxAge: 86400,
        httpOnly: true,
        secure: !dev,
        sameSite: "lax",
        path: "/",
      });
    return response;
  } catch {
    return unavailableResponse();
  }
}

export function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return error("Cross-site report rejected.", 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return error("Expected JSON.", 415);
  if (Number(req.headers.get("content-length")) > 1024)
    return error("Report too large.", 413);
  const data = await req.json().catch(() => null);
  if (!valid(data))
    return error("Choose a provider, municipality and issue.", 400);
  const { provider, municipality, issue } = data;
  return handle(req, { provider, municipality, issue });
}
