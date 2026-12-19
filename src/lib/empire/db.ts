import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useSession } from "./session";

export type TableName = keyof Database["public"]["Tables"];
export type Row<T extends TableName> = Database["public"]["Tables"][T]["Row"];
export type Values = Record<string, unknown>;

// Loosely typed handle so one helper can serve every table.
export const db = supabase as unknown as SupabaseClient;

export function useRows<T extends TableName>(table: T, orderBy = "created_at", ascending = true) {
  const { data: session } = useSession();
  return useQuery({
    queryKey: [table],
    enabled: !!session,
    queryFn: async (): Promise<Row<T>[]> => {
      const { data, error } = await db
        .from(table)
        .select("*")
        .order(orderBy, { ascending })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as Row<T>[];
    },
  });
}

export function useDb() {
  const qc = useQueryClient();
  const finish = async <R>(
    table: TableName,
    res: { data: R | null; error: { message: string } | null },
  ) => {
    if (res.error) {
      console.error(`[${table}]`, res.error.message);
      toast.error("That change was not saved. Check your connection and try again.");
      return null;
    }
    await qc.invalidateQueries({ queryKey: [table] });
    return res.data;
  };
  return {
    insert: async (table: TableName, values: Values | Values[]) =>
      finish(table, await db.from(table).insert(values).select()) as Promise<Values[] | null>,
    update: async (table: TableName, id: string, patch: Values) =>
      finish(table, await db.from(table).update(patch).eq("id", id).select()) as Promise<
        Values[] | null
      >,
    remove: async (table: TableName, id: string) =>
      finish(table, await db.from(table).delete().eq("id", id).select()),
    removeWhere: async (table: TableName, match: Record<string, string>) =>
      finish(table, await db.from(table).delete().match(match).select()),
  };
}
