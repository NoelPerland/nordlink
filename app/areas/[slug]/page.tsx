import { notFound } from "next/navigation";
import { findArea } from "../../../lib/catalog";
import LocalStatus from "../LocalStatus";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const name = findArea(slug);
  if (!name) notFound();
  return {
    title: "Internet outages in " + name,
    description:
      "Check the past 24 hours of customer reports in " +
      name +
      ", compare providers and report a connection problem.",
    alternates: { canonical: "/areas/" + slug },
  };
}
export default async function Page({ params }: Props) {
  const name = findArea((await params).slug);
  if (!name) notFound();
  return <LocalStatus name={name} />;
}
