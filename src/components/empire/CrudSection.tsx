import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useDb, useRows, type TableName, type Values } from "@/lib/empire/db";
import type { Field } from "@/lib/empire/fields";
import { ymd } from "@/lib/empire/metrics";
import { RecordDialog } from "./RecordDialog";
import { Empty } from "./ui";

type AnyRow = Values & { id: string };

export interface Column {
  key: string;
  label: string;
  mono?: boolean;
  wide?: boolean;
  render?: (row: AnyRow) => ReactNode;
}

interface Props {
  table: TableName;
  noun: string;
  fields: Field[];
  columns: Column[];
  filter?: (row: AnyRow) => boolean;
  defaults?: Values;
  empty: string;
  orderBy?: string;
  ascending?: boolean;
  toolbar?: ReactNode;
  onCreated?: (row: Values) => Promise<void> | void;
}

/** A compact table with add, edit and delete for one kind of record. */
export function CrudSection({
  table,
  noun,
  fields,
  columns,
  filter,
  defaults,
  empty,
  orderBy = "created_at",
  ascending = false,
  toolbar,
  onCreated,
}: Props) {
  const query = useRows(table, orderBy, ascending);
  const d = useDb();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const rows = ((query.data ?? []) as AnyRow[]).filter((r) => (filter ? filter(r) : true));
  const dateDefaults: Values = {};
  for (const f of fields)
    if (f.type === "date" && f.required) dateDefaults[f.name] = ymd(new Date());

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{rows.length}</span>{" "}
          {rows.length === 1 ? "record" : "records"}
          {toolbar}
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus /> Add {noun}
        </Button>
      </div>
      {query.isError ? (
        <Empty>This list could not be loaded. Reload the page to try again.</Empty>
      ) : query.isLoading ? (
        <Empty>Loading…</Empty>
      ) : rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/8 bg-field/60">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-white/5 text-left text-xs text-muted-foreground">
                {columns.map((c) => (
                  <th key={c.key} className="px-3 py-1.5 font-medium whitespace-nowrap">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onClick={() => {
                    setEditing(r);
                    setOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setEditing(r);
                      setOpen(true);
                    }
                  }}
                  className="cursor-pointer hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-hidden"
                >
                  {columns.map((c) => {
                    const v = r[c.key];
                    return (
                      <td
                        key={c.key}
                        className={`px-3 py-1.5 align-top ${c.mono ? "font-mono text-xs" : ""} ${c.wide ? "max-w-md" : "whitespace-nowrap"}`}
                      >
                        {c.render ? (
                          c.render(r)
                        ) : v === null || v === undefined || v === "" ? (
                          <span className="text-muted-foreground">–</span>
                        ) : (
                          <span className={c.wide ? "line-clamp-2" : ""}>{String(v)}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <RecordDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? `Edit ${noun}` : `Add ${noun}`}
        fields={fields}
        initial={editing ?? { ...dateDefaults, ...defaults }}
        onSubmit={async (v) => {
          if (editing) await d.update(table, editing.id, v);
          else {
            const res = await d.insert(table, { ...defaults, ...v });
            const created = res?.[0];
            if (created && onCreated) await onCreated(created);
          }
        }}
        onDelete={editing ? async () => void (await d.remove(table, editing.id)) : undefined}
      />
    </div>
  );
}
