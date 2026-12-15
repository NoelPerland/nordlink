import Monitor from "./monitor";
import "./lab.css";

export const metadata = {
  alternates: { canonical: "/lab" },
  title: "Fiber Lab",
  description:
    "Explore a simulated fiber incident between Smygehuk and Treriksröset and replay the recovery.",
};

export default function Lab() {
  return <Monitor />;
}
