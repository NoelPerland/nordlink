"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Search,
  Gauge,
  ChevronRight,
  Plus,
  Minus,
  X,
  MapPin,
  Orbit,
} from "lucide-react";
import type { Network } from "../lib/network";
import type { Summary } from "../lib/reports";
import { providers } from "../lib/catalog";
import { Week } from "./Signals";
import { AtlasLens } from "./Motion";
import FiberInvitation from "./Flight";
import { historyPositions, nearestReading } from "../lib/history";
import { useNord } from "./Shell";
type Rows = Summary["reports"];
const cities: [string, number, number][] = [
  ["Stockholm", 365, 354],
  ["Uppsala", 359, 332],
  ["Göteborg", 276, 400],
  ["Malmö", 291, 456],
  ["Luleå", 425, 156],
  ["Umeå", 397, 216],
  ["Kiruna", 397, 71],
  ["Sundsvall", 354, 262],
  ["Östersund", 315, 237],
  ["Karlstad", 298, 352],
  ["Linköping", 329, 381],
  ["Visby", 369, 402],
];
const sum = (rows: Rows) => rows.reduce((n, r) => n + r.count, 0);
const countLabel = (n: number, kind = "") =>
  n + " " + kind + (n === 1 ? "report" : "reports");
const date = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
function MapView({ rows, slug }: { rows: Rows; slug?: string }) {
  const { show, summary } = useNord();
  const [selected, setCity] = useState(""),
    [zoom, setZoom] = useState(1);
  function pick(name: string) {
    setCity(name);
    setZoom(name ? Math.max(1.5, zoom) : 1);
  }
  const selectedCity = cities.find((c) => c[0] === selected);
  const local = rows.filter((r) => r.municipality === selected);
  const x = selectedCity?.[1] ?? 345,
    y = selectedCity?.[2] ?? 246;
  return (
    <section className="map" aria-label="Swedish municipality reports">
      <svg
        className="geo"
        viewBox="0 0 680 500"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Map of Sweden"
      >
        <g
          className="atlas-layer"
          style={{
            transform:
              "translate(" +
              (340 - x * zoom) +
              "px," +
              ((selected ? 175 : 231) - y * zoom) +
              "px) scale(" +
              zoom +
              ")",
          }}
        >
          <image
            href="/nordlink-static/sweden.svg"
            x="-200"
            y="-150"
            width="1100"
            height="835"
          />
          <AtlasLens />
          <g className="countries">
            <text x="146" y="221">
              NORWAY
            </text>
            <text x="508" y="194">
              FINLAND
            </text>
            <text x="106" y="463">
              DENMARK
            </text>
          </g>
          <text x="467" y="399" className="sea">
            Baltic Sea
          </text>
          {cities.map(([name, cx, cy]) => {
            const hits = rows.filter((r) => r.municipality === name),
              left = cx < 350;
            return (
              <g
                key={name}
                transform={
                  "translate(" +
                  cx +
                  " " +
                  cy +
                  ") scale(" +
                  1 / Math.sqrt(zoom) +
                  ")"
                }
                className={selected === name ? "pin chosen" : "pin"}
                onClick={() => pick(name)}
              >
                <circle r="15" fill="transparent" />
                {(name === selected || (!selected && name === "Stockholm")) && (
                  <circle
                    className="locator"
                    r="13"
                    fill="none"
                    stroke="#25579e"
                    strokeWidth="1.5"
                  />
                )}
                <circle
                  r={name === "Stockholm" || hits.length ? 8 : 5.2}
                  stroke="white"
                  strokeWidth="2"
                  fill={
                    hits.some((r) => r.possible)
                      ? "#bb4911"
                      : hits.length
                        ? "#d98714"
                        : "#2457d6"
                  }
                />
                <text
                  x={left ? -12 : 12}
                  y="5"
                  textAnchor={left ? "end" : "start"}
                >
                  {name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <svg className="compass" viewBox="0 0 52 68" aria-hidden="true">
        <text
          x="26"
          y="12"
          textAnchor="middle"
          fill="currentColor"
          fontSize="13"
        >
          N
        </text>
        <circle
          cx="26"
          cy="41"
          r="18"
          stroke="currentColor"
          fill="none"
          opacity=".6"
        />
        <path
          d="M26 16L32 41L26 66L20 41Z"
          fill="#fffdf3"
          stroke="currentColor"
        />
        <path d="M26 16L26 41H20ZM26 66V41H32Z" fill="currentColor" />
        <path d="M3 41H49" stroke="currentColor" />
      </svg>
      <div className="zoom">
        <button
          aria-label="Zoom in"
          disabled={zoom >= 1.8}
          onClick={() => setZoom(1.8)}
        >
          <Plus size={18} />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => {
            pick("");
          }}
        >
          <Minus size={18} />
        </button>
      </div>
      <label className="choose">
        <MapPin size={16} />
        <select
          aria-label="Select map city"
          value={selected}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">Select city</option>
          {cities.map(([c]) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {selected ? (
        <div className="mapnote" aria-live="polite">
          <button aria-label="Close city" onClick={() => pick("")}>
            <X size={16} />
          </button>
          <b>{selected}</b>
          <div>
            {summary?.available
              ? countLabel(sum(local)) + " in 24h"
              : summary
                ? "Counts unavailable"
                : "Checking reports…"}
            {local.some((r) => r.possible) ? " · Possible outage" : ""}
          </div>
          {!slug &&
            local.map((r) => (
              <div key={r.provider}>
                {providers.find((p) => p.slug === r.provider)?.name} · {r.count}
              </div>
            ))}
          <button className="link" onClick={() => show("report", selected)}>
            Report issue <ArrowRight size={14} />
          </button>
        </div>
      ) : (
        <div className="legend">
          <i />
          City <i />
          Reports <i />
          Possible outage
        </div>
      )}
    </section>
  );
}
function SearchBox() {
  const { base } = useNord();
  const [term, type] = useState(""),
    [open, set] = useState(false);
  const matches = providers.filter((p) =>
    p.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <form
      className="search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        const input = e.currentTarget.querySelector("input");
        if (e.key === "Escape") {
          input?.focus();
          set(false);
          return;
        }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        if (!open) {
          set(true);
          return;
        }
        const links = Array.from(e.currentTarget.querySelectorAll("a"));
        const index = links.findIndex((link) => link === e.target);
        if (e.key === "ArrowDown") (links[index + 1] ?? input)?.focus();
        else if (index === 0) input?.focus();
        else links.at(index < 0 ? -1 : index - 1)?.focus();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (matches.length === 1)
          location.href = base + "/providers/" + matches[0].slug;
        else set(true);
      }}
    >
      <Search size={22} />
      <input
        aria-label="Find a provider"
        autoComplete="off"
        placeholder="Search internet providers"
        value={term}
        onFocus={() => set(true)}
        onChange={(e) => {
          type(e.target.value);
          set(true);
        }}
      />
      <button aria-label="Search">
        <ArrowRight size={21} />
      </button>
      {open && (
        <div className="matches">
          {matches.length ? (
            matches.map((p) => (
              <a key={p.slug} href={base + "/providers/" + p.slug}>
                {p.name}
                <ChevronRight size={16} />
              </a>
            ))
          ) : (
            <p role="status">No match. Try Telia or Tele2.</p>
          )}
        </div>
      )}
    </form>
  );
}
function Chart({ data }: { data: Network["routing"] }) {
  const [active, focus] = useState<number>();
  if (!data.length) return <p>Routing history unavailable.</p>;
  const values = data.map((d) => d.value),
    low = Math.min(...values) - 1,
    high = Math.max(...values) + 1;
  const positions = historyPositions(data);
  const points = data.map((d, i) => ({
    x: positions[i],
    y: 119 - (110 * (d.value - low)) / (high - low),
  }));
  const day = Math.min(active ?? data.length - 1, data.length - 1);
  const fmt = (i: number) =>
    new Date(data[i].date).toLocaleDateString("en-GB", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return (
    <>
      <div className="metric">
        {values[day]} <span>networks visible · {fmt(day)}</span>
      </div>
      <div
        className="graph"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget
            .querySelector("input")
            ?.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          const box = e.currentTarget.getBoundingClientRect();
          focus(nearestReading(positions, (e.clientX - box.left) / box.width));
        }}
        onPointerLeave={(e) => {
          if (
            e.pointerType === "mouse" &&
            !e.currentTarget.matches(":focus-within")
          )
            focus(undefined);
        }}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          focus(nearestReading(positions, (e.clientX - box.left) / box.width));
        }}
      >
        <div aria-hidden className="ticks">
          <span>{high}</span>
          <span>{Number(((high + low) / 2).toFixed(1))}</span>
          <span>{low}</span>
        </div>
        <svg
          viewBox="0 0 500 130"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[9, 64, 119].map((y) => (
            <path
              key={y}
              d={"M0 " + y + "h500"}
              stroke="#deded9"
              strokeDasharray="3 4"
            />
          ))}
          <path
            d={points
              .map(
                (p, i) =>
                  (!i ||
                  Date.parse(data[i].date) - Date.parse(data[i - 1].date) >
                    1.5 * 86400000
                    ? "M"
                    : "L") +
                  p.x +
                  " " +
                  p.y,
              )
              .join(" ")}
            stroke="#2457D6"
            strokeWidth={2.5}
            fill="none"
            strokeLinejoin="round"
          />
          {points.map((point, i) => {
            const isolated = (j: number) =>
              !data[j] ||
              Math.abs(Date.parse(data[i].date) - Date.parse(data[j].date)) >
                1.5 * 86400000;
            return isolated(i - 1) && isolated(i + 1) ? (
              <circle
                key={data[i].date}
                cx={point.x}
                cy={point.y}
                r="3"
                fill="#2457D6"
              />
            ) : null;
          })}
          <line
            x1={points[day].x}
            x2={points[day].x}
            y1="8"
            y2="119"
            stroke="#69859a"
            strokeDasharray="3 3"
          />
          <circle
            {...{ cx: points[day].x, cy: points[day].y }}
            r="5"
            fill="#2457d6"
          />
        </svg>
        <input
          aria-label="Inspect routing history by day"
          type="range"
          min="0"
          max={values.length - 1}
          value={day}
          aria-valuetext={fmt(day) + " " + values[day] + " networks"}
          onChange={(e) => focus(+e.target.value)}
        />
      </div>
      <div className="spread small">
        <span>{fmt(0)}</span>
        <span>{fmt(values.length - 1)}</span>
      </div>
    </>
  );
}
export default function Dashboard({ slug }: { slug?: string }) {
  const { base, show, summary } = useNord(),
    p = providers.find((p) => p.slug === slug);
  const [net, update] = useState<Network | null>(),
    [expanded, expand] = useState(false);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (document.hidden) return;
      try {
        const r = await fetch(
          (location.pathname.startsWith("/nordlink") ? "/nordlink" : "") +
            "/api/network",
          { signal: AbortSignal.timeout(14500) },
        );
        if (!r.ok) throw Error();
        const n = await r.json();
        if (alive) update(n);
      } catch {
        if (alive)
          update((old) =>
            old ? { ...old, radarStale: true, ripeStale: true } : null,
          );
      }
    }
    load();
    // Poll the cached snapshot, including after background revalidation.
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          observer.unobserve(e.target);
        }
      }),
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    return () => {
      alive = false;
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  const rows = (summary?.reports ?? []).filter(
    (r) => !slug || r.provider === slug,
  );
  const active = net?.events.some(
      (e) => !e.end || Date.parse(e.end) > Date.now(),
    ),
    flagged = rows.some((r) => r.possible);
  const status = flagged
    ? "Possible local outage"
    : p
      ? !summary?.available
        ? summary
          ? "Community counts unavailable"
          : "Checking community reports"
        : countLabel(sum(rows), "community ") + " in 24h"
      : net === undefined
        ? "Checking national signals…"
        : !net?.radarAt
          ? "National data unavailable"
          : net.radarStale
            ? "National data delayed"
            : active
              ? "Possible national disruption"
              : "No national disruption detected";
  return (
    <main className="wrap dashboard">
      <section className="hero">
        <div className="intro">
          {p ? (
            <a className="back" href={base + "/#providers"}>
              <ArrowLeft size={16} />
              All providers
            </a>
          ) : null}
          <h1>
            {p ? (
              <>
                {p.name}
                <br />
                <em>outage reports</em>
              </>
            ) : (
              <>
                Internet status
                <br />
                <em>in Sweden.</em>
              </>
            )}
          </h1>
          <div className="status" role="status">
            <i
              className={
                flagged || (!p && active)
                  ? "amber"
                  : p
                    ? "neutral"
                    : net?.radarAt && !net.radarStale
                      ? "good"
                      : "neutral"
              }
            />
            {status}
          </div>
          <p className="timestamp">
            {p
              ? "Community data only. Check with " +
                p.name +
                " for confirmation."
              : net?.radarAt
                ? "Checked " + date(net.radarAt) + " · " + net.radarSource
                : "National readings may miss local issues."}
          </p>
          {p ? (
            <a
              className="btn ink"
              href={p.url}
              target="_blank"
              rel="noreferrer"
            >
              Visit {p.name} support <ArrowUpRight size={18} />
            </a>
          ) : (
            <SearchBox />
          )}
          <div className="actions">
            <button className="btn blue" onClick={() => show("test")}>
              <Gauge size={19} />
              Quick check
            </button>
            {!p ? (
              <a className="secondary" href="#flight">
                Signal flight <Orbit size={17} />
              </a>
            ) : (
              <button className="secondary" onClick={() => show("report")}>
                Report an issue <ArrowUpRight size={17} />
              </button>
            )}
          </div>
        </div>
        <MapView rows={rows} slug={slug} />
      </section>
      <div className="columns reveal">
        <section id="providers">
          <div className="spread">
            <h2>{p ? "Local reports" : "Providers"}</h2>
            <span className="small">Reports · 24h</span>
          </div>
          {p ? (
            !summary?.available ? (
              <p>
                {summary
                  ? "Local counts unavailable."
                  : "Checking local reports…"}
              </p>
            ) : rows.length ? (
              rows.map((r) => (
                <div className="row" key={r.municipality}>
                  {r.municipality}
                  <span>
                    {r.possible ? "Possible outage · " : ""}
                    {r.count}
                  </span>
                </div>
              ))
            ) : (
              <p>No community reports for {p.name} in the last 24 hours.</p>
            )
          ) : (
            providers.map((provider) => {
              const local = rows.filter((r) => r.provider === provider.slug);
              return (
                <a
                  className="row"
                  href={base + "/providers/" + provider.slug}
                  key={provider.slug}
                >
                  <b className="avatar" style={{ background: provider.color }}>
                    {provider.name === "Tele2"
                      ? "T2"
                      : provider.name === "Bredband2"
                        ? "B2"
                        : provider.name[0]}
                  </b>
                  {provider.name}
                  <span>
                    {local.some((r) => r.possible) ? "Possible outage · " : ""}
                    {summary?.available ? sum(local) : "—"}
                  </span>
                  <ChevronRight size={17} />
                </a>
              );
            })
          )}
          {!p && !summary?.available && (
            <p className="small">
              {summary ? "Community counts unavailable." : "Loading counts…"}
            </p>
          )}
          {p && (
            <a href={base + "/#providers"} className="link">
              Explore other providers <ArrowRight size={16} />
            </a>
          )}
        </section>
        <section>
          <div className="spread">
            <h2>Network history</h2>
            <span className="small">Sweden · 30 days</span>
          </div>
          {net === undefined ? (
            <p>Loading routing history…</p>
          ) : (
            <Chart data={net?.routing ?? []} />
          )}
          <details>
            <summary>What does this measure?</summary>
            <p>
              RIPEstat counts Swedish autonomous systems visible in global
              routing data. A change does not necessarily mean a home internet
              outage. Hover or use arrow keys to explore.
            </p>
          </details>
          {net?.ripeAt && (
            <p className="small">
              {net.ripeStale ? "Delayed · " : ""}RIPEstat · {date(net.ripeAt)}{" "}
              Stockholm time
            </p>
          )}
        </section>
      </div>
      <div className="columns reveal">
        <section>
          <div className="spread">
            <h2>Community activity</h2>
            <span className="small">Sweden · 24h</span>
          </div>
          {summary?.available && !summary.reports.length ? (
            <div className="quiet">
              <p>
                No one has reported a connection problem in the last 24 hours.
                If yours is slow or down, let others nearby know.
              </p>
              <button className="link" onClick={() => show("report")}>
                Report a problem <ArrowRight size={16} />
              </button>
            </div>
          ) : summary?.available ? (
            <>
              <div className="metric">
                {sum(summary.reports)}{" "}
                <span>
                  {sum(summary.reports) === 1 ? "report" : "reports"} across all
                  providers
                </span>
              </div>
              <div className="hours">
                {summary.hours.map((n, i) => (
                  <div
                    key={i}
                    style={{
                      height:
                        n === 0
                          ? 0
                          : Math.max(
                              3,
                              (110 * n) / Math.max(1, ...summary.hours),
                            ),
                    }}
                    title={
                      countLabel(n) +
                      " · " +
                      (24 - i) +
                      "–" +
                      (23 - i) +
                      " hours ago"
                    }
                  />
                ))}
              </div>
              <div className="spread small">
                <span>24 hours ago</span>
                <span>Now</span>
              </div>
              {summary.reports.length > 0 && (
                <details>
                  <summary>Reports by municipality</summary>
                  {summary.reports.map((r) => (
                    <a
                      className="row"
                      key={r.provider + r.municipality}
                      href={base + "/providers/" + r.provider}
                    >
                      {r.municipality} · {r.provider}
                      <span>
                        {r.possible ? "Possible outage · " : ""}
                        {r.count}
                      </span>
                    </a>
                  ))}
                </details>
              )}
            </>
          ) : (
            <p>
              {summary ? "Community counts unavailable." : "Checking reports…"}
            </p>
          )}
        </section>
        <section>
          <div className="spread">
            <h2>National incidents</h2>
            <span className="small">7 days</span>
          </div>
          {net?.radarAt && <Week network={net} />}
          {!net?.radarAt ? (
            <p>
              {net === undefined ? "Checking…" : "Incident feed unavailable."}
            </p>
          ) : net.events.length ? (
            (expanded ? net.events : net.events.slice(0, 3)).map((ev, i) => (
              <div className="event" key={i}>
                <strong>{ev.title}</strong>
                <p>
                  {date(ev.start)} – {ev.end ? date(ev.end) : "End unknown"}
                </p>
                {ev.url && (
                  <a href={ev.url} className="link">
                    Source ↗
                  </a>
                )}
              </div>
            ))
          ) : null}
          {net && net.events.length > 3 && (
            <button className="link" onClick={() => expand(!expanded)}>
              {expanded ? "Show fewer" : "Show all incidents"}
            </button>
          )}
          <button className="link" onClick={() => show("about")}>
            Data & coverage <ArrowRight size={16} />
          </button>
        </section>
      </div>
      <FiberInvitation base={base} />
    </main>
  );
}
