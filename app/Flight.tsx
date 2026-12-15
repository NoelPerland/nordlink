import { useEffect, useRef } from "react";

import { attachFlight } from "./flight-engine";
import { useStill } from "./Motion";

export default function FiberInvitation({ base }: { base: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useStill();
  useEffect(() => attachFlight(ref.current!, still), [still]);
  return (
    <section
      id="flight"
      aria-label="Fiber Lab signal flight"
      className={still ? "runway still" : "runway"}
    >
      <div className="flight">
        <canvas aria-hidden ref={ref} />
        <div className="waypoints">
          <span>Stockholm</span>
          <i />
          <span>Uppsala</span>
        </div>
        <div className="story">
          <h2>Fiber Lab</h2>
          <p>
            Follow a simulated signal from Stockholm to Uppsala. Find out where
            packets go missing.
          </p>
        </div>
        <div aria-hidden className="arrival">
          <h2>Uppsala</h2>
          <p>
            The link is dropping packets. Inspect the incident and replay the
            recovery.
          </p>
        </div>
        <div className="flight-nav">
          <a className="lablink" href={base + "/lab"}>
            Open the simulator
          </a>
          {!still && (
            <>
              <a className="secondary flight-start" href="#flight">
                Signal flight
              </a>
              <span>Scroll to fly</span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
