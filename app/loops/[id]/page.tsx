import type { Metadata } from "next";
import LoopDetailClient from "./LoopDetailClient";

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<{ name?: string; rate?: string; freq?: string }>;
}): Promise<Metadata> {
  const sp = (await searchParams) ?? {};
  const name = sp.name ?? "a loop";

  return {
    title: `${name} — chrysalis`,
    description: "a behavioral loop detected by chrysalis",
    openGraph: {
      title: `${name} — chrysalis`,
      description: "a behavioral loop detected by chrysalis",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
    },
  };
}

export default async function LoopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LoopDetailClient loopId={id} />;
}
