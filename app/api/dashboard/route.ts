import { buildDashboard } from "@/lib/analytics/dashboard";
import { handleApi, HttpError, json, workspaceOwner } from "@/lib/api";
import { readWorkspace } from "@/lib/storage/store";

export function GET(request: Request) {
  return handleApi(async () => {
    const timeZone = new URL(request.url).searchParams.get("timeZone") ?? "UTC";
    let calendar: Intl.DateTimeFormat;
    try {
      calendar = new Intl.DateTimeFormat("sv-SE", { timeZone });
    } catch {
      throw new HttpError(400, "Invalid time zone.");
    }
    const { data } = await readWorkspace(await workspaceOwner(true));
    return json(buildDashboard(data, calendar, new Date()));
  });
}
