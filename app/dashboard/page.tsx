import { PageHeader } from "@/components/layout/page-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Dashboard · Viva Boss" };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader
        title="Your dashboard"
        description="How your vivas are going, and what to practise next."
        actions={<Badge variant="outline">Mock data · awaiting analytics API (Person 4)</Badge>}
      />
      <DashboardView />
    </div>
  );
}
