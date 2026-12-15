"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { providers, municipalities, areaSlug, searchKey } from "../lib/catalog";
import { useNord } from "./Shell";
export function SearchBox() {
  const { base } = useNord();
  const [term, type] = useState(""),
    [open, set] = useState(false);
  const key = searchKey(term);
  const local = key
    ? municipalities
        .filter((m) => searchKey(m).includes(key))
        .sort(
          (a, b) =>
            Number(searchKey(b).startsWith(key)) -
            Number(searchKey(a).startsWith(key)),
        )
        .slice(0, 6)
    : [];
  const matches = providers.filter((p) =>
    p.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <form
      className="search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        const input = e.currentTarget.querySelector("input");
        if (e.key === "Escape") {
          input?.focus();
          set(false);
          return;
        }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        if (!open) {
          set(true);
          return;
        }
        const links = Array.from(e.currentTarget.querySelectorAll("a"));
        const index = links.findIndex((link) => link === e.target);
        if (e.key === "ArrowDown") (links[index + 1] ?? input)?.focus();
        else if (index === 0) input?.focus();
        else links.at(index < 0 ? -1 : index - 1)?.focus();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const exact = local.find(
          (m) => m.toLowerCase() === term.trim().toLowerCase(),
        );
        if (exact || (local.length === 1 && !matches.length))
          location.href = base + "/areas/" + areaSlug(exact || local[0]);
        else if (matches.length === 1 && !local.length)
          location.href = base + "/providers/" + matches[0].slug;
        else set(true);
      }}
    >
      <Search size={22} />
      <input
        aria-label="Find a provider or municipality"
        autoComplete="off"
        placeholder="Provider or municipality"
        value={term}
        onFocus={() => set(true)}
        onChange={(e) => {
          type(e.target.value);
          set(true);
        }}
      />
      {open && (
        <div className="matches">
          {matches.length || local.length ? (
            <>
              {" "}
              {matches.map((p) => (
                <a key={p.slug} href={base + "/providers/" + p.slug}>
                  {p.name}
                </a>
              ))}
              {local.map((m) => (
                <a key={m} href={base + "/areas/" + areaSlug(m)}>
                  {m}
                  <small>Municipality</small>
                </a>
              ))}
            </>
          ) : (
            <p role="status">
              Try a provider or municipality, such as Telia or Malmö.
            </p>
          )}
        </div>
      )}
    </form>
  );
}
