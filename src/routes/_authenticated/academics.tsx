import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { useQuickActions } from "@/components/empire/AppShell";
import { Checklist } from "@/components/empire/Checklist";
import { RecordDialog } from "@/components/empire/RecordDialog";
import { day, Empty, PageHeader, Panel, Tag } from "@/components/empire/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useTaskActions } from "@/lib/empire/actions";
import { useDb, useRows, type Row } from "@/lib/empire/db";
import { courseFields } from "@/lib/empire/fields";
import { pageHead } from "@/lib/empire/head";
import { ymd } from "@/lib/empire/metrics";
import { ACADEMIC_ITEMS } from "@/lib/empire/seed";

export const Route = createFileRoute("/_authenticated/academics")({
  head: () =>
    pageHead("Academics", "University courses, deadlines, exams and academic checklists."),
  component: AcademicsPage,
});

function countdown(date: string | null): string {
  if (!date) return "not set";
  const n = differenceInCalendarDays(parseISO(date), parseISO(ymd(new Date())));
  return n < 0
    ? `${day(date)} · passed`
    : n === 0
      ? `${day(date)} · today`
      : `${day(date)} · in ${n} day${n === 1 ? "" : "s"}`;
}

function AcademicsPage() {
  const courses = useRows("courses", "sort_order");
  const tasks = useRows("tasks");
  const d = useDb();
  const { openTask } = useQuickActions();
  const { complete } = useTaskActions();
  const [dialog, setDialog] = useState<Row<"courses"> | "new" | null>(null);
  const [removing, setRemoving] = useState<Row<"courses"> | null>(null);
  const list = courses.data ?? [];
  const open = (tasks.data ?? [])
    .filter((t) => t.category === "academics" && t.status !== "done")
    .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));

  return (
    <div>
      <PageHeader
        title="Academics"
        purpose="University work and resources, tracked separately from the engineering roadmap"
        page="academics"
        actions={
          <Button size="sm" onClick={() => setDialog("new")}>
            <Plus /> Add course
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-3 md:grid-cols-2">
          {courses.isLoading ? (
            <Empty>Loading…</Empty>
          ) : list.length === 0 ? (
            <Empty>No courses yet. Add your first course.</Empty>
          ) : null}
          {list.map((c) => (
            <Panel
              key={c.id}
              title={c.title ? `${c.code} — ${c.title}` : c.code}
              aside={
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    aria-label={`Edit ${c.code}`}
                    onClick={() => setDialog(c)}
                    className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.code}`}
                    onClick={() => setRemoving(c)}
                    className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              }
            >
              <dl className="mb-2 space-y-1 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Next deadline</dt>
                  <dd className="text-right">
                    {c.next_deadline_title ? `${c.next_deadline_title} · ` : ""}
                    <span className="font-mono">{countdown(c.next_deadline)}</span>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{c.exam_title || "Exam"}</dt>
                  <dd className="text-right font-mono">{countdown(c.exam_date)}</dd>
                </div>
              </dl>
              {c.classroom_url ? (
                <a
                  href={c.classroom_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mb-2 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs hover:bg-accent"
                >
                  <ExternalLink className="size-3" /> Open in Classroom
                </a>
              ) : (
                <p className="mb-2">
                  <Tag>no Classroom link set</Tag>
                </p>
              )}
              <div className="border-t pt-1">
                <Checklist kind="academic" parentId={c.id} addPlaceholder="Add checklist item" />
              </div>
            </Panel>
          ))}
        </div>
        <Panel
          title="Academic tasks"
          className="self-start"
          aside={
            <Button
              size="sm"
              variant="outline"
              className="h-7"
              onClick={() => openTask({ category: "academics" })}
            >
              <Plus /> Task
            </Button>
          }
        >
          {open.length === 0 ? (
            <Empty>No open academic tasks.</Empty>
          ) : (
            <ul className="divide-y">
              {open.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <Checkbox
                    checked={false}
                    onCheckedChange={() => complete(t)}
                    aria-label={`Complete ${t.title}`}
                  />
                  <button
                    type="button"
                    onClick={() => openTask(t)}
                    className="min-w-0 flex-1 truncate text-left hover:underline"
                  >
                    {t.title}
                  </button>
                  {t.due_date ? (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {day(t.due_date)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            Completing these counts toward today's progress on Home. Google Classroom sync is not
            connected.
          </p>
        </Panel>
      </div>
      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the course and its checklist. Your weekly numbers and activity history
              are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!removing) return;
                await d.removeWhere("checklist_items", { parent_id: removing.id });
                await d.remove("courses", removing.id);
                setRemoving(null);
              }}
            >
              Delete course
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <RecordDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === "new" ? "Add course" : "Edit course"}
        fields={courseFields}
        initial={dialog && dialog !== "new" ? dialog : {}}
        onSubmit={async (v) => {
          if (dialog && dialog !== "new") {
            await d.update("courses", dialog.id, v);
            return;
          }
          const res = await d.insert("courses", { ...v, sort_order: list.length });
          const id = res?.[0]?.["id"];
          if (typeof id === "string") {
            await d.insert(
              "checklist_items",
              ACADEMIC_ITEMS.map((title, i) => ({
                kind: "academic",
                parent_id: id,
                title,
                sort_order: i,
              })),
            );
          }
        }}
        onDelete={
          dialog && dialog !== "new"
            ? async () => {
                await d.removeWhere("checklist_items", { parent_id: dialog.id });
                await d.remove("courses", dialog.id);
              }
            : undefined
        }
      />
    </div>
  );
}
