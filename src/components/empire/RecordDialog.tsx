import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Field } from "@/lib/empire/fields";
import type { Values } from "@/lib/empire/db";

const EMPTY = "__none__";

function toForm(fields: Field[], initial: Values): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = initial[f.name];
    out[f.name] =
      v === null || v === undefined
        ? f.type === "select"
          ? (f.options?.[0]?.value ?? "")
          : ""
        : String(v);
  }
  return out;
}

function fromForm(fields: Field[], form: Record<string, string>): Values | string {
  const out: Values = {};
  for (const f of fields) {
    const raw = (form[f.name] ?? "").trim();
    if (f.required && raw === "") return `${f.label} is required.`;
    if (f.type === "number") {
      if (raw === "") out[f.name] = null;
      else if (!Number.isFinite(Number(raw))) return `${f.label} must be a number.`;
      else out[f.name] = Number(raw);
    } else if (f.type === "date") out[f.name] = raw === "" ? null : raw;
    else if (f.type === "bool") out[f.name] = raw === "true";
    else if (f.type === "url") {
      if (raw !== "" && !/^https?:\/\/\S+$/i.test(raw))
        return `${f.label} must start with http:// or https://`;
      out[f.name] = raw;
    } else if (f.type === "select" && f.name.endsWith("_id")) out[f.name] = raw === "" ? null : raw;
    else out[f.name] = raw.slice(0, 5000);
  }
  return out;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  fields: Field[];
  initial: Values;
  onSubmit: (values: Values) => Promise<void> | void;
  onDelete?: (() => Promise<void> | void) | undefined;
}

export function RecordDialog({
  open,
  onOpenChange,
  title,
  fields,
  initial,
  onSubmit,
  onDelete,
}: Props) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(toForm(fields, initial));
      setError("");
    }
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: string, value: string) => setForm((f) => ({ ...f, [name]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = fromForm(fields, form);
    if (typeof values === "string") {
      setError(values);
      return;
    }
    setBusy(true);
    await onSubmit(values);
    setBusy(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-3">
          {fields.map((f) => {
            const id = `f-${f.name}`;
            const value = form[f.name] ?? "";
            return (
              <div key={f.name} className={f.half ? "col-span-2 sm:col-span-1" : "col-span-2"}>
                {f.type === "bool" ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Checkbox
                      id={id}
                      checked={value === "true"}
                      onCheckedChange={(c) => set(f.name, c === true ? "true" : "false")}
                    />
                    <Label htmlFor={id}>{f.label}</Label>
                  </div>
                ) : (
                  <>
                    <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
                      {f.label}
                    </Label>
                    {f.type === "textarea" ? (
                      <Textarea
                        id={id}
                        rows={3}
                        value={value}
                        onChange={(e) => set(f.name, e.target.value)}
                      />
                    ) : f.type === "select" ? (
                      <Select
                        value={value === "" ? EMPTY : value}
                        onValueChange={(v) => set(f.name, v === EMPTY ? "" : v)}
                      >
                        <SelectTrigger id={id} className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(f.options ?? []).map((o) => (
                            <SelectItem key={o.value} value={o.value === "" ? EMPTY : o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id={id}
                        className="h-9"
                        type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                        step={f.type === "number" ? "any" : undefined}
                        inputMode={f.type === "url" ? "url" : undefined}
                        placeholder={f.placeholder}
                        value={value}
                        onChange={(e) => set(f.name, e.target.value)}
                      />
                    )}
                  </>
                )}
              </div>
            );
          })}
          {error ? <p className="col-span-2 text-sm text-destructive">{error}</p> : null}
          <DialogFooter className="col-span-2 mt-1 flex-row justify-between sm:justify-between">
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={async () => {
                  await onDelete();
                  onOpenChange(false);
                }}
              >
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Save
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
