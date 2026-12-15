import { GeistSans } from "geist/font/sans";
import { site } from "../lib/catalog";
import Shell from "./Shell";

import "./style.css";
import "./motion.css";
import "./statistics.css";
import "./atlas.css";
import "./diagnostics.css";
export const metadata = {
  metadataBase: new URL(site),
  icons: { icon: "/nordlink-static/icon.svg" },
  title: {
    default: "Nordlink — Internet outages in Sweden",
    template: "%s · Nordlink",
  },
  description:
    "Explore Swedish internet disruptions, check your connection and see local reports from other subscribers.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={GeistSans.className}>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
