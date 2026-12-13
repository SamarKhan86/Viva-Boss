import { PageHeader } from "@/components/layout/page-header";
import { MaterialUpload } from "@/components/materials/material-upload";
import { MOCK_DASHBOARD } from "@/lib/mock-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Study materials · Viva Boss" };

export default function MaterialsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Study materials" description="Upload lab manuals, notes or code. Viva Boss builds questions from them." />
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <MaterialUpload />
        <Card>
          <CardHeader>
            <CardTitle>Saved materials <span className="text-xs font-normal text-muted-foreground">(mock, Person 4)</span></CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {MOCK_DASHBOARD.materials.map((m) => (
              <div key={m.id} className="rounded-lg border p-3">
                <p className="truncate font-medium">{m.name}</p>
                <p className="text-xs text-muted-foreground">{new Date(m.uploadedAt).toLocaleDateString()} · {(m.sizeBytes / 1024).toFixed(0)} KB</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.topics.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
