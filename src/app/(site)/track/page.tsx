import type { Metadata } from "next";
import { OrderTracker } from "@/components/track/OrderTracker";

export const metadata: Metadata = { title: "Track your order" };

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const initialReference = typeof ref === "string" ? ref.slice(0, 24).toUpperCase() : "";
  return <OrderTracker initialReference={initialReference} />;
}
