import { site, providers } from "../lib/catalog";
export default function sitemap() {
  return ["", "/lab", ...providers.map((p) => "/providers/" + p.slug)].map(
    (path) => ({ url: site + path }),
  );
}
