"use client";

import RouteDrum from "./RouteDrum";
import { useEffect, useState } from "react";
import { clock, end, onset, recovery, routes, sample } from "./model";

const metrics = {
  latency: { label: "Latency", unit: "ms", max: 75 },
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
    [0, "All links healthy"],
    [onset, "Kiruna packet loss above 1%"],
    ...(ack === null ? [] : [[ack, "Alert acknowledged"]]),
    [recovery, "Kiruna returned to normal"],
  ] as [number, string][];

  return (
    <main className="nord">
      <div className="nl-stage">
        <div className="nl-console nl-details">
          <h1>Fiber Lab</h1>
          <p className="nl-lead">Replay the simulated Kiruna outage.</p>
          <div className="nl-row route-title">
            <h2>Malmö to {active.name}</h2>
            <strong className={active.degraded ? "nl-warn" : "nl-ok"}>
              {active.degraded ? "Degraded" : "Healthy"}
            </strong>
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
            <span>{label} · UTC</span>
            <output>
              {clock(minute - 30 + cursor)} · {history[cursor]} {unit}
            </output>
          </div>
          <div
            className="nl-plot"
            style={{
              color: active.degraded ? "var(--lab-orange)" : "var(--lab-blue)",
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
              Restart
            </button>
          </section>
        </div>
        <section className="nl-map" aria-label="Simulated routes from Malmö">
          <div className="nl-sheet">
            <svg
              viewBox="0 0 640 520"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <image
                href="/nordlink-static/sweden.svg"
                x="-200"
                y="-150"
                width="1100"
                height="835"
              />
              {links.map(({ x, y, name, lx, ly }, i) => (
                <g key={name}>
                  <path
                    d={`M291 456 Q${x - 70} ${y + 42} ${x} ${y}`}
                    stroke="#31587e"
                    fill="none"
                    strokeWidth="1.8"
                    opacity=".7"
                  />
                  <path
                    d={`M${x} ${y} L${lx} ${ly}`}
                    stroke="#203e62"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={i === selected ? 7 : 5}
                    fill="#124fbf"
                    stroke="#fff"
                    strokeWidth="2"
                  />
                </g>
              ))}
              <path
                id="link-flight"
                d={`M291 456 Q${active.x - 70} ${active.y + 42} ${active.x} ${active.y}`}
                stroke={active.degraded ? "#ac4114" : "#124fbf"}
                strokeWidth="4"
                fill="none"
                strokeDasharray={active.degraded ? "8 4" : undefined}
              />
              <circle
                className="nl-packet"
                r="6"
                fill="white"
                stroke="#092d51"
                strokeWidth="3"
                style={{
                  offsetPath: `path("M291 456 Q${active.x - 70} ${active.y + 42} ${active.x} ${active.y}")`,
                }}
                key={active.name}
              />
              <circle
                cx="291"
                cy="456"
                r="8"
                fill="#0c243e"
                stroke="white"
                strokeWidth="3"
              />
              <path d="M288 456H195" stroke="#12385a" strokeWidth="1.6" />
            </svg>
            {links.map(({ name, lx, ly }, i) => (
              <button
                key={name}
                onClick={() => select(i)}
                aria-pressed={i === selected}
                style={{ left: lx / 6.4 + "%", top: ly / 5.2 + "%" }}
              >
                {name}
              </button>
            ))}
            <b>Malmö</b>
          </div>
        </section>
      </div>
      <div className="wrap">
        <section className="nl-stats" aria-label="Network totals">
          <div>
            Healthy links
            <strong>
              {healthy} <em>/ {links.length}</em>
            </strong>
          </div>
          <div>
            Throughput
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
            <a href="#incident">Incidents</a>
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
                ? "Kiruna is losing packets."
                : "Alert acknowledged."
              : "Recovered at 09:46 UTC."}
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

        <h2>Compare routes</h2>
        <RouteDrum selected={selected} select={select} minute={minute} />
      </div>
    </main>
  );
}
