import { PageHeader } from "@/components/layout/page-header";
import { SetupForm } from "./setup-form";

export const metadata = { title: "New viva · Viva Boss" };

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Set up your viva" description="Pick the topic, the examiner and the rules. Takes under a minute." />
      <SetupForm />
    </div>
  );
}
