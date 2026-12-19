// Pure rules for EMPIRE: dates, recurrence, progress, weekly metrics, funnel and search.
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";

export const CATEGORIES = [
  { key: "security_lab", label: "Security Lab" },
  { key: "ai_build", label: "AI Build" },
  { key: "outreach", label: "Outreach" },
  { key: "content", label: "Content" },
  { key: "study", label: "Study" },
  { key: "academics", label: "Academics" },
] as const;

export function categoryLabel(key: string): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

export const LEAD_STAGES = [
  { key: "sent", label: "Sent" },
  { key: "replied", label: "Replied" },
  { key: "call_booked", label: "Call booked" },
  { key: "proposal", label: "Proposal" },
  { key: "contract", label: "Contract" },
  { key: "closed_lost", label: "Closed lost" },
] as const;

export const ymd = (d: Date): string => format(d, "yyyy-MM-dd");
export const weekStartOf = (d: Date): Date => startOfWeek(d, { weekStartsOn: 1 });

/** Due date of the next occurrence of a recurring task, or null when it does not repeat. */
export function nextDueDate(due: string | null, rule: string, today: string): string | null {
  if (rule === "none" || rule === "") return null;
  const base = due && due > today ? parseISO(due) : parseISO(today);
  if (rule === "weekly")
    return ymd(
      addDays(due ? parseISO(due) : base, 7) > parseISO(today)
        ? addDays(due ? parseISO(due) : base, 7)
        : addDays(parseISO(today), 7),
    );
  let next = addDays(base, 1);
  if (rule === "weekdays") {
    while (next.getDay() === 0 || next.getDay() === 6) next = addDays(next, 1);
  }
  return ymd(next);
}

export interface ProgressTask {
  status: string;
  due_date: string | null;
  completed_at: string | null;
}

/** Percentage of today's tasks and daily checklist items that are complete. */
export function dayProgress(
  tasks: ProgressTask[],
  dailyItemIds: string[],
  completedDailyIds: string[],
  today: string,
): number {
  const todays = tasks.filter(
    (t) =>
      t.due_date === today ||
      (t.status === "done" && t.completed_at !== null && ymd(new Date(t.completed_at)) === today),
  );
  const total = todays.length + dailyItemIds.length;
  if (total === 0) return 0;
  const done =
    todays.filter((t) => t.status === "done").length +
    dailyItemIds.filter((id) => completedDailyIds.includes(id)).length;
  return Math.round((done / total) * 100);
}

export interface WeeklyMetric {
  key: string;
  label: string;
  actual: number;
  target: number;
}

export interface WeekInputs {
  log: { kind: string; category: string; occurred_on: string }[];
  leads: { date_sent: string }[];
  completions: { item_id: string; completed_on: string }[];
  commitItemIds: string[];
  targets: Record<string, number>;
}

export function weeklyMetrics(input: WeekInputs, weekStart: string): WeeklyMetric[] {
  const end = ymd(addDays(parseISO(weekStart), 6));
  const inWeek = (d: string) => d >= weekStart && d <= end;
  const tasksIn = (cat: string) =>
    input.log.filter((l) => l.kind === "task" && l.category === cat && inWeek(l.occurred_on))
      .length;
  const t = (k: string, fallback: number) => input.targets[k] ?? fallback;
  return [
    {
      key: "security_lab",
      label: "Rooms completed",
      actual: tasksIn("security_lab"),
      target: t("security_lab", 21),
    },
    {
      key: "outreach",
      label: "Outreach sent",
      actual: input.leads.filter((l) => inWeek(l.date_sent)).length,
      target: t("outreach", 35),
    },
    {
      key: "content",
      label: "LinkedIn posts",
      actual: tasksIn("content"),
      target: t("content", 1),
    },
    {
      key: "commits",
      label: "Commit days",
      actual: new Set(
        input.completions
          .filter((c) => input.commitItemIds.includes(c.item_id) && inWeek(c.completed_on))
          .map((c) => c.completed_on),
      ).size,
      target: t("commits", 7),
    },
    {
      key: "academics",
      label: "Academic blocks",
      actual: tasksIn("academics"),
      target: t("academics", 7),
    },
  ];
}

/** The active weekly metric with the lowest share of its target reached. */
export function furthestBehind(metrics: WeeklyMetric[]): WeeklyMetric | null {
  const active = metrics.filter((m) => m.target > 0 && m.actual < m.target);
  if (active.length === 0) return null;
  return active.reduce((worst, m) =>
    m.actual / m.target < worst.actual / worst.target ? m : worst,
  );
}

/** Mid-week (Wednesday onward) an active metric still at zero needs a written cause. */
export function needsDiagnostic(
  metric: WeeklyMetric,
  today: Date,
  diagnostics: { week_start: string; metric: string }[],
): boolean {
  if (metric.target <= 0 || metric.actual > 0) return false;
  const day = today.getDay();
  const midWeek = day === 0 || day >= 3;
  if (!midWeek) return false;
  const ws = ymd(weekStartOf(today));
  return !diagnostics.some((d) => d.week_start === ws && d.metric === metric.key);
}

/** Cumulative funnel: a lead at a later stage also counts for every earlier stage. */
export function funnelCounts(
  leads: { status: string }[],
): { key: string; label: string; count: number }[] {
  const order = ["sent", "replied", "call_booked", "proposal", "contract"];
  return LEAD_STAGES.map((s) => {
    if (s.key === "closed_lost") {
      return { ...s, count: leads.filter((l) => l.status === "closed_lost").length };
    }
    const idx = order.indexOf(s.key);
    const count = leads.filter((l) =>
      s.key === "sent" ? true : order.indexOf(l.status) >= idx,
    ).length;
    return { ...s, count };
  });
}

export function sprintInfo(start: string, end: string, today: string) {
  const total = Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(start)));
  const elapsed = Math.min(
    total,
    Math.max(0, differenceInCalendarDays(parseISO(today), parseISO(start))),
  );
  const remaining = Math.max(0, differenceInCalendarDays(parseISO(end), parseISO(today)));
  return {
    total,
    elapsed,
    remaining,
    started: today >= start,
    untilStart: Math.max(0, differenceInCalendarDays(parseISO(start), parseISO(today))),
    percent: Math.round((elapsed / total) * 100),
  };
}

/** URL-like input goes straight to the site; anything else becomes a Google search. */
export function resolveSearch(input: string): { kind: "url" | "search"; href: string } | null {
  const q = input.trim();
  if (q === "") return null;
  if (!/\s/.test(q)) {
    if (/^https?:\/\//i.test(q)) return { kind: "url", href: q };
    if (/^(localhost(:\d+)?|[\w-]+(\.[\w-]+)*\.[a-z]{2,})(:\d+)?(\/\S*)?$/i.test(q)) {
      return { kind: "url", href: `https://${q}` };
    }
  }
  return { kind: "search", href: `https://www.google.com/search?q=${encodeURIComponent(q)}` };
}
