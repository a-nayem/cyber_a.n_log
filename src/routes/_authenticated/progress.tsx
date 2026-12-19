import { createFileRoute } from "@tanstack/react-router";
import { addDays, format, parseISO } from "date-fns";

import { useQuickActions } from "@/components/empire/AppShell";
import { Checklist, useChecklist } from "@/components/empire/Checklist";
import { CrudSection } from "@/components/empire/CrudSection";
import { Bar, day, Empty, PageHeader, Panel, SourceTag, Tag } from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { useDb, useRows } from "@/lib/empire/db";
import { leadFields } from "@/lib/empire/fields";
import { useGithub, type GhRepo, type GhUser } from "@/lib/empire/github";
import { pageHead } from "@/lib/empire/head";
import { funnelCounts, LEAD_STAGES, sprintInfo, weekStartOf, ymd } from "@/lib/empire/metrics";
import { useSettings } from "@/lib/empire/settings";
import { useWeeklyMetrics } from "@/lib/empire/useMetrics";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/progress")({
  head: () =>
    pageHead(
      "Progress",
      "Historical productivity, weekly targets, sprint timeline and the outreach funnel.",
    ),
  component: ProgressPage,
});

const PHASES = ["Phase 1", "Phase 2", "Phase 3"];

function ProofRow({ id, name }: { id: string; name: string }) {
  const { done, total } = useChecklist("project_proof", id);
  return (
    <li className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="truncate">{name}</span>
      <Bar value={done} max={total} tone={total > 0 && done === total ? "success" : "primary"} />
      <span className="font-mono text-xs text-muted-foreground">
        {done}/{total}
      </span>
    </li>
  );
}

function PhaseCount({ phase }: { phase: string }) {
  const { done, total } = useChecklist("phase", undefined, phase);
  return (
    <span className="font-mono text-[11px] text-muted-foreground">
      {done}/{total}
    </span>
  );
}

function ProgressPage() {
  const { settings } = useSettings();
  const week = useWeeklyMetrics();
  const projects = useRows("projects", "sort_order");
  const diagnostics = useRows("weekly_diagnostics", "created_at", false);
  const d = useDb();
  const { openLead } = useQuickActions();
  const u = settings.githubUsername;
  const profile = useGithub<GhUser>(
    u ? `/users/${encodeURIComponent(u)}` : null,
    settings.githubRefreshMinutes,
  );
  const repos = useGithub<GhRepo[]>(
    u ? `/users/${encodeURIComponent(u)}/repos?per_page=100&sort=pushed` : null,
    settings.githubRefreshMinutes,
  );

  const now = new Date();
  const today = ymd(now);
  const days = Array.from({ length: 30 }, (_, i) => ymd(addDays(now, i - 29)));
  const perDay = new Map<string, number>();
  for (const l of week.log) perDay.set(l.occurred_on, (perDay.get(l.occurred_on) ?? 0) + 1);
  const max = Math.max(1, ...days.map((x) => perDay.get(x) ?? 0));

  const weeks = [3, 2, 1, 0].map((n) => ymd(addDays(weekStartOf(now), -7 * n)));
  const byWeek = weeks.map((w) => week.forWeek(w));
  const current = byWeek[3] ?? [];

  const sprint = sprintInfo(settings.sprintStart, settings.sprintEnd, today);
  const funnel = funnelCounts(week.leads);
  const sent = funnel[0]?.count ?? 0;

  const hours = weeks.map((w) => {
    const end = ymd(addDays(parseISO(w), 6));
    const inWeek = week.log.filter(
      (l) => l.occurred_on >= w && l.occurred_on <= end && l.minutes !== null,
    );
    const sum = (rows: typeof inWeek) =>
      Math.round((rows.reduce((n, r) => n + (r.minutes ?? 0), 0) / 60) * 10) / 10;
    return {
      w,
      academic: sum(inWeek.filter((l) => l.category === "academics")),
      roadmap: sum(inWeek.filter((l) => l.category !== "academics")),
    };
  });
  const maxHours = Math.max(1, ...hours.flatMap((h) => [h.academic, h.roadmap]));
  const stars = repos.data ? repos.data.reduce((n, r) => n + r.stargazers_count, 0) : null;

  return (
    <div>
      <PageHeader
        title="Progress"
        purpose="Historical productivity and measurable outcomes, built from recorded history"
        page="progress"
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Activity — last 30 days"
          aside={
            <span className="text-[11px] text-muted-foreground">
              completed tasks, checklist items, outreach and experiments
            </span>
          }
        >
          <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
            {days.map((x) => {
              const n = perDay.get(x) ?? 0;
              const level = n === 0 ? 0 : Math.ceil((n / max) * 4);
              return (
                <div
                  key={x}
                  title={`${day(x)}: ${n} recorded`}
                  aria-label={`${day(x)}: ${n} recorded`}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-sm font-mono text-[10px]",
                    [
                      "bg-muted text-muted-foreground",
                      "bg-primary/25",
                      "bg-primary/45",
                      "bg-primary/70",
                      "bg-primary text-primary-foreground",
                    ][level],
                    x === today && "ring-1 ring-foreground/50",
                  )}
                >
                  {format(parseISO(x), "d")}
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel
          title="Sprint timeline"
          aside={
            <span className="font-mono text-[11px] text-muted-foreground">
              {day(settings.sprintStart)} → {day(settings.sprintEnd)}
            </span>
          }
        >
          <div className="relative mt-1 h-2 rounded-full bg-border">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${sprint.percent}%` }}
            />
            {[33.3, 66.6].map((p) => (
              <span
                key={p}
                className="absolute top-[-3px] h-3.5 w-px bg-foreground/50"
                style={{ left: `${p}%` }}
                aria-hidden
              />
            ))}
          </div>
          <div className="mt-1 grid grid-cols-3 text-[11px] text-muted-foreground">
            {PHASES.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </div>
          <p className="mt-2 text-sm">
            {sprint.started ? (
              <>
                Day <span className="font-mono">{sprint.elapsed}</span> of{" "}
                <span className="font-mono">{sprint.total}</span> ·{" "}
                <span className="font-mono">{sprint.remaining}</span> days remaining
              </>
            ) : (
              <>
                Sprint starts in <span className="font-mono">{sprint.untilStart}</span> days
              </>
            )}
          </p>
        </Panel>

        <Panel title="Weekly performance against targets" className="xl:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 pr-3 font-medium">Metric</th>
                  {weeks.map((w, i) => (
                    <th key={w} className="px-2 py-1 text-right font-mono font-medium">
                      {i === 3 ? "this week" : format(parseISO(w), "d MMM")}
                    </th>
                  ))}
                  <th className="px-2 py-1 text-right font-medium">Target</th>
                  <th className="w-1/4 py-1 pl-3 font-medium">This week</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {current.map((m, mi) => (
                  <tr key={m.key}>
                    <td className="py-1.5 pr-3">
                      {m.label}
                      {m.key === "commits" ? (
                        <>
                          {" "}
                          <Tag>daily checklist</Tag>
                        </>
                      ) : null}
                    </td>
                    {byWeek.map((wk, i) => (
                      <td key={weeks[i]} className="px-2 py-1.5 text-right font-mono">
                        {wk[mi]?.actual ?? 0}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">
                      {m.target}
                    </td>
                    <td className="py-1.5 pl-3">
                      <Bar
                        value={m.actual}
                        max={m.target}
                        tone={m.actual >= m.target && m.target > 0 ? "success" : "primary"}
                      />
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-1.5 pr-3">
                    GitHub followers <SourceTag source="GitHub" />
                  </td>
                  <td colSpan={4} className="px-2 py-1.5 text-right font-mono">
                    {profile.data
                      ? profile.data.followers
                      : profile.isError
                        ? "unavailable"
                        : u
                          ? "…"
                          : "not connected"}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">
                    baseline {settings.baselines.followers}
                  </td>
                  <td />
                </tr>
                <tr>
                  <td className="py-1.5 pr-3">
                    GitHub stars <SourceTag source="GitHub" />
                  </td>
                  <td colSpan={4} className="px-2 py-1.5 text-right font-mono">
                    {stars ?? (repos.isError ? "unavailable" : u ? "…" : "not connected")}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">
                    baseline {settings.baselines.stars}
                  </td>
                  <td />
                </tr>
                <tr>
                  <td className="py-1.5 pr-3">Responses / contracts (all time)</td>
                  <td colSpan={4} className="px-2 py-1.5 text-right font-mono">
                    {funnel[1]?.count ?? 0} / {funnel[4]?.count ?? 0}
                  </td>
                  <td className="px-2 py-1.5 text-right text-muted-foreground">tracked</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          {(diagnostics.data ?? []).length > 0 ? (
            <div className="mt-3 border-t pt-2">
              <h3 className="mb-1 text-xs font-medium text-muted-foreground">
                Zero-week diagnostics
              </h3>
              <ul className="space-y-1 text-xs">
                {(diagnostics.data ?? []).slice(0, 5).map((x) => (
                  <li key={x.id}>
                    <span className="font-mono text-muted-foreground">
                      week of {day(x.week_start)}
                    </span>{" "}
                    · {current.find((m) => m.key === x.metric)?.label ?? x.metric}: {x.cause}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Panel>

        <Panel
          title="Outreach funnel"
          aside={
            <Button size="sm" variant="outline" className="h-7" onClick={openLead}>
              Log lead
            </Button>
          }
        >
          {sent === 0 ? (
            <Empty>No outreach logged yet. The funnel is built from the Outreach Log below.</Empty>
          ) : (
            <ul className="space-y-1.5">
              {funnel.map((s) => (
                <li
                  key={s.key}
                  className="grid grid-cols-[90px_minmax(0,1fr)_auto] items-center gap-3 text-sm"
                >
                  <span className={s.key === "closed_lost" ? "text-muted-foreground" : ""}>
                    {s.label}
                  </span>
                  <Bar
                    value={s.count}
                    max={sent}
                    tone={s.key === "closed_lost" ? "muted" : "primary"}
                  />
                  <span className="w-16 text-right font-mono text-xs">
                    {s.count} · {Math.round((s.count / sent) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Academic versus roadmap hours"
          aside={
            <span className="text-[11px] text-muted-foreground">
              from time recorded on completed tasks
            </span>
          }
        >
          {hours.every((h) => h.academic === 0 && h.roadmap === 0) ? (
            <Empty>No time recorded yet. Add “time spent” to a task before completing it.</Empty>
          ) : (
            <ul className="space-y-2">
              {hours.map((h, i) => (
                <li
                  key={h.w}
                  className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-center gap-3 text-xs"
                >
                  <span className="font-mono text-muted-foreground">
                    {i === 3 ? "this week" : format(parseISO(h.w), "d MMM")}
                  </span>
                  <div className="space-y-1">
                    <Bar value={h.roadmap} max={maxHours} />
                    <Bar value={h.academic} max={maxHours} />
                  </div>
                  <span className="font-mono">
                    {h.roadmap}h roadmap · {h.academic}h academic
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Outreach Log" className="xl:col-span-2">
          <CrudSection
            table="outreach_leads"
            noun="lead"
            fields={leadFields}
            orderBy="date_sent"
            defaults={{ status: "sent", channel: "LinkedIn" }}
            empty="No leads logged yet."
            onCreated={async (row) => {
              await d.insert("activity_log", {
                kind: "lead",
                title: `Outreach to ${String(row["name"])}`,
                category: "outreach",
                ref_id: row["id"],
                occurred_on: row["date_sent"],
              });
            }}
            columns={[
              { key: "date_sent", label: "Sent", mono: true },
              { key: "name", label: "Name" },
              { key: "company", label: "Company" },
              { key: "channel", label: "Channel" },
              {
                key: "status",
                label: "Status",
                render: (r) => (
                  <Tag
                    tone={
                      r["status"] === "contract"
                        ? "success"
                        : r["status"] === "closed_lost"
                          ? "muted"
                          : "primary"
                    }
                  >
                    {LEAD_STAGES.find((s) => s.key === r["status"])?.label ?? String(r["status"])}
                  </Tag>
                ),
              },
              { key: "notes", label: "Notes", wide: true },
            ]}
          />
        </Panel>

        <Panel title="Project proof completion">
          {(projects.data ?? []).length === 0 ? (
            <Empty>No projects yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {(projects.data ?? []).map((p) => (
                <ProofRow key={p.id} id={p.id} name={p.name} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Phase milestones">
          <div className="space-y-3">
            {PHASES.map((p) => (
              <div key={p}>
                <h3 className="flex items-center justify-between text-xs font-medium">
                  {p} <PhaseCount phase={p} />
                </h3>
                <Checklist
                  kind="phase"
                  group={p}
                  addPlaceholder={`Add ${p} milestone`}
                  detailLabel="Details"
                />
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
