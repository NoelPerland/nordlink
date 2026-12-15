"use client";

import RouteDrum from "./RouteDrum";
import { useEffect, useState } from "react";
import { clock, end, onset, recovery, routes, sample } from "./model";

const metrics = {
  latency: { label: "Latency", unit: "ms", max: 60 },
  loss: { label: "Packet loss", unit: "%", max: 5 },
  load: { label: "Utilization", unit: "%", max: 100 },
};

export default function Monitor() {
  const [minute, setMinute] = useState(39);
  const [playing, setPlaying] = useState(false);
  const [selected, select] = useState(0);
  const [metric, setMetric] = useState<keyof typeof metrics>("latency");
  const [ack, acknowledge] = useState<number | null>(null);
  const [hover, inspect] = useState<number | null>(null);
  useEffect(() => {
    if (!playing || minute === end) return;
    const id = setTimeout(() => {
      setMinute(minute + 1);
      if (minute + 1 === end) setPlaying(false);
    }, 1000);
    return () => clearTimeout(id);
  }, [playing, minute]);

  function seek(t: number) {
    setPlaying(false);
    setMinute(t);
    if (ack !== null && t < ack) acknowledge(null);
  }

  const links = routes.map((route, i) => ({ ...route, ...sample(i, minute) }));
  const active = links[selected];
  const incident = links[0].degraded;
  const total = links.reduce((sum, link) => sum + link.traffic, 0);
  const healthy = links.filter((link) => !link.degraded).length;
  const { max, unit, label } = metrics[metric];
  const history = Array.from(
    { length: 31 },
    (_, i) => sample(selected, minute - 30 + i)[metric],
  );
  const points = history.map((v, i) => [i * 16, 150 - (145 * v) / max]);
  const line = points.map((p) => p.join(",")).join(" ");
  const cursor = hover ?? 30;
  const timeline = [
    [0, "All six links within limits"],
    [onset, "Treriksröset exceeded the 1% loss limit"],
    ...(ack === null ? [] : [[ack, "Alert acknowledged"]]),
    [recovery, "Treriksröset returned to normal"],
  ] as [number, string][];

  return (
    <main className="nord">
      <div className="nl-wrap">
        <div className="nl-title">
          <div>
            <h1>Sweden Fiber Lab</h1>
          </div>
          <div className="nl-tag">Simulated data · {clock(minute)} UTC</div>
        </div>
        <p className="nl-lead">
          The simulated link from Smygehuk to Treriksröset started losing
          packets at 09:30 UTC. Select a link to compare its latency, then
          replay the incident to see when it recovered.
        </p>
        <RouteDrum selected={selected} select={select} minute={minute} />
        <section className="nl-stats" aria-label="Network totals">
          <div>
            Healthy links
            <strong>
              {healthy} <em>/ {links.length}</em>
            </strong>
          </div>
          <div>
            Total throughput
            <strong>
              {total.toFixed(1)} <em>Gbit/s</em>
            </strong>
          </div>
          <div>
            Peak latency
            <strong>
              {Math.max(...links.map((l) => l.latency))} <em>ms</em>
            </strong>
          </div>
          <div>
            <a href="#incident">Active incidents</a>
            <strong className={incident ? "nl-warn" : ""}>
              {incident ? "1" : "0"}{" "}
              <em>
                {incident
                  ? ack === null
                    ? "Open"
                    : "Acknowledged"
                  : "All clear"}
              </em>
            </strong>
          </div>
        </section>
        <div className="nl-grid">
          <section className="nl-map">
            <div className="nl-row">
              <h2>Fiber topology</h2>
              <span>Smygehuk hub</span>
            </div>
            <div className="nl-network">
              <svg viewBox="0 0 600 360" aria-hidden="true">
                <defs>
                  <pattern
                    id="grid"
                    width="14"
                    height="14"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="2" cy="2" r="1" fill="#466279" opacity=".46" />
                  </pattern>
                </defs>
                <rect width="600" height="360" fill="url(#grid)" />
                {links.map(({ x, y, degraded, name }, i) => (
                  <g
                    key={name}
                    stroke={degraded ? "var(--lab-orange)" : "var(--lab-blue)"}
                  >
                    <path
                      d={`M385 165 L${x} ${y}`}
                      opacity={i === selected ? 1 : 0.55}
                      strokeWidth={i === selected ? 4 : 2}
                      strokeDasharray={degraded ? "6 4" : undefined}
                    />
                    {i === selected && (
                      <path
                        key={name}
                        fill="none"
                        className="trace-link"
                        pathLength={1}
                        strokeWidth="5"
                        stroke="#f9c056"
                        d={`M385 165 L${x} ${y}`}
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={i === selected ? 20 : 13}
                      opacity=".2"
                      fill="currentColor"
                    />
                    <circle cx={x} cy={y} r="7" strokeWidth="3" fill="#fff" />
                  </g>
                ))}
                <circle cx="385" cy="165" r="25" fill="#74aaff33" />
                <circle
                  cx="385"
                  cy="165"
                  r="11"
                  stroke="#191919"
                  strokeWidth="4"
                  fill="#fff"
                />
              </svg>
              {links.map(({ name, x, y, degraded }, i) => (
                <button
                  key={name}
                  aria-label={name + (degraded ? ", degraded" : ", healthy")}
                  aria-pressed={i === selected}
                  onClick={() => select(i)}
                  className={degraded ? "nl-warn" : ""}
                  style={{ left: x / 6 + "%", top: y / 3.6 + "%" }}
                >
                  {name}
                </button>
              ))}
              <b>Smygehuk</b>
            </div>
            <div className="nl-key">
              <span>● Healthy</span>
              <span className="nl-warn">┄ Degraded</span>
              <span>◉ Core</span>
            </div>
          </section>
          <section className="nl-details">
            <div className="nl-row">
              <h2>{active.name}</h2>
              <span className={active.degraded ? "nl-warn" : "nl-ok"}>
                {active.degraded ? "Degraded" : "Healthy"} · {active.capacity}{" "}
                Gbit/s
              </span>
            </div>
            <div className="nl-tabs">
              {(Object.keys(metrics) as (keyof typeof metrics)[]).map((key) => (
                <button
                  key={key}
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                >
                  {metrics[key].label}
                  <strong>
                    {active[key]} {metrics[key].unit}
                  </strong>
                </button>
              ))}
            </div>
            <div className="nl-row">
              <span>{label} · 30 min</span>
              <output>
                {clock(minute - 30 + cursor)} · {history[cursor]} {unit}
              </output>
            </div>
            <div
              className="nl-plot"
              style={{
                color: active.degraded
                  ? "var(--lab-orange)"
                  : "var(--lab-blue)",
              }}
            >
              <div className="nl-axis" aria-hidden="true">
                <span>{max}</span>
                <span>{max / 2}</span>
                <span>0</span>
              </div>
              <svg
                viewBox="0 0 480 150"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${label} ranges from ${Math.min(...history)} to ${Math.max(...history)} ${unit}`}
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  inspect(
                    Math.min(
                      30,
                      Math.max(
                        0,
                        Math.round((30 * (e.clientX - r.left)) / r.width),
                      ),
                    ),
                  );
                }}
                onPointerLeave={() => inspect(null)}
              >
                {[5, 41, 77, 113, 150].map((y) => (
                  <path
                    key={y}
                    d={`M0 ${y}h480`}
                    stroke="#c3c6cd"
                    strokeDasharray="4 4"
                  />
                ))}
                <polygon
                  points={"0,150 " + line + " 480,150"}
                  fill="currentColor"
                  opacity=".06"
                />
                <polyline
                  points={line}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d={`M${points[cursor][0]} 0v150`}
                  stroke="currentColor"
                  opacity=".55"
                />
                <circle
                  cx={points[cursor][0]}
                  cy={points[cursor][1]}
                  r="5"
                  fill="currentColor"
                />
              </svg>
              <div className="nl-row">
                {[30, 20, 10, 0].map((t) => (
                  <span key={t}>{clock(minute - t)}</span>
                ))}
              </div>
            </div>
            <p>Alert limits · 30 ms latency or 1% packet loss</p>
          </section>
        </div>
        <section className="nl-play">
          <button
            className="nl-action"
            onClick={() => {
              if (minute === end) seek(onset);
              setPlaying(!playing);
            }}
          >
            {playing ? "Pause" : minute === end ? "Replay" : "Play"}
          </button>
          <span>09:30</span>
          <input
            type="range"
            min={onset}
            max={end}
            value={minute}
            aria-label="Replay minute"
            aria-valuetext={clock(minute) + " UTC"}
            onChange={(e) => seek(+e.target.value)}
          />
          <span>10:00</span>
          <button
            onClick={() => {
              seek(onset);
              acknowledge(null);
              select(0);
              setMetric("latency");
            }}
          >
            Restart incident
          </button>
        </section>
        <section id="incident" className="nl-log">
          <div className="nl-row">
            <h2>Incident timeline</h2>
            {incident && ack === null && (
              <button className="nl-action" onClick={() => acknowledge(minute)}>
                Acknowledge
              </button>
            )}
          </div>
          <p role="status">
            {incident
              ? ack === null
                ? "Inspect Treriksröset and acknowledge the alert. Play to watch recovery."
                : "Acknowledged. Monitoring continues until the link recovers."
              : "Recovered at 09:46 UTC. All links are within limits."}
          </p>
          {timeline
            .filter(([t]) => t <= minute)
            .reverse()
            .map(([t, msg]) => (
              <div key={msg}>
                <time>{clock(t)}</time>
                {msg}
              </div>
            ))}
        </section>
        <p>
          Fictional network · One simulated minute per second · All times UTC
        </p>
      </div>
    </main>
  );
}
