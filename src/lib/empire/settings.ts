import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { db } from "./db";
import { normalizeGithubUsername } from "./github";
import { DEFAULT_SETTINGS, seedAccount, type Settings } from "./seed";
import { useSession } from "./session";

function merge(raw: unknown): Settings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Settings>;
  const merged = {
    ...DEFAULT_SETTINGS,
    ...r,
    targets: { ...DEFAULT_SETTINGS.targets, ...(r.targets ?? {}) },
    baselines: { ...DEFAULT_SETTINGS.baselines, ...(r.baselines ?? {}) },
  };
  // Appearance values from earlier looks (mauve, purple, navy ...) read back as the current defaults.
  const look = merged.look === "glass" ? "glass" : "dusk";
  const palette =
    (["dusk", "arctic", "fjord", "ember"] as const).find((p) => p === merged.palette) ?? "dusk";
  const background = merged.background === "plain" ? "plain" : "dunes";
  // A pasted profile link was saved as the username before; read it back as the bare username.
  return {
    ...merged,
    look,
    palette,
    background,
    githubUsername: normalizeGithubUsername(String(merged.githubUsername ?? "")),
  };
}

export function useSettings() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["user_settings"],
    enabled: !!session,
    staleTime: Infinity,
    queryFn: async (): Promise<Settings> => {
      const { data, error } = await db.from("user_settings").select("settings").maybeSingle();
      if (error) throw error;
      if (data) return merge(data["settings"]);
      const created = await seedAccount();
      if (created)
        await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "user_settings" });
      return DEFAULT_SETTINGS;
    },
  });
  const settings = query.data ?? DEFAULT_SETTINGS;
  const save = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    qc.setQueryData(["user_settings"], next);
    const userId = session?.user.id;
    if (!userId) return;
    const { error } = await db
      .from("user_settings")
      .upsert(
        { user_id: userId, settings: next, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) {
      console.error("[user_settings]", error.message);
      toast.error("Settings were not saved. Try again.");
    }
  };
  return { settings, save, ready: query.isSuccess, failed: query.isError };
}
