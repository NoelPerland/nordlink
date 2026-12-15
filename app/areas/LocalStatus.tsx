"use client";
import { useState } from "react";
import { providers } from "../../lib/catalog";
import { SearchBox } from "../SearchBox";
import { useNord } from "../Shell";

export default function LocalStatus({ name }: { name: string }) {
  const { show, base, summary } = useNord();
  const [copy, setCopy] = useState("");
  const rows = summary?.reports.filter((r) => r.municipality === name) ?? [];
  const total = rows.reduce((n, r) => n + r.count, 0);
  const locations = rows
    .filter((r) => r.possible)
    .map((r) => providers.find((p) => p.slug === r.provider)?.name);
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopy("Link copied");
    } catch {
      setCopy("Copy the address from your browser");
    }
  }
  return (
    <main className="wrap dashboard area">
      <a href={base || "/"} className="back">
        Sweden overview
      </a>
      <h1>Internet outages in {name}</h1>
      <div className="area-lead">
        <div aria-live="polite">
          <h2>
            {!summary
              ? "Checking local reports…"
              : !summary.available
                ? "Reports unavailable"
                : total +
                  " " +
                  (total === 1 ? "report" : "reports") +
                  " in 24 hours"}
          </h2>
          <p>
            {!summary?.available
              ? "Use your provider’s support page to check current service."
              : locations.length
                ? "Possible outage reported for " +
                  locations.join(", ") +
                  ". Check with your provider for confirmation."
                : total
                  ? "No provider has reached the local outage threshold."
                  : "No one has reported a problem here in the past 24 hours. Local faults may still be unreported."}
          </p>
        </div>
        <div className="tools">
          <button className="btn ink" onClick={() => show("report", name)}>
            Report issue
          </button>
          <button className="btn blue" onClick={() => show("test")}>
            Quick check
          </button>
        </div>
      </div>
      <table className="provider-table">
        <caption>
          Community reports in {name} by provider over the past 24 hours
        </caption>
        <thead>
          <tr>
            <th>Provider</th>
            <th>Reports</th>
            <th>Official support</th>
          </tr>
        </thead>
        <tbody>
          {providers.map((p) => {
            const entry = rows.find((r) => r.provider === p.slug);
            return (
              <tr key={p.slug}>
                <th scope="row">
                  <a href={base + "/providers/" + p.slug}>{p.name}</a>
                  {entry?.possible && <strong>Possible outage</strong>}
                </th>
                <td>{summary?.available ? (entry?.count ?? 0) : "—"}</td>
                <td>
                  <a href={p.url} aria-label={p.name + " official support"}>
                    Check service
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="area-footer">
        <button className="link" onClick={() => show("about")}>
          How reports are counted
        </button>
        <button className="link" aria-live="polite" onClick={share}>
          {copy || "Copy local status link"}
        </button>
      </div>
      <div className="area-search">
        <h2>Check another area or provider</h2>
        <SearchBox />
      </div>
    </main>
  );
}
