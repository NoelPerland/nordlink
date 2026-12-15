import towns from "./towns.json";
export const municipalities: string[] = towns;
export const issues = [
  "No connection",
  "Slow speeds",
  "Intermittent connection",
  "Mobile data",
];
export const providers = [
  {
    slug: "telia",
    name: "Telia",
    url: "https://www.telia.se/support/driftinformation-fast",
    color: "#8718bc",
  },
  {
    slug: "tele2",
    name: "Tele2",
    url: "https://www.tele2.se/support/drift-och-felsok?kategori=bredband",
    color: "#161616",
  },
  {
    slug: "telenor",
    name: "Telenor",
    url: "https://mboss.telenor.se/OutagePortalFixed/",
    color: "#0078be",
  },
  {
    slug: "bahnhof",
    name: "Bahnhof",
    url: "https://bahnhof.se/kundservice/driftinfo",
    color: "#13665d",
  },
  {
    slug: "bredband2",
    name: "Bredband2",
    url: "https://www.bredband2.com/privat/kundservice",
    color: "#bd4410",
  },
];
export const site =
  process.env.NEXT_PUBLIC_SITE_URL || "https://nordlink-noel.vercel.app";

export function searchKey(name: string) {
  return name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
// Habo and Håbo are different municipalities.
export const areaSlug = (name: string) =>
  name === "Håbo" ? "haabo" : searchKey(name).replaceAll(" ", "-");
export const findArea = (slug: string) =>
  municipalities.find((m) => areaSlug(m) === slug);
