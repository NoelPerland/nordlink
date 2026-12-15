"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";

const preference = "nordlink:still";
let sessionStill = false;
const query = "(prefers-reduced-motion: reduce)";
function disabled() {
  if (matchMedia(query).matches) return true;
  try {
    return localStorage.getItem(preference) === "1";
  } catch {
    return sessionStill;
  }
}
function listen(fn: () => void) {
  const media = matchMedia(query);
  media.addEventListener("change", fn);
  window.addEventListener("storage", fn);
  window.addEventListener("motionchange", fn);
  return () => {
    media.removeEventListener("change", fn);
    window.removeEventListener("storage", fn);
    window.removeEventListener("motionchange", fn);
  };
}
export function useStill() {
  return useSyncExternalStore(listen, disabled, () => true);
}
export function MotionButton() {
  const still = useStill();

  useEffect(() => {
    document.documentElement.toggleAttribute("data-still", still);
  }, [still]);
  return (
    <button
      title={still ? "Enable motion" : "Pause motion"}
      className="motion-switch"
      onClick={() => {
        sessionStill = !still;
        try {
          localStorage.setItem(preference, still ? "0" : "1");
        } catch {
          /* Private browsing may disable storage. */
        }
        window.dispatchEvent(new Event("motionchange"));
      }}
    >
      {still ? <Play size={14} /> : <Pause size={14} />}{" "}
      {still ? "Enable motion" : "Pause motion"}
    </button>
  );
}

// A damped perimeter follows the pointer in the same coordinate system as the atlas.
export function AtlasLens() {
  const path = useRef<SVGPathElement>(null);
  const still = useStill();
  useEffect(() => {
    if (still) return;
    const outline = path.current!;
    const svg = outline.ownerSVGElement!;
    const layer = svg.querySelector<SVGGElement>(".atlas-layer")!;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      r = 0,
      target = 0,
      frame = 0,
      last = 0,
      flash = 0,
      until = 0;
    function draw(now: number) {
      const dt = Math.min(40, now - last || 16);
      last = now;
      const ease = 1 - Math.exp(-dt / 65);
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      r += (target - r) * ease;
      const swell =
        flash > now ? Math.sin(((flash - now) / 590) * Math.PI) * 115 : 0;
      const lag = Math.min(1, Math.hypot(tx - x, ty - y) / 95);
      const angle = Math.atan2(ty - y, tx - x);
      let d = "";
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30;
        const radius =
          (r + swell) *
          (1 +
            0.12 * lag * Math.cos(2 * (a - angle)) +
            0.065 * Math.sin(a * 3 + now / 540) +
            0.036 * Math.sin(a * 5 - now / 410));
        d +=
          (i ? "L" : "M") +
          (x + Math.cos(a) * radius).toFixed(1) +
          " " +
          (y + Math.sin(a) * radius).toFixed(1);
      }
      outline.setAttribute("d", d + "Z");
      frame =
        (now < until || Math.abs(r - target) > 0.3 || swell) && !document.hidden
          ? requestAnimationFrame(draw)
          : 0;
      if (!frame && !target) outline.setAttribute("d", "");
    }
    function follow(e: PointerEvent) {
      const matrix = layer.getScreenCTM();
      if (!matrix) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        matrix.inverse(),
      );
      tx = p.x;
      ty = p.y;
      until = performance.now() + 1000;
      if (!frame) {
        if (!target) {
          x = tx;
          y = ty;
        }
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
      target = 88 / Math.max(0.7, matrix.a);
      if (e.type === "pointerdown") flash = performance.now() + 590;
    }
    function leave() {
      target = 0;
      flash = 0;
      until = 0;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    svg.addEventListener("pointermove", follow);
    svg.addEventListener("pointerdown", follow);
    svg.addEventListener("pointerleave", leave);
    svg.addEventListener("pointercancel", leave);
    return () => {
      cancelAnimationFrame(frame);
      outline.removeAttribute("d");
      svg.removeEventListener("pointermove", follow);
      svg.removeEventListener("pointerdown", follow);
      svg.removeEventListener("pointerleave", leave);
      svg.removeEventListener("pointercancel", leave);
    };
  }, [still]);
  return (
    <g pointerEvents="none">
      <defs>
        <filter id="night-coast" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values=".4 0 0 0 -.26   .94 0 0 0 -.62   1.24 0 0 0 -.7   0 0 0 1 0"
          />
        </filter>
        <clipPath id="liquid">
          <path ref={path} />
        </clipPath>
      </defs>
      <g clipPath="url(#liquid)">
        <image
          href="/nordlink-static/sweden.svg"
          x="-200"
          y="-150"
          width="1100"
          height="835"
          filter="url(#night-coast)"
        />
      </g>
    </g>
  );
}
