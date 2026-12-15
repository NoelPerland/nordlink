import { providers } from "../../../lib/catalog";
import { notFound } from "next/navigation";
import Dashboard from "../../Dashboard";
export const generateStaticParams = () =>
  providers.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return {
    title:
      providers.find((p) => p.slug === slug)?.name +
      " outage reports in Sweden",
    alternates: { canonical: "/providers/" + slug },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!providers.some((p) => p.slug === slug)) notFound();
  return <Dashboard slug={slug} />;
}
