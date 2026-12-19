import { useState } from "react";
import { Pencil, Plus, X } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useChecklistActions } from "@/lib/empire/actions";
import { useDb, useRows, type Row } from "@/lib/empire/db";
import { checklistItemFields } from "@/lib/empire/fields";
import { ymd } from "@/lib/empire/metrics";
import { RecordDialog } from "./RecordDialog";
import { stamp } from "./ui";

interface Props {
  kind: string;
  parentId?: string | undefined;
  group?: string | undefined;
  detailLabel?: string;
  addPlaceholder?: string;
}

export function useChecklist(kind: string, parentId?: string, group?: string) {
  const items = useRows("checklist_items", "sort_order");
  const completions = useRows("checklist_completions", "completed_at");
  const today = ymd(new Date());
  const list = (items.data ?? []).filter(
    (i) =>
      i.kind === kind &&
      (parentId === undefined || i.parent_id === parentId) &&
      (group === undefined || i.group_label === group),
  );
  const isDone = (i: Row<"checklist_items">) =>
    kind === "daily"
      ? (completions.data ?? []).some((c) => c.item_id === i.id && c.completed_on === today)
      : i.completed_at !== null;
  const done = list.filter(isDone).length;
  return {
    list,
    isDone,
    done,
    total: list.length,
    completions: completions.data ?? [],
    loading: items.isLoading,
  };
}

export function Checklist({
  kind,
  parentId,
  group,
  detailLabel = "Notes",
  addPlaceholder = "Add item",
}: Props) {
  const { list, isDone, completions, loading } = useChecklist(kind, parentId, group);
  const { toggle } = useChecklistActions();
  const d = useDb();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<Row<"checklist_items"> | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setDraft("");
    await d.insert("checklist_items", {
      kind,
      title: title.slice(0, 200),
      parent_id: parentId ?? null,
      group_label: group ?? "",
      sort_order: list.length,
    });
  };

  return (
    <div>
      {loading ? <p className="text-xs text-muted-foreground">Loading…</p> : null}
      <ul className="divide-y">
        {list.map((item) => {
          const done = isDone(item);
          const history = completions.filter((c) => c.item_id === item.id);
          const last = history[history.length - 1];
          const id = `cl-${item.id}`;
          return (
            <li
              key={item.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 py-1.5"
            >
              <Checkbox
                id={id}
                className="mt-0.5"
                checked={done}
                onCheckedChange={() => toggle(item, done)}
              />
              <div className="min-w-0">
                <label
                  htmlFor={id}
                  className={done ? "text-sm text-muted-foreground line-through" : "text-sm"}
                >
                  {item.title}
                </label>
                {item.detail ? (
                  <p className="text-xs whitespace-pre-wrap text-muted-foreground">{item.detail}</p>
                ) : null}
                {last ? (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {done ? "done" : "last done"} {stamp(last.completed_at)}
                    {history.length > 1 ? ` · ${history.length} completions` : ""}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-0.5">
                <button
                  type="button"
                  aria-label={`Edit ${item.title}`}
                  onClick={() => setEditing(item)}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Pencil className="size-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => d.remove("checklist_items", item.id)}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <form onSubmit={add} className="mt-2 flex items-center gap-1.5">
        <Plus className="size-3.5 shrink-0 text-muted-foreground" />
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={addPlaceholder}
          aria-label={addPlaceholder}
          className="h-7 border-0 px-1 shadow-none"
        />
      </form>
      <RecordDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit checklist item"
        fields={checklistItemFields(detailLabel)}
        initial={editing ?? {}}
        onSubmit={async (v) => {
          if (editing) await d.update("checklist_items", editing.id, v);
        }}
      />
    </div>
  );
}
