import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCw } from "lucide-react";
import { routes, sample, clock } from "./model";
import { useStill } from "../Motion";

const wrap = (n: number) =>
  ((n % routes.length) + routes.length) % routes.length;
const step = 360 / routes.length;
type Props = {
  selected: number;
  select: (index: number) => void;
  minute: number;
};

export default function RouteDrum({ selected, select, minute }: Props) {
  const [turn, setTurn] = useState(selected);
  const [back, flip] = useState(false);
  const still = useStill();
  const drum = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    last: number;
    time: number;
    speed: number;
    delta: number;
  } | null>(null);
  const moved = useRef(false);
  const moveFocus = useRef(false);
  useEffect(() => {
    setTurn((t) => t + wrap(selected - wrap(t) + 3) - 3);
    flip(false);
    if (moveFocus.current) {
      drum.current
        ?.querySelector<HTMLButtonElement>(".current")
        ?.focus({ preventScroll: true });
      moveFocus.current = false;
    }
  }, [selected]);
  function jump(amount: number) {
    moveFocus.current =
      !!amount && !!drum.current?.contains(document.activeElement);
    const next = turn + amount;
    setTurn(next);
    select(wrap(next));
    flip(false);
  }
  function release(cancel = false) {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    const el = drum.current!;
    el.style.removeProperty("--drag");
    el.removeAttribute("data-drag");
    if (cancel || !moved.current) return;
    const v = performance.now() - state.time < 100 ? state.speed : 0;
    const distance = state.delta + (still ? 0 : v * 135);
    jump(Math.max(-2, Math.min(2, Math.round(-distance / 160))));
  }
  return (
    <section
      className="routes"
      aria-label="Simulated fiber links"
      aria-roledescription="carousel"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          jump(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className="viewport"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          moved.current = false;
          drag.current = {
            x: e.clientX,
            last: e.clientX,
            time: performance.now(),
            delta: 0,
            speed: 0,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.isPrimary) return;
          d.delta = e.clientX - d.x;
          if (!moved.current && Math.abs(d.delta) < 6) return;
          if (!moved.current) {
            if (Math.abs(d.delta) > 80 && e.buttons === 0) {
              release(true);
              return;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          moved.current = true;
          const time = performance.now();
          d.speed = (e.clientX - d.last) / Math.max(time - d.time, 8);
          d.last = e.clientX;
          d.time = time;
          if (!still) {
            drum.current?.setAttribute("data-drag", "");
            drum.current?.style.setProperty(
              "--drag",
              Math.max(-120, Math.min(120, d.delta * 0.375)) + "deg",
            );
          }
        }}
        onPointerUp={() => release()}
        onPointerCancel={() => release(true)}
        onPointerLeave={() => {
          if (!moved.current) release(true);
        }}
      >
        <div
          className="rotor"
          ref={drum}
          style={{ "--turn": -turn * step + "deg" } as React.CSSProperties}
        >
          {routes.map(({ name, capacity }, i) => {
            const current = selected === i,
              reading = sample(i, minute);
            const points = Array.from(
              { length: 31 },
              (_, j) =>
                j * 10 + "," + (72 - 1.28 * sample(i, minute - 30 + j).latency),
            ).join(" ");
            const offset = wrap(i - selected + 3) - 3;
            return (
              <button
                key={name}
                type="button"
                className={
                  "route-face" +
                  (Math.abs(offset) > 1 ? " distant" : "") +
                  (current ? " current" : "") +
                  (current && back ? " flipped" : "")
                }
                tabIndex={current ? 0 : -1}
                aria-hidden={!current}
                aria-label={
                  name +
                  " link, " +
                  (back
                    ? capacity +
                      " Gbit/s, " +
                      reading.loss +
                      "% packet loss, " +
                      reading.load +
                      "% utilization. Show latency"
                    : reading.latency + " ms. Show details")
                }
                style={{
                  transform:
                    "rotateY(" + i * step + "deg) translateZ(var(--radius))",
                }}
                onClick={(e) => {
                  if (moved.current && e.detail) return;
                  current ? flip(!back) : jump(offset);
                }}
              >
                <span className="flip-sheet">
                  <span
                    className={"front" + (reading.degraded ? " fault" : "")}
                  >
                    <span className="endpoint">
                      <span>From Stockholm</span>
                      <span>{clock(minute)} UTC</span>
                    </span>
                    <strong>{name}</strong>
                    <svg
                      className="route-plot"
                      viewBox="0 0 300 78"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M0 72H300 M0 36H300"
                        stroke="currentColor"
                        opacity=".22"
                        strokeDasharray="2 4"
                      />
                      <polyline
                        points={points}
                        fill="none"
                        stroke="currentColor"
                        strokeLinejoin="round"
                        strokeWidth="2.4"
                      />
                    </svg>
                    <span className="endpoint">
                      <b>
                        {reading.latency} ms ·{" "}
                        {reading.degraded ? "Degraded" : "Healthy"}
                      </b>
                      <span>
                        Flip <RotateCw size={14} />
                      </span>
                    </span>
                  </span>
                  <span className="rear">
                    <span className="endpoint">
                      <b>{name}</b>
                      <RotateCw size={16} />
                    </span>
                    <span className="endpoint">
                      Capacity <b>{capacity} Gbit/s</b>
                    </span>
                    <span className="endpoint">
                      Traffic <b>{reading.traffic.toFixed(1)} Gbit/s</b>
                    </span>
                    <span className="endpoint">
                      Packet loss <b>{reading.loss}%</b>
                    </span>
                    <span className="endpoint">
                      Utilization <b>{reading.load}%</b>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="route-controls">
        <button onClick={() => jump(-1)} aria-label="Previous link">
          <ArrowLeft size={18} />
        </button>
        <span aria-live="polite">
          {routes[selected].name} · {selected + 1} of {routes.length}
        </span>
        <button onClick={() => jump(1)} aria-label="Next link">
          <ArrowRight size={18} />
        </button>
      </div>
    </section>
  );
}
