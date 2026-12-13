import { PageHeader } from "@/components/layout/page-header";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings · Viva Boss" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Settings" />
      <SettingsForm />
    </div>
  );
}
