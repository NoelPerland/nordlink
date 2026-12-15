"use client";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { SearchBox } from "./SearchBox";
import { Plus, Minus, X, MapPin } from "lucide-react";
import type { Network } from "../lib/network";
import type { Summary } from "../lib/reports";
import { providers, areaSlug, municipalities, findArea } from "../lib/catalog";
import { Week } from "./Signals";
import { AtlasLens, useStill } from "./Motion";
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
  area,
  onArea,
}: {
  rows: Rows;
  slug?: string;
  atlas?: Network["atlas"];
  area?: string;
  onArea?: (name: string) => void;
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
  const still = useStill();
  const camera = useRef({ zoom, offset });
  const stopZoom = useRef(() => {});
  useLayoutEffect(() => {
    camera.current = { zoom, offset };
  }, [zoom, offset]);
  function pick(name: string) {
    stopZoom.current();
    wheelMode(false);
    move([0, 0]);
    setCity(name);
    if (name !== area && (name || selected)) onArea?.(name);
    setZoom(name ? Math.max(1.5, zoom) : 1);
  }
  useEffect(() => {
    if (area === undefined) return;
    const city = cities.some(([name]) => name === area) ? area : "";
    if (city !== selected) {
      stopZoom.current();
      wheelMode(false);
      move([0, 0]);
      setCity(city);
      setZoom(city ? 1.5 : 1);
    }
  }, [area, selected]);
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
    stopZoom.current();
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
    // Retarget from the current frame, preserving high-resolution wheel deltas.
    let frame = 0,
      target = 1,
      px = 0,
      py = 0;
    let from = camera.current,
      start = 0;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    stopZoom.current = stop;
    function paint() {
      const now = performance.now();
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / 210));
      const ratio = Math.pow(target / from.zoom, 1 - (1 - t) ** 3);
      const z = t === 1 ? target : from.zoom * ratio;
      let [dx, dy] = bounds(
        px + (from.offset[0] - px) * ratio,
        py + (from.offset[1] - py) * ratio,
        z,
      );
      if (target === 1) {
        // Glide back to the full extent, including the selected city's origin.
        const k = (z - 1) / (from.zoom - 1 || 1);
        dx = from.offset[0] * k + (1 - k) * (x - 345);
        dy = from.offset[1] * k + (1 - k) * (y - 246 + (selected ? 56 : 0));
        if (t === 1) {
          dx = dy = 0;
          setCity("");
          if (selected) onArea?.("");
        }
      }
      move([dx, dy]);
      setZoom(z);
      frame = t < 1 ? requestAnimationFrame(paint) : 0;
    }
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
      const scale = frame ? target : camera.current.zoom;
      const next = Math.max(
        1,
        Math.min(
          8,
          scale * Math.exp(-change * (event.ctrlKey ? 0.012 : 0.003)),
        ),
      );
      // Resume normal page scrolling at the ends of the zoom range.
      if (next === scale && !event.ctrlKey && !frame) return;
      event.preventDefault();
      if (next === scale) return;
      wheelMode(true);
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      px = point.x - 340;
      py = point.y - (selected ? 175 : 231);
      from = camera.current;
      target = next;
      // Keep the scheduled frame alive when trackpad events arrive faster than paint.
      start = performance.now() - (frame ? 8 : 0);
      if (still) paint();
      else if (!frame) frame = requestAnimationFrame(paint);
    }
    map.addEventListener("wheel", wheel, { passive: false });
    return () => {
      stop();
      map.removeEventListener("wheel", wheel);
    };
  }, [selected, still, x, y]);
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
          stopZoom.current();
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
  const [area, setArea] = useState("");
  useEffect(() => {
    if (p)
      setArea(
        findArea(new URLSearchParams(location.search).get("area") || "") || "",
      );
  }, [p]);
  function selectArea(name: string) {
    const url = new URL(location.href);
    if (name) url.searchParams.set("area", areaSlug(name));
    else url.searchParams.delete("area");
    history.replaceState(history.state, "", url);
    setArea(name);
  }
  const rows = (summary?.reports ?? []).filter(
    (r) => !slug || r.provider === slug,
  );
  const active = net?.events.filter(
    (e) =>
      Date.parse(e.start) <= Date.now() &&
      (!e.end || Date.parse(e.end) > Date.now()),
  ).length;
  const localRows = area ? rows.filter((r) => r.municipality === area) : rows;
  const flagged = localRows.some((r) => r.possible);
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
        : countLabel(sum(localRows), "community ") + " in 24h"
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
              <>
                {p.name}
                <br />
                outage reports
              </>
            ) : (
              <>
                Internet outages
                <br />
                in Sweden
              </>
            )}
          </h1>
          {p && (
            <select
              className="provider-place"
              value={area}
              onChange={(e) => selectArea(e.target.value)}
              aria-label="Filter reports by municipality"
            >
              <option value="">All of Sweden</option>
              {municipalities.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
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
          <div className="tools hero-actions">
            {p && (
              <button className="btn blue" onClick={() => show("report", area)}>
                Report issue
              </button>
            )}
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
            <button
              className={p ? "link" : "btn blue"}
              onClick={() => show("test")}
            >
              Quick check
            </button>
          </div>
          {!p && (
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
          )}
        </div>
        <MapView
          rows={rows}
          slug={slug}
          atlas={net?.atlas}
          area={p ? area : undefined}
          onArea={p ? selectArea : undefined}
        />
      </section>

      {p ? (
        <section className="block provider-review reveal">
          <div>
            <h2>{area || "Sweden"}</h2>
            <p>Reports by provider · 24 hours</p>
            <table className="provider-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Reports</th>
                  <th>Support</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((other) => {
                  const entries =
                    summary?.reports.filter(
                      (r) =>
                        r.provider === other.slug &&
                        (!area || r.municipality === area),
                    ) ?? [];
                  return (
                    <tr
                      key={other.slug}
                      aria-current={p.slug === other.slug ? "page" : undefined}
                    >
                      <th scope="row">
                        {other.slug === p.slug ? (
                          other.name
                        ) : (
                          <a
                            href={
                              base +
                              "/providers/" +
                              other.slug +
                              (area ? "?area=" + areaSlug(area) : "")
                            }
                          >
                            {other.name}
                          </a>
                        )}
                        {entries.some((r) => r.possible) && (
                          <strong>Possible outage</strong>
                        )}
                      </th>
                      <td>{summary?.available ? sum(entries) : "—"}</td>
                      <td>
                        <a
                          href={other.url}
                          aria-label={other.name + " support"}
                        >
                          Check service
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {area && (
              <a className="link" href={base + "/areas/" + areaSlug(area)}>
                Local status for {area}
              </a>
            )}
          </div>
          <div>
            <h2>{p.name} reports by area</h2>
            <p>Sweden · 24 hours</p>
            {!summary?.available ? (
              <p>{summary ? "Reports unavailable" : "Checking reports…"}</p>
            ) : rows.length ? (
              rows.map((r) => (
                <button
                  key={r.municipality}
                  className="row"
                  onClick={() => selectArea(r.municipality)}
                >
                  {r.municipality}
                  <span>
                    {r.possible ? "Possible outage · " : ""}
                    {r.count}
                  </span>
                </button>
              ))
            ) : (
              <p>No reports yet. Local faults may go unreported.</p>
            )}
            <a className="link" href={base + "/#incidents"}>
              National incidents
            </a>
          </div>
        </section>
      ) : (
        <>
          <div className="columns overview ledger">
            <div>
              <section id="providers" className="reveal">
                <h2>Reports by provider</h2>
                <p>Last 24 hours</p>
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
                {!summary?.available && (
                  <p>
                    {summary
                      ? "Community counts unavailable."
                      : "Loading counts…"}
                  </p>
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
                  Report an issue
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
                    RIPE Atlas ·{" "}
                    <strong>{net.atlas.connected} probes online</strong> ·{" "}
                    {date(net.atlas.at)}
                  </p>
                )}
                {net?.alerts && (
                  <p>
                    IODA · {net.alerts.signals}{" "}
                    {net.alerts.signals === 1 ? "alert" : "alerts"} in the hour
                    ending {date(net.alerts.at)}
                  </p>
                )}
                {net?.radarAt &&
                  net.events.length > 0 &&
                  (expanded ? net.events : net.events.slice(0, 3)).map(
                    (ev, i) => (
                      <div className="event" key={ev.start + i}>
                        <strong>{ev.title}</strong>
                        <p>
                          {date(ev.start)} –{" "}
                          {ev.end ? date(ev.end) : "End unknown"}
                        </p>
                        {ev.url && (
                          <a href={ev.url} className="link">
                            View source
                          </a>
                        )}
                      </div>
                    ),
                  )}
                {net && net.events.length > 3 && (
                  <button className="link" onClick={() => expand(!expanded)}>
                    {expanded ? "Show fewer" : "Show all incidents"}
                  </button>
                )}
                <button className="link" onClick={() => show("about")}>
                  Data & coverage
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
            <h2>Connection help</h2>
            <div>
              <h3>Only one device is slow</h3>
              <p>Compare two devices on the same Wi-Fi.</p>
              <button className="link" onClick={() => show("test")}>
                Test your connection
              </button>
            </div>
            <div>
              <h3>Several devices are offline</h3>
              <p>Check your provider’s service page.</p>
              <a className="link" href={base + "/#providers"}>
                Find your provider
              </a>
            </div>
          </section>
        </>
      )}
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
        {network.ripeStale ? "Delayed data. " : ""}RIPEstat · Updated{" "}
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
          : "No community reports in Sweden in the past 24 hours."}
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
