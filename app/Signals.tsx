import { useState } from "react";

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
