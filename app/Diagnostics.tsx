"use client";

import { useEffect, useRef, useState } from "react";
import Coast from "./Coast";
import { X } from "lucide-react";

type Test = "quick" | "full";
type Reading = { latency?: number; download?: number; upload?: number };

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export default function Diagnostics({ close }: { close: () => void }) {
  const current = useRef<AbortController | null>(null);
  const [mode, setMode] = useState<Test>("quick");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Reading>({});
  const [samples, record] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  useEffect(() => () => current.current?.abort(), []);

  function cancel() {
    current.current?.abort();
    setRunning(false);
    setStatus("Test cancelled.");
  }

  async function run() {
    if (running) return;
    current.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    current.current = controller;
    setRunning(true);
    setResult({});
    record([]);
    setStatus("Connecting…");
    const finish = (message: string) => {
      if (signal.aborted) return;
      setRunning(false);
      setStatus(message);
      controller.abort();
    };
    const timer = setTimeout(
      () => finish("Test timed out. Check your connection and try again."),
      mode === "quick" ? 12000 : 55000,
    );
    signal.addEventListener("abort", () => clearTimeout(timer));
    try {
      if (mode === "quick") {
        const times: number[] = [];
        const path = /^\/nordlink(\/|$)/.test(location.pathname)
          ? "/nordlink/api/ping"
          : "/api/ping";
        for (let i = 0; i < 5; i++) {
          setStatus("Measuring latency · " + (i + 1) + " of 5");
          const start = performance.now();
          const response = await fetch(path, { cache: "no-store", signal });
          if (signal.aborted) return;
          if (response.status !== 204) throw Error();
          times.push(performance.now() - start);
          record([...times]);
          setResult({ latency: median(times) });
        }
        finish("Median of five requests.");
        return;
      }

      const { default: SpeedTest } = await import("@cloudflare/speedtest");
      if (signal.aborted) return;
      const engine = new SpeedTest({
        autoStart: false,
        abortRequestDuration: 8000,
        abortTestDuration: 45000,
        measureDownloadLoadedLatency: false,
        measureUploadLoadedLatency: false,
        measurements: [
          { type: "latency", numPackets: 5 },
          { type: "download", bytes: 1e6, count: 3 },
          { type: "upload", bytes: 1e6, count: 3 },
          { type: "download", bytes: 1e7, count: 3 },
          { type: "upload", bytes: 1e7, count: 2 },
        ],
      });
      signal.addEventListener("abort", () => engine.pause());
      function valid(value: number | undefined) {
        return value !== undefined && Number.isFinite(value) && value > 0
          ? value
          : undefined;
      }
      function update() {
        const reading = {
          latency: valid(engine.results.getUnloadedLatency()),
          download: valid(engine.results.getDownloadBandwidth()),
          upload: valid(engine.results.getUploadBandwidth()),
        };
        if (!signal.aborted) setResult(reading);
        return reading;
      }
      engine.onResultsChange = update;
      engine.onFinish = () => {
        if (signal.aborted) return;
        const final = update();
        finish(
          Object.values(final).every(Number.isFinite)
            ? "Estimated speeds for this device."
            : "Some measurements failed. Try again or use Cloudflare directly.",
        );
      };
      setStatus("Measuring your connection to Cloudflare…");
      engine.play();
    } catch {
      finish("Unable to complete the test. Check your connection and retry.");
    }
  }

  return (
    <div className={running ? "nd-test running" : "nd-test"}>
      <Coast />
      <div className="nd-head">
        <h2>Speed test</h2>
        <button
          aria-label="Close connection test"
          onClick={() => {
            current.current?.abort();
            close();
          }}
        >
          <X size={21} />
        </button>
      </div>
      <div className="nd-options">
        {(["quick", "full"] as const).map((key) => (
          <button
            key={key}
            aria-pressed={mode === key}
            disabled={running}
            onClick={() => {
              setMode(key);
              setResult({});
              record([]);
              setStatus("");
            }}
          >
            {key === "quick" ? "Quick check" : "Full speed test"}
          </button>
        ))}
      </div>
      <p>
        {mode === "quick"
          ? "Five requests to Nordlink. Lower is faster."
          : "Up to 56 MB plus overhead. Cloudflare collects results for analysis. Nordlink stores none."}
      </p>
      <dl>
        {(["latency", "download", "upload"] as const)
          .slice(0, mode === "quick" ? 1 : 3)
          .map((key) => {
            const value = result[key];
            return (
              <div key={key}>
                <dt>{key}</dt>
                <dd>
                  {value !== undefined && Number.isFinite(value)
                    ? (value / (key === "latency" ? 1 : 1e6)).toFixed(1)
                    : "—"}{" "}
                  <small>{key === "latency" ? "ms" : "Mbps"}</small>
                </dd>
              </div>
            );
          })}
      </dl>
      {mode === "quick" && samples.length > 0 && (
        <div className="pings" aria-label="Round trips in milliseconds">
          {samples.map((v, i) => (
            <div key={i}>
              <i
                style={{
                  height: Math.max(2, (30 * v) / Math.max(...samples)) + "px",
                }}
              />
              {v.toFixed(1)}
            </div>
          ))}
        </div>
      )}
      <p role="status">{status}</p>
      {running ? (
        <button className="nd-go" onClick={cancel}>
          Cancel test
        </button>
      ) : (
        <button className="nd-go" onClick={run}>
          {status
            ? "Test again"
            : mode === "quick"
              ? "Start quick check"
              : "Start full speed test"}
        </button>
      )}
      {mode === "full" && (
        <a
          href="https://speed.cloudflare.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Test on Cloudflare
        </a>
      )}
    </div>
  );
}
