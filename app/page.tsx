import { VivaPractice } from "@/components/viva-practice";

export default async function Home({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return <VivaPractice initialTopic={typeof topic === "string" ? topic.slice(0, 120) : ""} />;
}
