import { PageHeader } from "@/components/layout/page-header";
import { MaterialUpload } from "@/components/materials/material-upload";
import { SavedMaterials } from "@/components/materials/saved-materials";

export const metadata = { title: "Study materials · Viva Boss" };

export default function MaterialsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Study materials" description="Upload lab manuals, notes or code. Viva Boss builds questions from them." />
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <MaterialUpload />
        <SavedMaterials />
      </div>
    </div>
  );
}
