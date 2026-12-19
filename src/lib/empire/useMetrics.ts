import { useRows } from "./db";
import { weekStartOf, weeklyMetrics, ymd, type WeekInputs } from "./metrics";
import { useSettings } from "./settings";

/** Weekly actuals built from retained history (activity log, outreach log, checklist completions). */
export function useWeeklyMetrics() {
  const { settings } = useSettings();
  const log = useRows("activity_log", "occurred_at", false);
  const leads = useRows("outreach_leads", "date_sent", false);
  const items = useRows("checklist_items", "sort_order");
  const completions = useRows("checklist_completions", "completed_at");
  const input: WeekInputs = {
    log: log.data ?? [],
    leads: leads.data ?? [],
    completions: completions.data ?? [],
    commitItemIds: (items.data ?? []).filter((i) => i.metric_key === "commits").map((i) => i.id),
    targets: settings.targets,
  };
  const thisWeek = ymd(weekStartOf(new Date()));
  return {
    input,
    thisWeek,
    forWeek: (weekStart: string) => weeklyMetrics(input, weekStart),
    current: weeklyMetrics(input, thisWeek),
    log: log.data ?? [],
    leads: leads.data ?? [],
    loading: log.isLoading || leads.isLoading || items.isLoading || completions.isLoading,
  };
}
