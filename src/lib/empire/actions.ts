import { useDb, type Row } from "./db";
import { nextDueDate, ymd } from "./metrics";

export function useTaskActions() {
  const d = useDb();
  return {
    complete: async (t: Row<"tasks">) => {
      const today = ymd(new Date());
      const res = await d.update("tasks", t.id, {
        status: "done",
        completed_at: new Date().toISOString(),
      });
      if (!res) return;
      await d.insert("activity_log", {
        kind: "task",
        title: t.title,
        category: t.category,
        minutes: t.minutes,
        ref_id: t.id,
        occurred_on: today,
      });
      const next = nextDueDate(t.due_date, t.recurrence_rule, today);
      if (next) {
        await d.insert("tasks", {
          title: t.title,
          description: t.description,
          priority: t.priority,
          category: t.category,
          due_date: next,
          recurrence_rule: t.recurrence_rule,
          minutes: t.minutes,
          project_id: t.project_id,
        });
      }
    },
    reopen: async (t: Row<"tasks">) => {
      const res = await d.update("tasks", t.id, { status: "todo", completed_at: null });
      if (res) await d.removeWhere("activity_log", { kind: "task", ref_id: t.id });
    },
  };
}

export function useChecklistActions() {
  const d = useDb();
  return {
    toggle: async (item: Row<"checklist_items">, done: boolean) => {
      const today = ymd(new Date());
      const daily = item.kind === "daily";
      if (!done) {
        if (!daily)
          await d.update("checklist_items", item.id, { completed_at: new Date().toISOString() });
        await d.insert("checklist_completions", { item_id: item.id, completed_on: today });
        await d.insert("activity_log", {
          kind: "checklist",
          title: item.title,
          category: item.kind,
          ref_id: item.id,
          occurred_on: today,
        });
      } else if (daily) {
        await d.removeWhere("checklist_completions", { item_id: item.id, completed_on: today });
        await d.removeWhere("activity_log", {
          kind: "checklist",
          ref_id: item.id,
          occurred_on: today,
        });
      } else {
        // History of earlier completions is kept; only the current state is cleared.
        await d.update("checklist_items", item.id, { completed_at: null });
      }
    },
  };
}
