"use client";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { SearchBox } from "./SearchBox";
import { Plus, Minus, X, MapPin } from "lucide-react";
import type { Network } from "../lib/network";
import type { Summary } from "../lib/reports";
import { providers, areaSlug } from "../lib/catalog";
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
const levels = [1, 1.5, 2.25, 3.5, 5, 8];
function MapView({
  rows,
  slug,
  atlas,
}: {
  rows: Rows;
  slug?: string;
  atlas?: Network["atlas"];
}) {
  const [offset, move] = useState([0, 0]);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    start: number[];
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const { show, summary, base } = useNord();
  const [selected, setCity] = useState(""),
    [zoom, setZoom] = useState(1);
  const svg = useRef<SVGSVGElement>(null);
  const [wheeling, wheelMode] = useState(false);
  function pick(name: string) {
    wheelMode(false);
    move([0, 0]);
    setCity(name);
    setZoom(name ? Math.max(1.5, zoom) : 1);
  }
  const selectedCity = cities.find((c) => c[0] === selected);
  const local = rows.filter((r) => r.municipality === selected);
  const x = selectedCity?.[1] ?? 345,
    y = selectedCity?.[2] ?? 246;
  function bounds(dx: number, dy: number, z: number) {
    const limit = (v: number, lo: number, hi: number) =>
      Math.max(lo, Math.min(v, hi));
    return [
      limit(dx, (x - 480) * z, (x - 215) * z),
      limit(dy, (y - 480) * z, (y - 45) * z),
    ];
  }
  function changeZoom(step: number) {
    wheelMode(false);
    const z =
      step > 0
        ? levels.find((v) => v > zoom)
        : levels.findLast((v) => v < zoom);
    if (!z || z === 1) return pick("");
    move(bounds((offset[0] * z) / zoom, (offset[1] * z) / zoom, z));
    setZoom(z);
  }
  useLayoutEffect(() => {
    const map = svg.current!;
    // Keep an unrounded camera for high-frequency trackpad events between paints.
    let scale = zoom,
      [dx, dy] = offset;
    function wheel(event: WheelEvent) {
      if (
        drag.current ||
        !event.deltaY ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const matrix = map.getScreenCTM();
      if (!matrix) return;
      const units =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? map.clientHeight
            : 1;
      const change = Math.max(-160, Math.min(160, event.deltaY * units));
      const next = Math.max(
        1,
        Math.min(
          8,
          scale * Math.exp(-change * (event.ctrlKey ? 0.012 : 0.003)),
        ),
      );
      // Resume normal page scrolling at the ends of the zoom range.
      if (next === scale && !event.ctrlKey) return;
      event.preventDefault();
      if (next === scale) return;
      wheelMode(true);
      if (next === 1) {
        scale = 1;
        dx = dy = 0;
        move([0, 0]);
        setCity("");
        setZoom(1);
        return;
      }
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      const px = point.x - 340,
        py = point.y - (selected ? 175 : 231);
      [dx, dy] = bounds(
        px + ((dx - px) * next) / scale,
        py + ((dy - py) * next) / scale,
        next,
      );
      scale = next;
      move([dx, dy]);
      setZoom(next);
    }
    map.addEventListener("wheel", wheel, { passive: false });
    return () => map.removeEventListener("wheel", wheel);
  }, [zoom, offset, selected]);
  return (
    <section className="map" aria-label="Swedish municipality reports">
      <svg
        ref={svg}
        className="geo"
        style={
          zoom > 1
            ? {
                touchAction: "none",
                cursor: dragging ? "grabbing" : "grab",
                userSelect: "none",
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (zoom === 1 || e.button !== 0 || !e.isPrimary) return;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            start: offset,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId || !e.buttons) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          const scale = e.currentTarget.getScreenCTM()?.a || 1;
          move(bounds(d.start[0] + dx / scale, d.start[1] + dy / scale, zoom));
        }}
        onPointerUp={() => {
          drag.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onPointerLeave={() => {
          if (!drag.current?.moved) drag.current = null;
        }}

        viewBox="-260 -18 1200 550"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Map of Sweden"
      >
        <g
          className="atlas-layer"
          style={{
            transition: dragging || wheeling ? "none" : undefined,
            transform:
              "translate(" +
              (340 + offset[0] - x * zoom) +
              "px," +
              ((selected ? 175 : 231) + offset[1] - y * zoom) +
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
          <g
            className="countries"
            visibility={zoom > 1.5 ? "hidden" : "visible"}
          >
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
          <text
            x="467"
            y="399"
            className="sea"
            visibility={zoom > 1.5 ? "hidden" : "visible"}
          >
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
                  Math.min(1.25, Math.sqrt(zoom)) / zoom +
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
      {zoom === 1 && (
        <div className="parallels" aria-hidden="true">
          {[66, 64, 62, 60, 58].map((lat) => {
            const mercator = (n: number) =>
              Math.log(Math.tan(Math.PI / 4 + (n * Math.PI) / 360));
            const y = 231 - 840 * (mercator(lat) - mercator(62.9));
            return (
              <span
                key={lat}
                style={{ top: ((y + 18) / 5.5).toFixed(3) + "%" }}
              >
                {lat}°N
              </span>
            );
          })}
        </div>
      )}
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
          disabled={zoom === levels.at(-1)}
          onClick={() => changeZoom(1)}
        >
          <Plus size={18} />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => changeZoom(-1)}
        >
          <Minus size={18} />
        </button>
        {zoom > 1 && (
          <button aria-label="Reset map" onClick={() => pick("")}>
            {Number(zoom.toFixed(2))}×
          </button>
        )}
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
          {atlas && (
            <div>
              {atlas.nearby[selected]} connected public{" "}
              {atlas.nearby[selected] === 1 ? "probe" : "probes"} within 25 km
            </div>
          )}
          {!slug &&
            local.map((r) => (
              <div key={r.provider}>
                {providers.find((p) => p.slug === r.provider)?.name} · {r.count}
              </div>
            ))}
          <a className="link" href={base + "/areas/" + areaSlug(selected)}>
            Compare providers
          </a>
          <button className="link" onClick={() => show("report", selected)}>
            Report issue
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
function Chart({ data, unit }: { data: Network["routing"]; unit: string }) {
  const [active, focus] = useState<number>();
  if (!data.length) return <p>Routing history unavailable.</p>;
  const values = data.map((d) => d.value),
    low = Math.max(0, Math.floor(Math.min(...values)) - 1),
    high = Math.ceil(Math.max(...values)) + 1;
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
        {values[day]}{" "}
        <span>
          {unit} on {fmt(day)}
        </span>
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
        </svg>
        <span
          className="reading-cursor"
          aria-hidden
          style={{
            left: points[day].x / 5 + "%",
            top: (points[day].y / 130) * 100 + "%",
          }}
        />
        <input
          aria-label="Inspect daily routing measurements"
          type="range"
          min="0"
          max={values.length - 1}
          value={day}
          aria-valuetext={fmt(day) + " " + values[day] + " " + unit}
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
    let busy = false;
    async function load() {
      if (document.hidden || busy) return;
      busy = true;
      update((old) =>
        old
          ? {
              ...old,
              radarStale:
                old.radarStale ||
                !old.radarAt ||
                Date.now() - Date.parse(old.radarAt) >= 300000,
              atlas:
                old.atlas && Date.now() - Date.parse(old.atlas.at) < 300000
                  ? old.atlas
                  : null,
              alerts:
                old.alerts && Date.now() - Date.parse(old.alerts.at) < 300000
                  ? old.alerts
                  : null,
            }
          : old,
      );
      try {
        const r = await fetch(
          (location.pathname.startsWith("/nordlink") ? "/nordlink" : "") +
            "/api/network",
          { signal: AbortSignal.timeout(19500) },
        );
        if (!r.ok) throw Error();
        const n = await r.json();
        if (alive) update(n);
      } catch {
        if (alive)
          update((old) =>
            old
              ? {
                  ...old,
                  atlas: null,
                  alerts: null,
                  radarStale: true,
                  ripeStale: true,
                }
              : null,
          );
      } finally {
        busy = false;
      }
    }
    load();
    // Poll the cached snapshot, including after background revalidation.
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.remove("waiting");
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "0px 0px -5% 0px", threshold: 0 },
    );
    document.querySelectorAll(".reveal").forEach((el) => {
      if (el.getBoundingClientRect().top >= window.innerHeight * 0.95) {
        el.classList.add("waiting");
        observer.observe(el);
      }
    });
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
  const active = net?.events.filter(
    (e) =>
      Date.parse(e.start) <= Date.now() &&
      (!e.end || Date.parse(e.end) > Date.now()),
  ).length;
  const flagged = rows.some((r) => r.possible);
  const latest = net?.routing.at(-1);
  const backup = net?.atlas
    ? net.atlas.connected + " Swedish probes connected"
    : null;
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
          ? net?.alerts?.signals
            ? "Recent network alerts in Sweden"
            : (backup ?? "National data unavailable")
          : net.radarStale
            ? net.alerts?.signals
              ? "Recent network alerts in Sweden"
              : (backup ?? "National data delayed")
            : active
              ? "Possible national disruption"
              : net.alerts?.signals
                ? "Recent network alerts in Sweden"
                : "No nationwide outage detected";
  return (
    <main className="wrap dashboard monitor">
      <section className="hero">
        <div className="intro">
          {p && (
            <a className="back" href={base + "/#providers"}>
              All providers
            </a>
          )}
          <h1>
            {p ? (
              p.name + " outage reports"
            ) : (
              <>
                Internet outages
                <br />
                in Sweden
              </>
            )}
          </h1>
          <div className="status" role="status">
            {status}
          </div>
          {!p && (
            <p className="timestamp">
              {net?.radarStale && net.alerts?.signals
                ? "IODA alerts · " +
                  date(net.alerts.at) +
                  " · Incident history unavailable"
                : backup && net?.radarStale && net.atlas
                  ? "RIPE Atlas · " +
                    date(net.atlas.at) +
                    " · Incident feed " +
                    (net.radarAt ? "delayed" : "unavailable")
                  : net?.radarAt
                    ? net.radarSource +
                      " last checked " +
                      date(net.radarAt) +
                      " Stockholm time"
                    : "National data may miss local problems."}
            </p>
          )}
          <p className="purpose">
            {p
              ? "See where customers have reported connection problems and check with " +
                p.name +
                " for confirmation."
              : "Check your area or test your connection."}
          </p>
          <div className="tools">
            {p ? (
              <a
                className="btn ink"
                href={p.url}
                target="_blank"
                rel="noreferrer"
              >
                {p.name} support
              </a>
            ) : (
              <SearchBox />
            )}
            <button className="btn blue" onClick={() => show("test")}>
              Quick check
            </button>
          </div>
          <dl className="summary-stats">
            <div>
              <dt>
                <a href="#providers">Reports</a> <span>24 hours</span>
              </dt>
              <dd>{summary?.available ? sum(rows) : "—"}</dd>
            </div>

            <div>
              <dt>
                <a href="#incidents">National incidents</a>{" "}
                <span>Past week</span>
              </dt>
              <dd>
                {net?.radarAt && !net.radarStale ? net.events.length : "—"}
              </dd>
            </div>
            <div>
              <dt>
                {net?.ripeStale ? (
                  "Last network count"
                ) : latest ? (
                  <>
                    <a href="#statistics">Networks</a>{" "}
                    <span>
                      {new Date(latest.date).toLocaleDateString("en-GB", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </span>
                  </>
                ) : (
                  "Visible networks"
                )}
              </dt>
              <dd>{latest?.value ?? "—"}</dd>
            </div>
          </dl>
        </div>
        <MapView rows={rows} slug={slug} atlas={net?.atlas} />
      </section>

      <div className="columns overview ledger">
        <div>
          <section id="providers" className="reveal">
            <h2>{p ? "Reports by municipality" : "Reports by provider"}</h2>
            <p>
              {p
                ? "Customer reports from the last 24 hours."
                : "Select a provider for local reports from the last 24 hours."}
            </p>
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
                <p>No reports for {p.name} in this period.</p>
              )
            ) : (
              <table className="provider-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Areas reporting</th>
                    <th>Reports</th>
                  </tr>
                </thead>
                <tbody>
                  {providers.map((provider) => {
                    const local = rows.filter(
                      (r) => r.provider === provider.slug,
                    );
                    return (
                      <tr key={provider.slug}>
                        <th scope="row">
                          <a href={base + "/providers/" + provider.slug}>
                            {provider.name}
                          </a>
                          {local.some((r) => r.possible) && (
                            <strong>Possible outage</strong>
                          )}
                        </th>
                        <td>
                          {summary?.available
                            ? new Set(local.map((r) => r.municipality)).size
                            : "—"}
                        </td>
                        <td>{summary?.available ? sum(local) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {!p && !summary?.available && (
              <p>
                {summary ? "Community counts unavailable." : "Loading counts…"}
              </p>
            )}
            {p && (
              <button className="link" onClick={() => show("report")}>
                Report a problem with {p.name}
              </button>
            )}
          </section>
          <section className="block community reveal">
            <h2>Community activity</h2>
            {summary?.available ? (
              <Community data={summary} base={base} />
            ) : (
              <p>
                {summary
                  ? "Community counts unavailable."
                  : "Checking reports…"}
              </p>
            )}
            <button className="link" onClick={() => show("report")}>
              Report a connection problem
            </button>
          </section>

          <section id="incidents" className="national reveal">
            <h2>National incidents</h2>

            {net?.radarAt ? (
              <Week network={net} />
            ) : (
              <p>
                {net === undefined
                  ? "Checking national data…"
                  : "Incident feed unavailable."}
              </p>
            )}
            {net?.atlas && (
              <p>
                RIPE Atlas saw{" "}
                <strong>{net.atlas.connected} connected public probes</strong>{" "}
                in Sweden on {date(net.atlas.at)}. Individual connections may
                still be down.
              </p>
            )}
            {net?.alerts && (
              <p>
                IODA recorded {net.alerts.signals} national{" "}
                {net.alerts.signals === 1 ? "alert" : "alerts"} in the hour
                ending {date(net.alerts.at)}. Multiple alerts can relate to one
                incident.
              </p>
            )}
            {net?.radarAt &&
              net.events.length > 0 &&
              (expanded ? net.events : net.events.slice(0, 3)).map((ev, i) => (
                <div className="event" key={ev.start + i}>
                  <strong>{ev.title}</strong>
                  <p>
                    {date(ev.start)} – {ev.end ? date(ev.end) : "End unknown"}
                  </p>
                  {ev.url && (
                    <a href={ev.url} className="link">
                      View source
                    </a>
                  )}
                </div>
              ))}
            {net && net.events.length > 3 && (
              <button className="link" onClick={() => expand(!expanded)}>
                {expanded ? "Show fewer" : "Show all incidents"}
              </button>
            )}
            <button className="link" onClick={() => show("about")}>
              How Nordlink detects outages
            </button>
          </section>
        </div>
        <section className="block reveal" id="statistics">
          <h2>Network visibility</h2>

          {net === undefined ? (
            <p>Loading routing measurements…</p>
          ) : net?.routing.length ? (
            <Routing network={net} />
          ) : (
            <p>Routing history is unavailable. Try again later.</p>
          )}
        </section>
      </div>
      <section className="block reveal guide">
        <h2>Is the problem at home or on the network?</h2>
        <div>
          <h3>Only one device is slow</h3>
          <p>
            Run a quick check on that device, then compare it with another on
            the same Wi-Fi.
          </p>
          <button className="link" onClick={() => show("test")}>
            Test your connection
          </button>
        </div>
        <div>
          <h3>Several devices are offline</h3>
          <p>
            Look up your provider and check its own status page. A local fault
            may not show up in national measurements.
          </p>
          <a className="link" href={base + "/#providers"}>
            Find your provider
          </a>
        </div>
      </section>
      <FiberInvitation base={base} />
    </main>
  );
}

const series = {
  value: "Networks",
  ipv4: "IPv4 prefixes",
  ipv6: "IPv6 prefixes",
};
function Routing({ network }: { network: Network }) {
  const [kind, pick] = useState<keyof typeof series>("value");
  const [period, range] = useState(30);
  const end = Date.parse(network.routing.at(-1)!.date);
  const windowed = network.routing.filter(
    (r) => end - Date.parse(r.date) < period * 86400000,
  );
  const data = windowed.flatMap((row) => {
    const n = row[kind];
    return n === undefined ? [] : [{ date: row.date, value: n }];
  });
  const values = data.map((d) => d.value);
  const change = Number((values.at(-1)! - values[0]).toFixed(2));
  const csv = [
    "Date,Networks,IPv4 prefixes,IPv6 prefixes",
    ...windowed.map((r) =>
      [r.date.slice(0, 10), r.value, r.ipv4, r.ipv6].join(","),
    ),
  ].join("\n");
  return (
    <>
      <div className="chart-options">
        <div role="group" aria-label="Routing metric">
          {(Object.keys(series) as Array<keyof typeof series>).map((key) => (
            <button
              key={key}
              aria-pressed={kind === key}
              onClick={() => pick(key)}
            >
              {series[key]}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Date range">
          {[7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={period === n}
              onClick={() => range(n)}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="series">
        <div>
          <Chart
            key={kind + period}
            data={data}
            unit={kind === "value" ? "visible networks" : series[kind]}
          />
        </div>
        <div>
          <dl className="readings">
            {Object.entries({
              "Days with data": values.length + " of " + period,
              Low: values.length ? Math.min(...values) : "—",
              High: values.length ? Math.max(...values) : "—",
              "Net change":
                values.length > 1 ? (change > 0 ? "+" : "") + change : "—",
            }).map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <a
            className="link"
            download={"nordlink-sweden-" + period + "-days.csv"}
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          >
            Download daily data (CSV)
          </a>
        </div>
      </div>
      <Measurements key={period} data={windowed} />
      <p className="source">
        {network.ripeStale ? "Delayed data. " : ""}RIPEstat measures
        independently routed networks and the blocks of IP addresses they
        announce. Daily readings can include fractions. Updated{" "}
        {network.ripeAt
          ? date(network.ripeAt) + " Stockholm time"
          : "at an unknown time"}
        .
      </p>
    </>
  );
}

function Community({ data, base }: { data: Summary; base: string }) {
  const [hour, setHour] = useState<number>();
  const total = sum(data.reports),
    peak = Math.max(...data.hours, 0);
  const index = hour ?? data.hours.length - 1;
  const stamp = (i: number) =>
    i === 23 ? "the last hour" : 24 - i + " to " + (23 - i) + " hours ago";
  return (
    <>
      <p>
        {total
          ? countLabel(total) +
            " across all providers in the last 24 hours. The busiest hour had " +
            countLabel(peak) +
            "."
          : "No connection problems were reported here in the past 24 hours. Local interruptions can still occur."}
      </p>
      {total > 0 && (
        <>
          <div className="hours">
            {data.hours.map((n, i) => (
              <button
                key={i}
                style={
                  {
                    "--level": (100 * n) / Math.max(1, peak) + "%",
                  } as React.CSSProperties
                }
                aria-label={countLabel(n) + ", " + stamp(i)}
                aria-pressed={index === i}
                onMouseEnter={() => setHour(i)}
                onClick={() => setHour(i)}
                onFocus={() => setHour(i)}
              >
                <span />
              </button>
            ))}
          </div>
          <p>
            {countLabel(data.hours[index])} · {stamp(index)}
          </p>
          <details>
            <summary>Reports by municipality</summary>
            {data.reports.map((r) => (
              <a
                className="row"
                key={r.provider + r.municipality}
                href={base + "/providers/" + r.provider}
              >
                {r.municipality} ·{" "}
                {providers.find((p) => p.slug === r.provider)?.name}
                <span>
                  {r.possible ? "Possible outage · " : ""}
                  {r.count}
                </span>
              </a>
            ))}
          </details>
        </>
      )}
    </>
  );
}

function Measurements({ data }: { data: Network["routing"] }) {
  const [all, toggle] = useState(false);
  const ordered = data.slice().reverse();
  return (
    <div className="samples">
      <h3>Daily measurements</h3>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Networks</th>
            <th>
              IPv4 <span>prefixes</span>
            </th>
            <th>
              IPv6 <span>prefixes</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {ordered.slice(0, all ? ordered.length : 5).map((row) => (
            <tr key={row.date}>
              <th scope="row">
                {new Date(row.date).toLocaleDateString("en-GB", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </th>
              <td>{row.value}</td>
              <td>{row.ipv4 ?? "—"}</td>
              <td>{row.ipv6 ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {ordered.length > 5 && (
        <button
          className="link"
          aria-expanded={all}
          onClick={(e) => {
            if (all)
              e.currentTarget
                .closest(".samples")
                ?.scrollIntoView({ behavior: "instant" });
            toggle(!all);
          }}
        >
          {all ? "Show fewer days" : "Show all " + ordered.length + " days"}
        </button>
      )}
    </div>
  );
}
