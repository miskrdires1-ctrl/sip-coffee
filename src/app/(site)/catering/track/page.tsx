import type { Metadata } from "next";
import { CateringTracker } from "@/components/catering/CateringTracker";

export const metadata: Metadata = { title: "Track catering request" };

export default async function CateringTrackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const initialReference = typeof ref === "string" ? ref.slice(0, 24).toUpperCase() : "";
  return <CateringTracker initialReference={initialReference} />;
}
