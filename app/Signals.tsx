import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Network } from "../lib/network";

const DAY = 86400000;
const formatDay = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    month: "short",
    day: "numeric",
  }).format(ms);

export function Week({ network }: { network: Network }) {
  const [selected, select] = useState(6);
  if (!network.radarAt) return null;
  const last = Date.parse(network.radarAt);
  const days = Array.from({ length: 7 }, (_, i) => {
    const end = last - (6 - i) * DAY;
    const hits = network.events.filter(
      (e) =>
        Date.parse(e.start) < end && (!e.end || Date.parse(e.end) > end - DAY),
    );
    return { end, n: hits.length };
  });
  const day = days[selected];
  return (
    <div className={network.radarStale ? "week delayed" : "week"}>
      <div
        role="group"
        aria-label="Inspect the seven most recent 24-hour periods"
      >
        {days.map(({ end, n }, i) => (
          <button
            key={i}
            aria-pressed={i === selected}
            onClick={() => select(i)}
            className={n ? "hit" : ""}
            aria-label={
              "24 hours ending " + formatDay(end) + ", " + n + " incidents"
            }
          >
            <span />
            {formatDay(end)}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {network.radarStale ? "Last snapshot · " : ""}
        {network.radarSource} recorded {day.n || "no"} national{" "}
        {day.n === 1 ? "incident" : "incidents"} in the 24 hours ending{" "}
        {formatDay(day.end)} at{" "}
        {new Date(day.end).toLocaleTimeString("en-GB", {
          timeZone: "Europe/Stockholm",
          hour: "2-digit",
          minute: "2-digit",
        })}{" "}
        Stockholm time.
      </p>
    </div>
  );
}

export function FiberInvitation({ base }: { base: string }) {
  const path = "M-5 162C97 159 131 68 221 103S366 242 498 112S600 42 690 26";
  return (
    <a className="fiber lablink reveal" href={base + "/lab"}>
      <div>
        <h2>
          Fiber <em>Lab</em>
        </h2>
        <p>
          Follow a simulated fault from Stockholm to Uppsala. Find the packet
          loss and replay the recovery.
        </p>
        <span>
          Open the simulator <ArrowRight size={18} />
        </span>
      </div>
      <svg viewBox="0 0 640 260" aria-hidden="true" fill="none">
        {Array.from({ length: 29 }, (_, i) => (
          <path
            key={i}
            d={path}
            transform={"translate(0 " + (i - 14) * 5 + ")"}
            stroke={i === 14 ? "#f7cb59" : "#76b1ff"}
            strokeOpacity={i === 14 ? 1 : 0.49}
            strokeWidth={i === 14 ? 2 : 1}
          />
        ))}
        <path
          d={path}
          className="pulse"
          stroke="#fff9cd"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {[
          [221, 103, "Stockholm"],
          [498, 112, "Uppsala"],
        ].map(([x, y, label]) => (
          <g key={label} transform={"translate(" + x + " " + y + ")"}>
            <circle r="13" fill="#112d55" stroke="#fff" />
            <circle r="5" fill="#f7cb59" />
            <text
              y="-25"
              textAnchor="middle"
              fill="white"
              fontSize="18"
              stroke="#112d55"
              strokeWidth="6"
              paintOrder="stroke"
            >
              {label}
            </text>
          </g>
        ))}
      </svg>
    </a>
  );
}
