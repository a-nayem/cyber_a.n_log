import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { ArcGauge } from "@/components/empire/ArcGauge";
import { GlobalSearch, useQuickActions } from "@/components/empire/AppShell";
import { UpcomingEvents } from "@/components/empire/integrations";
import { useChecklist } from "@/components/empire/Checklist";
import {
  Activity,
  CalendarDays,
  Gauge,
  Github,
  SquareCheck,
  Send,
  Terminal,
  Zap,
} from "lucide-react";

import {
  Empty,
  Panel,
  PinStrip,
  SourceTag,
  StatCard,
  stamp,
  Tag,
  useGlass,
} from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDb, useRows } from "@/lib/empire/db";
import { describeEvent, useGithub, type GhEvent } from "@/lib/empire/github";
import { pageHead } from "@/lib/empire/head";
import {
  dayProgress,
  furthestBehind,
  needsDiagnostic,
  sprintInfo,
  ymd,
  type WeeklyMetric,
} from "@/lib/empire/metrics";
import { useSession } from "@/lib/empire/session";
import { useSettings } from "@/lib/empire/settings";
import { useWeeklyMetrics } from "@/lib/empire/useMetrics";

export const Route = createFileRoute("/_authenticated/")({
  head: () =>
    pageHead(
      "Home",
      "Daily command centre: this week's numbers, today's progress and what to focus on.",
    ),
  component: HomePage,
});

function ProgressCircle({ percent }: { percent: number }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 180 180" className="size-44" role="img" aria-label={`${percent}%`}>
      <circle cx="90" cy="90" r={r} fill="none" strokeWidth="10" className="stroke-border" />
      <circle
        cx="90"
        cy="90"
        r={r}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        className="stroke-primary"
        strokeDasharray={c}
        strokeDashoffset={c - (c * percent) / 100}
        transform="rotate(-90 90 90)"
      />
      <text
        x="90"
        y="90"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground font-mono text-4xl font-medium"
      >
        {percent}%
      </text>
    </svg>
  );
}

const ACTIONS: Record<string, (n: number) => string> = {
  security_lab: (n) => `Complete ${n} room${n === 1 ? "" : "s"} today.`,
  outreach: (n) => `Send and log ${n} outreach message${n === 1 ? "" : "s"} today.`,
  content: () => "Publish this week's LinkedIn post and complete its Content task.",
  commits: () => "Push a commit today and tick it on the daily checklist.",
  academics: () => "Finish one academic study block today.",
};

function Focus({ metrics, started }: { metrics: WeeklyMetric[]; started: boolean }) {
  const { openTask, openLead } = useQuickActions();
  const diagnostics = useRows("weekly_diagnostics");
  const d = useDb();
  const [cause, setCause] = useState("");
  const now = new Date();
  const behind = furthestBehind(metrics);
  const daysLeft = now.getDay() === 0 ? 1 : 8 - now.getDay();
  const zero =
    diagnostics.isSuccess && started
      ? metrics.find((m) => needsDiagnostic(m, now, diagnostics.data))
      : undefined;
  const { thisWeek } = useWeeklyMetrics();

  if (!behind) return <Empty>Every weekly target is met.</Empty>;
  const perDay = Math.ceil((behind.target - behind.actual) / daysLeft);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground">Furthest behind this week</p>
        <p className="mt-0.5 text-sm font-medium">
          {behind.label}: <span className="font-mono">{behind.actual}</span> of{" "}
          <span className="font-mono">{behind.target}</span>
        </p>
        <p className="mt-1 text-sm">
          {(ACTIONS[behind.key] ?? (() => "Work on this metric today."))(perDay)}
        </p>
        <div className="mt-2">
          {behind.key === "outreach" ? (
            <Button size="sm" onClick={openLead}>
              Log outreach lead
            </Button>
          ) : behind.key === "commits" ? (
            <Button asChild size="sm">
              <Link to="/tasks">Open daily checklist</Link>
            </Button>
          ) : (
            <Button size="sm" onClick={() => openTask({ category: behind.key })}>
              Add task
            </Button>
          )}
        </div>
      </div>
      {zero ? (
        <form
          className="space-y-2 border-t pt-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (cause.trim().length < 3) return;
            await d.insert("weekly_diagnostics", {
              week_start: thisWeek,
              metric: zero.key,
              cause: cause.trim().slice(0, 1000),
            });
            setCause("");
          }}
        >
          <label htmlFor="diag" className="block text-sm">
            <Tag tone="warning">diagnostic</Tag> {zero.label} is still at zero mid-week. What caused
            it?
          </label>
          <Textarea
            id="diag"
            rows={2}
            value={cause}
            onChange={(e) => setCause(e.target.value)}
            placeholder="Write the cause in one or two sentences"
          />
          <Button type="submit" size="sm" variant="outline">
            Save cause
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function HomePage() {
  const { settings } = useSettings();
  const glass = useGlass();
  const { data: session } = useSession();
  const tasks = useRows("tasks");
  const daily = useChecklist("daily");
  const week = useWeeklyMetrics();
  const events = useGithub<GhEvent[]>(
    settings.githubUsername
      ? `/users/${encodeURIComponent(settings.githubUsername)}/events/public?per_page=15`
      : null,
    settings.githubRefreshMinutes,
  );

  const today = ymd(new Date());
  const percent = dayProgress(
    tasks.data ?? [],
    daily.list.map((i) => i.id),
    daily.list.filter(daily.isDone).map((i) => i.id),
    today,
  );
  const rooms = week.current.find((m) => m.key === "security_lab");
  const outreach = week.current.find((m) => m.key === "outreach");
  const behind = furthestBehind(week.current);
  const sprint = sprintInfo(settings.sprintStart, settings.sprintEnd, today);
  const name = session?.user.name?.split(" ")[0];

  const activity = [
    ...week.log.slice(0, 12).map((l) => ({
      key: l.id,
      at: l.occurred_at,
      text: l.title,
      source: "EMPIRE" as const,
      sub: l.kind,
    })),
    ...(events.data ?? []).map((e) => ({
      key: `gh-${e.id}`,
      at: e.created_at,
      text: describeEvent(e),
      source: "GitHub" as const,
      sub: e.repo.name,
    })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 8);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
        <h1 className="truncate text-[28px] leading-8 font-normal tracking-tight">
          {settings.greeting}
          {name ? (
            <>
              , <span className="text-primary">{name}</span>
            </>
          ) : null}
        </h1>
        <GlobalSearch large />
      </div>
      <PinStrip page="home" />

      {glass ? (
        <Panel title="Overview" icon={Gauge}>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard
              icon={Terminal}
              label="Rooms completed this week"
              value={rooms?.actual ?? 0}
              of={rooms?.target ?? 21}
              {...(behind?.key === "security_lab" ? { flag: "Furthest behind" } : {})}
            />
            <StatCard
              icon={Send}
              label="Outreach sent this week"
              value={outreach?.actual ?? 0}
              of={outreach?.target ?? 35}
              {...(behind?.key === "outreach" ? { flag: "Furthest behind" } : {})}
            />
            <StatCard
              icon={CalendarDays}
              label="Days remaining in the sprint"
              value={sprint.remaining}
              {...(sprint.started
                ? {}
                : {
                    note: `Sprint starts in ${sprint.untilStart} day${sprint.untilStart === 1 ? "" : "s"}`,
                  })}
            />
            <div className="flex min-h-40 flex-col justify-between gap-2 rounded-3xl border bg-tile p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-muted-foreground">Today&apos;s progress</p>
                <Gauge className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
              </div>
              <div className="flex justify-center">
                <ArcGauge percent={percent} />
              </div>
            </div>
          </div>
        </Panel>
      ) : (
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <StatCard
              icon={Terminal}
              label="Rooms completed this week"
              value={rooms?.actual ?? 0}
              of={rooms?.target ?? 21}
              {...(behind?.key === "security_lab" ? { flag: "Furthest behind" } : {})}
            />
            <StatCard
              icon={Send}
              label="Outreach sent this week"
              value={outreach?.actual ?? 0}
              of={outreach?.target ?? 35}
              {...(behind?.key === "outreach" ? { flag: "Furthest behind" } : {})}
            />
            <StatCard
              icon={CalendarDays}
              label="Days remaining in the sprint"
              value={sprint.remaining}
              {...(sprint.started
                ? {}
                : {
                    note: `Sprint starts in ${sprint.untilStart} day${sprint.untilStart === 1 ? "" : "s"}`,
                  })}
            />
          </div>
          <div className="flex items-center justify-center rounded-3xl border bg-card p-4">
            <ProgressCircle percent={percent} />
          </div>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Upcoming Events" icon={CalendarDays}>
          <UpcomingEvents />
        </Panel>
        <Panel title="Recent Activity" icon={Activity}>
          {activity.length === 0 ? (
            <Empty>
              {events.isError
                ? events.error.message
                : "Nothing recorded yet. Completed tasks and GitHub activity appear here."}
            </Empty>
          ) : (
            <ul className={glass ? "space-y-2" : "divide-y"}>
              {activity.map((a) => (
                <li
                  key={a.key}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 ${glass ? "rounded-2xl bg-tile px-3.5 py-3" : "py-1.5"}`}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {a.source === "GitHub" ? (
                      <Github
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    ) : (
                      <SquareCheck
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm">{a.text}</p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {a.sub}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    {a.source === "GitHub" ? (
                      <SourceTag source="GitHub" />
                    ) : (
                      <Tag>
                        <span className="font-mono text-[10px] tracking-wide uppercase">
                          Local data
                        </span>
                      </Tag>
                    )}
                    <p className="font-mono text-[11px] text-muted-foreground">{stamp(a.at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {events.isError && activity.length > 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">GitHub: {events.error.message}</p>
          ) : null}
        </Panel>
        <Panel
          title="Focus for Today"
          icon={Zap}
          className={glass ? "" : "border-l-2 border-l-primary"}
        >
          {week.loading ? (
            <Empty>Loading…</Empty>
          ) : (
            <Focus metrics={week.current} started={sprint.started} />
          )}
        </Panel>
      </div>
    </div>
  );
}
