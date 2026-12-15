"use client";
import {
  useEffect,
  useRef,
  useState,
  createContext,
  useContext,
  FormEvent,
} from "react";
import { usePathname } from "next/navigation";
import { Plus, X, Menu, CheckCircle2 } from "lucide-react";
import Coast from "./Coast";
import { findArea, issues, providers, municipalities } from "../lib/catalog";
import type { Summary } from "../lib/reports";
import { MotionButton } from "./Motion";
import Diagnostics from "./Diagnostics";
type Modal = "report" | "test" | "about" | "privacy";
type State = {
  base: string;
  show: (m: Modal, city?: string) => void;
  summary?: Summary;
};
const Context = createContext<State>({ base: "", show: () => {} });
export const useNord = () => useContext(Context);
function StockholmTime() {
  const [time, set] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Stockholm",
      hour: "2-digit",
      minute: "2-digit",
    });
    const tick = () => set(fmt.format(new Date()));
    tick();
    const timer = setInterval(tick, 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="stockholm">
      <span className="flag" /> Stockholm <time>{time}</time>
    </span>
  );
}
function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 38 32" width="38" height="32" aria-hidden>
        <path d="M1 30 10 2h7L8 30zm20 0L30 2h7l-9 28z" fill="#2457d6" />
        <path d="M10 2h7l11 28h-7z" fill="#163a95" />
      </svg>
      Nordlink
    </span>
  );
}
export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [path, setPath] = useState("");
  useEffect(() => setPath(pathname), [pathname]);
  const [base, setBase] = useState(""),
    [modal, set] = useState<Modal>(),
    [city, town] = useState(""),
    [menu, toggle] = useState(false);
  const [summary, save] = useState<Summary>(),
    dialog = useRef<HTMLDialogElement>(null);
  const burger = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    nav.current?.querySelector("a")?.focus({ preventScroll: true });
    const desktop = matchMedia("(min-width:881px)");
    function dismiss() {
      toggle(false);
    }
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !nav.current?.contains(e.target) &&
        !burger.current?.contains(e.target)
      )
        dismiss();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        dismiss();
        burger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    desktop.addEventListener("change", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      desktop.removeEventListener("change", dismiss);
    };
  }, [menu]);
  const lab = path.endsWith("/lab"),
    provider = path.split("/providers/")[1];
  useEffect(() => {
    const prefix = /^\/nordlink(\/|$)/.test(location.pathname)
      ? "/nordlink"
      : "";
    setBase(prefix);
    if (location.pathname.endsWith("/lab")) return;
    let disposed = false;
    async function load() {
      if (document.hidden) return;
      try {
        const res = await fetch(prefix + "/api/reports", {
          cache: "no-store",
          signal: AbortSignal.timeout(9000),
        });
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!disposed)
          save((old) =>
            old === undefined || !dialog.current?.open ? result : old,
          );
      } catch {
        if (!disposed) save({ available: false, hours: [], reports: [] });
      }
    }
    load();
    const timer = setInterval(load, 50000);
    document.addEventListener("visibilitychange", load);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [lab]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
  }, [modal]);
  function show(m: Modal, c = "") {
    if (menu) burger.current?.focus();
    toggle(false);
    town(
      c ||
        findArea(path.split("/areas/")[1]) ||
        (provider &&
          findArea(new URLSearchParams(location.search).get("area") || "")) ||
        "",
    );
    set(m);
  }
  function close() {
    dialog.current?.close();
    set(undefined);
  }
  const home = base || "/";
  return (
    <Context.Provider value={{ base, show, summary }}>
      <header className="top">
        <div className="wrap bar">
          <a href={home} aria-label="Nordlink home">
            <Brand />
          </a>
          <nav
            id="primary"
            ref={nav}
            className={menu ? "open" : ""}
            onClick={() => toggle(false)}
          >
            <a
              aria-current={
                !lab && !provider && !path.includes("/areas/")
                  ? "page"
                  : undefined
              }
              href={home}
            >
              Overview
            </a>
            <a
              aria-current={provider ? "page" : undefined}
              href={home + "#providers"}
            >
              Providers
            </a>
            <a href={home + "#statistics"}>Statistics</a>
            <button onClick={() => show("test")}>Speed test</button>
            <a aria-current={lab ? "page" : undefined} href={base + "/lab"}>
              Lab
            </a>
          </nav>
          <StockholmTime />
          <MotionButton />
          <button className="btn ink" onClick={() => show("report")}>
            <Plus size={17} />
            Report issue
          </button>
          <button
            ref={burger}
            aria-controls="primary"
            aria-expanded={menu}
            className="burger"
            aria-label="Navigation"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {children}
      <footer>
        <div className="wrap foot">
          <a href={home}>
            <Brand />
          </a>
          <button onClick={() => show("about")}>Data & coverage</button>
          <button onClick={() => show("privacy")}>Privacy</button>
          <a href={base + "/lab"}>Fiber Lab</a>
          <a href="https://noelperland.vercel.app/">Noel Perland</a>
        </div>
      </footer>
      <dialog
        ref={dialog}
        onClose={() => set(undefined)}
        aria-label={modal === "test" ? "Connection test" : modal}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        {modal && (
          <section className="pop">
            {modal === "test" ? (
              <Diagnostics close={close} />
            ) : (
              <>
                <button className="exit" aria-label="Close" onClick={close}>
                  <X size={21} />
                </button>
                {modal === "report" ? (
                  <Report
                    city={city}
                    slug={provider}
                    done={save}
                    close={close}
                  />
                ) : modal === "about" ? (
                  <>
                    <h2>Data & coverage</h2>
                    <p>
                      National signals come from{" "}
                      <a href="https://ioda.inetintel.cc.gatech.edu/country/SE">
                        IODA, Georgia Tech
                      </a>{" "}
                      © 2021–2025 Georgia Tech Research Corporation, or{" "}
                      <a href="https://radar.cloudflare.com/outage-center">
                        Cloudflare Radar
                      </a>{" "}
                      (
                      <a href="https://creativecommons.org/licenses/by-nc/4.0/">
                        CC BY-NC 4.0
                      </a>
                      ). Nordlink filters events for Sweden and summarizes their
                      timing. IODA alerts are early signals and can occur
                      without an outage.
                    </p>
                    <p>
                      <a href="https://atlas.ripe.net/">RIPE Atlas</a> counts
                      connected public monitoring devices. Nearby counts use
                      approximate locations within 25 km of each city centre.
                      They cannot establish household service or rule out an
                      outage.
                    </p>
                    <p>
                      <a href="https://stat.ripe.net/">RIPEstat</a> measures
                      routing visibility, not home connectivity. City markers
                      locate selected municipalities. The full report list
                      covers all 290. Geography from Natural Earth and
                      Statistics Sweden.
                    </p>
                    <p>
                      Five independent reports in 15 minutes for one provider
                      and municipality can flag a possible outage. We compare
                      with typical activity when available. Community reports do
                      not confirm a fault.
                    </p>
                  </>
                ) : (
                  <>
                    <h2>Privacy</h2>
                    <p>
                      Reports include your provider, municipality and issue.
                      Public counts show provider and municipality. We use a
                      one-day browser cookie and temporary hashed identifiers to
                      limit duplicates and abuse. We do not save raw IP
                      addresses in the report database.
                    </p>
                    <p>
                      Identifiers expire within 24 hours, detailed reports
                      within seven days and hourly totals within 90 days.
                      Hosting services may process IP addresses in connection
                      logs.
                    </p>
                    <p>
                      Quick check contacts Nordlink. Full tests send traffic and
                      measurements to Cloudflare. Nordlink keeps results only in
                      the open test. No test starts automatically.
                    </p>
                  </>
                )}
              </>
            )}
          </section>
        )}
      </dialog>
    </Context.Provider>
  );
}
function Report({
  city,
  slug,
  done,
  close,
}: {
  city: string;
  slug?: string;
  done: (s: Summary) => void;
  close: () => void;
}) {
  const { base } = useNord();
  const [error, warn] = useState(""),
    [sent, success] = useState(false),
    [busy, wait] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    warn("");
    try {
      const res = await fetch(base + "/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json();
      if (!res.ok) {
        warn(data.error || "Please try again.");
        return;
      }
      done(data);
      success(true);
    } catch {
      warn("Could not reach Nordlink. Check your connection and retry.");
    } finally {
      wait(false);
    }
  }
  return sent ? (
    <>
      <CheckCircle2 size={32} />
      <h2>Report counted</h2>

      <button className="btn blue" onClick={close}>
        Done
      </button>
    </>
  ) : (
    <form onSubmit={send}>
      <Coast />
      <h2>Report an issue</h2>
      <label>
        Provider
        <select name="provider" required defaultValue={slug || ""}>
          <option value="">Select provider</option>
          {providers.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Municipality
        <select name="municipality" required defaultValue={city}>
          <option value="">Select municipality</option>
          {municipalities.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>What’s wrong?</legend>
        {issues.map((i) => (
          <label key={i}>
            <input type="radio" name="issue" value={i} required />
            {i === "Intermittent connection" ? "Cuts in and out" : i}
          </label>
        ))}
      </fieldset>
      <details className="small">
        <summary>What’s shared?</summary>Only counts by provider and area are
        public. A temporary cookie prevents duplicate reports.
      </details>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="btn blue">
        {busy ? "Submitting…" : "Submit report"}
      </button>
    </form>
  );
}
