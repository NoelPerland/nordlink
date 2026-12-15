import { useEffect, useRef } from "react";
import { ArrowRight, ArrowDown } from "lucide-react";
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
          <h2>
            Fiber <em>Lab</em>
          </h2>
          <p>
            Follow a simulated signal from Stockholm to Uppsala. Find out where
            packets go missing.
          </p>
        </div>
        <div aria-hidden className="arrival">
          <h2>
            Uppsala<em>.</em>
          </h2>
          <p>
            The link is dropping packets. Inspect the incident and replay the
            recovery.
          </p>
        </div>
        <div className="flight-nav">
          <a className="lablink" href={base + "/lab"}>
            Open the simulator <ArrowRight size={18} />
          </a>
          {!still && (
            <span>
              <ArrowDown size={16} /> Scroll to fly
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
