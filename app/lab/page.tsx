import Monitor from "./monitor";
import "./lab.css";

export const metadata = {
  alternates: { canonical: "/lab" },
  title: "Fiber Lab",
  description:
    "Explore a simulated fiber incident between Malmö and Kiruna and replay the recovery.",
};

export default function Lab() {
  return <Monitor />;
}
