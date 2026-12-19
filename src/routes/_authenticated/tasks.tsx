import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { NotebookText, Pencil, Plus, Repeat, Trash2 } from "lucide-react";

import { useQuickActions } from "@/components/empire/AppShell";
import { Checklist } from "@/components/empire/Checklist";
import { Bar, day, Empty, PageHeader, Panel, Tag } from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTaskActions } from "@/lib/empire/actions";
import { useDb, useRows, type Row } from "@/lib/empire/db";
import { PRIORITIES } from "@/lib/empire/fields";
import { pageHead } from "@/lib/empire/head";
import { CATEGORIES, categoryLabel, ymd } from "@/lib/empire/metrics";
import { useSettings } from "@/lib/empire/settings";
import { useWeeklyMetrics } from "@/lib/empire/useMetrics";
import { cn } from "@/lib/utils";

const VIEWS = ["all", "today", "upcoming", "completed"] as const;
type View = (typeof VIEWS)[number];

export const Route = createFileRoute("/_authenticated/tasks")({
  validateSearch: (s: Record<string, unknown>): { view?: View } => {
    const v = s["view"];
    return VIEWS.includes(v as View) ? { view: v as View } : {};
  },
  head: () => pageHead("Tasks", "Task management and weekly quotas."),
  component: TasksPage,
});

const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

function TasksPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view: View = search.view ?? "all";
  const tasks = useRows("tasks");
  const { openTask } = useQuickActions();
  const { complete, reopen } = useTaskActions();
  const d = useDb();
  const { settings } = useSettings();
  const week = useWeeklyMetrics();
  const [category, setCategory] = useState("all");
  const [priority, setPriority] = useState("all");
  const [sort, setSort] = useState("due");
  const [draft, setDraft] = useState("");
  const today = ymd(new Date());

  const weekEnd = week.thisWeek;
  const quota = CATEGORIES.map((c) => {
    const actual =
      c.key === "outreach"
        ? (week.current.find((m) => m.key === "outreach")?.actual ?? 0)
        : week.log.filter(
            (l) => l.kind === "task" && l.category === c.key && l.occurred_on >= weekEnd,
          ).length;
    return { ...c, actual, target: settings.targets[c.key] ?? 0 };
  });

  const all = tasks.data ?? [];
  const rows = all
    .filter((t) => {
      if (view === "completed") return t.status === "done";
      if (t.status === "done")
        return (
          view === "today" && t.completed_at !== null && ymd(new Date(t.completed_at)) === today
        );
      if (view === "today") return t.due_date !== null && t.due_date <= today;
      if (view === "upcoming") return t.due_date !== null && t.due_date > today;
      return true;
    })
    .filter(
      (t) =>
        (category === "all" || t.category === category) &&
        (priority === "all" || t.priority === priority),
    )
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "done" ? 1 : -1;
      if (view === "completed") return (b.completed_at ?? "").localeCompare(a.completed_at ?? "");
      if (sort === "priority")
        return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
      if (sort === "created") return b.created_at.localeCompare(a.created_at);
      return (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
    });

  const counts: Record<View, number> = {
    all: all.filter((t) => t.status !== "done").length,
    today: all.filter((t) => t.status !== "done" && t.due_date !== null && t.due_date <= today)
      .length,
    upcoming: all.filter((t) => t.status !== "done" && t.due_date !== null && t.due_date > today)
      .length,
    completed: all.filter((t) => t.status === "done").length,
  };

  const quickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setDraft("");
    await d.insert("tasks", {
      title: title.slice(0, 200),
      category: category === "all" ? "security_lab" : category,
      due_date: today,
    });
  };

  return (
    <div>
      <PageHeader
        title="Tasks"
        purpose="Task management and weekly quotas"
        page="tasks"
        actions={
          <Button size="sm" onClick={() => openTask()}>
            <Plus /> New task
          </Button>
        }
      />

      <section
        aria-label="Weekly quota"
        className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-3xl border bg-card glow-soft px-3 py-2.5 md:grid-cols-3 xl:grid-cols-6"
      >
        {quota.map((q) => (
          <div key={q.key}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate text-muted-foreground">{q.label}</span>
              <span className="font-mono">
                {q.actual}/{q.target}
              </span>
            </div>
            <Bar
              value={q.actual}
              max={q.target}
              tone={q.target > 0 && q.actual >= q.target ? "success" : "primary"}
            />
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Task views" className="flex flex-wrap gap-2">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  role="tab"
                  type="button"
                  aria-selected={view === v}
                  onClick={() => navigate({ to: ".", search: v === "all" ? {} : { view: v } })}
                  className={cn(
                    "h-8 rounded-full px-4 text-xs capitalize transition-colors",
                    view === v
                      ? "brand-fill font-medium"
                      : "pill-dark text-muted-foreground hover:text-foreground",
                  )}
                >
                  {v === "all" ? "All tasks" : v}{" "}
                  <span className="font-mono text-[11px] text-muted-foreground">{counts[v]}</span>
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-8 w-36 text-xs" aria-label="Filter by category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.key} value={c.key}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-8 w-32 text-xs" aria-label="Filter by priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All priorities</SelectItem>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p.key} value={p.key}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="h-8 w-36 text-xs" aria-label="Sort tasks">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="due">Sort: due date</SelectItem>
                  <SelectItem value="priority">Sort: priority</SelectItem>
                  <SelectItem value="created">Sort: newest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-3xl border bg-card glow-soft">
            <form onSubmit={quickAdd} className="flex items-center gap-2 border-b px-3 py-1.5">
              <Plus className="size-4 shrink-0 text-muted-foreground" />
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Quick add a task for today, then press Enter"
                aria-label="Quick add task"
                className="h-8 border-0 px-0 shadow-none"
              />
            </form>
            {tasks.isError ? (
              <Empty>Tasks could not be loaded. Reload the page to try again.</Empty>
            ) : tasks.isLoading ? (
              <Empty>Loading…</Empty>
            ) : rows.length === 0 ? (
              <Empty>
                {view === "completed" ? "No completed tasks yet." : "No tasks in this view."}
              </Empty>
            ) : (
              <ul className="divide-y">
                {rows.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    today={today}
                    onToggle={() => (t.status === "done" ? reopen(t) : complete(t))}
                    onEdit={() => openTask(t)}
                    onDelete={() => d.remove("tasks", t.id)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>

        <Panel title="Daily checklist" className="self-start">
          <Checklist kind="daily" addPlaceholder="Add daily item" />
        </Panel>
      </div>
    </div>
  );
}

function TaskRow({
  task: t,
  today,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: Row<"tasks">;
  today: string;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const done = t.status === "done";
  const overdue = !done && t.due_date !== null && t.due_date < today;
  return (
    <li
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-l-2 px-3 py-1.5 transition-colors hover:bg-hover/50",
        overdue ? "border-l-destructive bg-destructive/5" : "border-l-transparent",
        done && "opacity-70",
      )}
    >
      <Checkbox
        checked={done}
        onCheckedChange={onToggle}
        aria-label={`${done ? "Reopen" : "Complete"} ${t.title}`}
      />
      <div className="min-w-0">
        <p
          className={cn(
            "flex items-center gap-1.5 truncate text-sm",
            done && "text-muted-foreground line-through",
          )}
        >
          <span className="truncate">{t.title}</span>
          {t.recurrence_rule !== "none" ? (
            <Repeat className="size-3 shrink-0 text-muted-foreground" aria-label="Repeats" />
          ) : null}
          {t.notes ? (
            <NotebookText
              className="size-3 shrink-0 text-muted-foreground"
              aria-label="Has notes"
            />
          ) : null}
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <Tag>{categoryLabel(t.category)}</Tag>
          {t.priority === "high" ? (
            <Tag tone="warning">high</Tag>
          ) : t.priority === "low" ? (
            <Tag>low</Tag>
          ) : null}
          {t.due_date ? (
            <span className={cn("font-mono", overdue && "font-medium text-destructive")}>
              {overdue ? "overdue · " : ""}
              {t.due_date === today ? "today" : day(t.due_date)}
            </span>
          ) : null}
          {done && t.completed_at ? (
            <span className="font-mono">done {day(ymd(new Date(t.completed_at)))}</span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 gap-0.5">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${t.title}`}
          className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${t.title}`}
          className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </li>
  );
}
