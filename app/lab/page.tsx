import Monitor from "./monitor";
import "./lab.css";

export const metadata = {
  alternates: { canonical: "/lab" },
  title: "Fiber Lab",
  description:
    "Explore a simulated Stockholm fiber incident and replay the recovery.",
};

export default function Lab() {
  return <Monitor />;
}
