import { PageHeader } from "@/components/layout/page-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata = { title: "Dashboard · Viva Boss" };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader
        title="Your dashboard"
        description="Scores and revision tips from vivas saved in this browser."
      />
      <DashboardView />
    </div>
  );
}
