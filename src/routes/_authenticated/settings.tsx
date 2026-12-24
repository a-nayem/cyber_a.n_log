import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { NAV } from "@/components/empire/AppShell";
import { LookPicker, PalettePicker } from "@/components/empire/appearance";
import { CrudSection } from "@/components/empire/CrudSection";
import { PageHeader, Panel, Tag } from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { db } from "@/lib/empire/db";
import { PAGES, pinFields } from "@/lib/empire/fields";
import { normalizeGithubUsername, useGithub, type GhUser } from "@/lib/empire/github";
import { pageHead } from "@/lib/empire/head";
import { useIntegrationStatus } from "@/lib/empire/integrations";
import { disconnectGoogle, startGoogleConnect } from "@/lib/empire/integrations.functions";
import { useSettings } from "@/lib/empire/settings";
import type { Settings } from "@/lib/empire/seed";
import { cn } from "@/lib/utils";

const TABS = [
  ["appearance", "Appearance"],
  ["navigation", "Navigation"],
  ["pins", "Pins"],
  ["targets", "Targets"],
  ["integrations", "Integrations"],
  ["data", "Data"],
  ["personal", "Personalization"],
] as const;
type Tab = (typeof TABS)[number][0];

export const Route = createFileRoute("/_authenticated/settings")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; google?: string } => {
    const t = s["tab"];
    const g = typeof s["google"] === "string" ? s["google"] : undefined;
    return {
      ...(TABS.some(([k]) => k === t) ? { tab: t as Tab } : {}),
      ...(g ? { google: g } : {}),
    };
  },
  head: () => pageHead("Settings", "Appearance, navigation, pins, targets, integrations and data."),
  component: SettingsPage,
});

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** A setting whose control needs the full width, so the label sits above it. */
function Stacked({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="border-b py-3 last:border-b-0">
      <p className="text-sm">{label}</p>
      {hint ? (
        <p className="mb-2.5 text-xs text-muted-foreground">{hint}</p>
      ) : (
        <div className="mb-2.5" />
      )}
      {children}
    </div>
  );
}

function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger className="h-8 w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([k, l]) => (
          <SelectItem key={k} value={k}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A text or number box that saves when you leave it. */
function Saved({
  value,
  onSave,
  label,
  type = "text",
  className,
}: {
  value: string;
  onSave: (v: string) => void;
  label: string;
  type?: string;
  className?: string;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Input
      aria-label={label}
      type={type}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onSave(v)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={cn("h-8 w-44", className)}
    />
  );
}

const TARGETS: [string, string][] = [
  ["security_lab", "Rooms completed per week"],
  ["outreach", "Outreach sent per week"],
  ["content", "LinkedIn posts per week"],
  ["commits", "Commit days per week"],
  ["ai_build", "AI Build tasks per week"],
  ["study", "Study tasks per week"],
  ["academics", "Academic blocks per week"],
];

const EXPORT_TABLES = [
  "user_settings",
  "tasks",
  "projects",
  "pins",
  "checklist_items",
  "checklist_completions",
  "weekly_diagnostics",
  "activity_log",
  "experiments",
  "evaluations",
  "red_team_entries",
  "lab_items",
  "courses",
  "outreach_leads",
];

function SettingsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: Tab = search.tab ?? "appearance";
  const { settings: s, save } = useSettings();
  const [pinPage, setPinPage] = useState("all");
  const [exporting, setExporting] = useState(false);
  const profile = useGithub<GhUser>(
    s.githubUsername ? `/users/${encodeURIComponent(s.githubUsername)}` : null,
    s.githubRefreshMinutes,
  );

  const qc = useQueryClient();
  const integrations = useIntegrationStatus();
  const [busy, setBusy] = useState(false);
  const google = integrations.data?.google;

  useEffect(() => {
    if (!search.google) return;
    const messages: Record<string, string> = {
      connected: "Google connected.",
      denied: "Google access was not approved.",
      invalid: "The Google sign-in link expired. Try connecting again.",
      failed: "Google connected but the connection could not be saved. Check the server logs.",
    };
    const text = messages[search.google];
    if (text) (search.google === "connected" ? toast.success : toast.error)(text);
    void qc.invalidateQueries({ queryKey: ["integrations"] });
    void navigate({ search: { tab: "integrations" }, replace: true });
  }, [search.google, qc, navigate]);

  const connectGoogle = async () => {
    setBusy(true);
    try {
      const { url } = await startGoogleConnect();
      window.location.assign(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start Google sign-in.");
      setBusy(false);
    }
  };

  const removeGoogle = async () => {
    setBusy(true);
    try {
      await disconnectGoogle();
      await qc.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Google disconnected.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not disconnect Google.");
    } finally {
      setBusy(false);
    }
  };

  const exportAll = async () => {
    setExporting(true);
    const out: Record<string, unknown> = {
      exported_at: new Date().toISOString(),
    };
    for (const t of EXPORT_TABLES) {
      const rows: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db
          .from(t)
          .select("*")
          .order("created_at")
          .range(from, from + 999);
        if (error) {
          toast.error("The export did not finish. Try again.");
          setExporting(false);
          return;
        }
        rows.push(...(data ?? []));
        if ((data ?? []).length < 1000) break;
      }
      out[t] = rows;
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `empire-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
  };

  const num = (v: string) =>
    Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : 0;

  return (
    <div>
      <PageHeader title="Settings" purpose="Configuration and integrations" page="settings" />
      <div className="grid gap-4 md:grid-cols-[170px_minmax(0,1fr)]">
        <div
          role="tablist"
          aria-label="Settings sections"
          aria-orientation="vertical"
          className="flex gap-1.5 overflow-x-auto md:flex-col"
        >
          {TABS.map(([k, label]) => (
            <button
              key={k}
              role="tab"
              type="button"
              aria-selected={tab === k}
              onClick={() =>
                navigate({
                  to: ".",
                  search: k === "appearance" ? {} : { tab: k },
                })
              }
              className={cn(
                "h-9 rounded-md px-3 text-left text-sm whitespace-nowrap transition-colors",
                tab === k
                  ? "brand-fill font-medium"
                  : "text-muted-foreground hover:bg-hover hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="min-w-0">
          {tab === "appearance" ? (
            <Panel title="Appearance">
              <Stacked label="Theme" hint="The look of panels, corners and backgrounds">
                <LookPicker value={s.look} onChange={(look) => save({ look })} />
              </Stacked>
              <Stacked label="Colour palette" hint="Works with either theme">
                <PalettePicker value={s.palette} onChange={(palette) => save({ palette })} />
              </Stacked>
              <Field label="Background">
                <Choice
                  label="Background"
                  value={s.background}
                  onChange={(background) => save({ background })}
                  options={[
                    ["dunes", s.look === "glass" ? "Ambient glow" : "Dune contours"],
                    ["plain", "Plain"],
                  ]}
                />
              </Field>
              <Field label="Interface density">
                <Choice
                  label="Interface density"
                  value={s.density}
                  onChange={(density) => save({ density })}
                  options={[
                    ["compact", "Compact"],
                    ["comfortable", "Comfortable"],
                  ]}
                />
              </Field>
              <Field label="Animations" hint="Short transitions when something changes state">
                <Switch
                  aria-label="Animations"
                  checked={s.animations}
                  onCheckedChange={(animations) => save({ animations })}
                />
              </Field>
            </Panel>
          ) : null}

          {tab === "navigation" ? (
            <div className="space-y-4">
              <Panel title="Navigation">
                <Field label="Collapse the sidebar to icons">
                  <Switch
                    aria-label="Collapse the sidebar"
                    checked={s.sidebarCollapsed}
                    onCheckedChange={(sidebarCollapsed) => save({ sidebarCollapsed })}
                  />
                </Field>
                <Field
                  label="Open search results in a new tab"
                  hint="Off: results replace EMPIRE in the current tab"
                >
                  <Switch
                    aria-label="Open search results in a new tab"
                    checked={s.searchNewTab}
                    onCheckedChange={(searchNewTab) => save({ searchNewTab })}
                  />
                </Field>
              </Panel>
              <Panel title="Keyboard shortcuts">
                <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {[
                    ["Ctrl K", "Open the command palette"],
                    ["/", "Focus global search"],
                    ...NAV.map((n, i) => [`Alt ${i + 1}`, `Go to ${n.label}`]),
                    ["Alt + key", "Open a pin that has a shortcut key"],
                  ].map(([k, l]) => (
                    <li key={k} className="flex items-center justify-between gap-3">
                      <span>{l}</span>
                      <kbd className="rounded border px-1.5 font-mono text-xs text-muted-foreground">
                        {k}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          ) : null}

          {tab === "pins" ? (
            <Panel title="Pin manager">
              <p className="mb-2 text-xs text-muted-foreground">
                Each page shows its first six visible pins by order. Every pin is always available
                in the command palette.
              </p>
              <CrudSection
                table="pins"
                noun="pin"
                fields={pinFields}
                orderBy="sort_order"
                ascending
                defaults={{
                  page: pinPage === "all" ? "home" : pinPage,
                  icon: "link",
                  visible: true,
                  sort_order: 99,
                }}
                filter={(r) => pinPage === "all" || r["page"] === pinPage}
                empty="No pins on this page."
                toolbar={
                  <Select value={pinPage} onValueChange={setPinPage}>
                    <SelectTrigger className="h-7 w-36 text-xs" aria-label="Filter pins by page">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All pages</SelectItem>
                      {PAGES.map((p) => (
                        <SelectItem key={p.key} value={p.key}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                }
                columns={[
                  { key: "sort_order", label: "Order", mono: true },
                  { key: "label", label: "Label" },
                  {
                    key: "page",
                    label: "Page",
                    render: (r) =>
                      PAGES.find((p) => p.key === r["page"])?.label ?? String(r["page"]),
                  },
                  { key: "url", label: "Link", mono: true, wide: true },
                  { key: "group_name", label: "Group" },
                  { key: "shortcut", label: "Shortcut", mono: true },
                  {
                    key: "visible",
                    label: "Strip",
                    render: (r) =>
                      r["visible"] ? <Tag tone="primary">shown</Tag> : <Tag>hidden</Tag>,
                  },
                ]}
              />
            </Panel>
          ) : null}

          {tab === "targets" ? (
            <div className="space-y-4">
              <Panel title="Weekly targets">
                {TARGETS.map(([k, label]) => (
                  <Field key={k} label={label}>
                    <Saved
                      label={label}
                      type="number"
                      className="w-24 font-mono"
                      value={String(s.targets[k] ?? 0)}
                      onSave={(v) => save({ targets: { ...s.targets, [k]: num(v) } })}
                    />
                  </Field>
                ))}
              </Panel>
              <Panel title="Sprint">
                <Field label="Sprint start date">
                  <Saved
                    label="Sprint start date"
                    type="date"
                    value={s.sprintStart}
                    onSave={(v) => v && save({ sprintStart: v })}
                  />
                </Field>
                <Field label="Sprint end date">
                  <Saved
                    label="Sprint end date"
                    type="date"
                    value={s.sprintEnd}
                    onSave={(v) => v && save({ sprintEnd: v })}
                  />
                </Field>
              </Panel>
              <Panel title="GitHub baselines">
                <Field label="Followers baseline">
                  <Saved
                    label="Followers baseline"
                    type="number"
                    className="w-24 font-mono"
                    value={String(s.baselines.followers)}
                    onSave={(v) => save({ baselines: { ...s.baselines, followers: num(v) } })}
                  />
                </Field>
                <Field label="Stars baseline">
                  <Saved
                    label="Stars baseline"
                    type="number"
                    className="w-24 font-mono"
                    value={String(s.baselines.stars)}
                    onSave={(v) => save({ baselines: { ...s.baselines, stars: num(v) } })}
                  />
                </Field>
              </Panel>
            </div>
          ) : null}

          {tab === "integrations" ? (
            <Panel title="Integrations">
              <Field
                label="GitHub"
                hint={
                  !s.githubUsername
                    ? "Not connected. Enter a username to read its public activity."
                    : profile.isSuccess
                      ? `Connected to the public profile @${profile.data.login}. Private notifications use the server token below.`
                      : profile.isError
                        ? profile.error.message
                        : "Checking…"
                }
              >
                <div className="flex items-center gap-2">
                  <Tag
                    tone={
                      s.githubUsername && profile.isSuccess
                        ? "success"
                        : profile.isError
                          ? "danger"
                          : "muted"
                    }
                  >
                    {!s.githubUsername
                      ? "not connected"
                      : profile.isSuccess
                        ? "public data"
                        : profile.isError
                          ? "error"
                          : "checking"}
                  </Tag>
                  <Saved
                    label="GitHub username"
                    className="font-mono"
                    value={s.githubUsername}
                    onSave={(v) => save({ githubUsername: normalizeGithubUsername(v) })}
                  />
                  {s.githubUsername ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => save({ githubUsername: "" })}
                    >
                      Disconnect
                    </Button>
                  ) : null}
                </div>
              </Field>
              <Field
                label="GitHub notification inbox"
                hint={
                  integrations.data?.github.configured
                    ? "Private notifications are read with the GITHUB_TOKEN set on the server."
                    : "Set GITHUB_TOKEN on the server (classic token with the notifications scope) to show your private inbox on Updates."
                }
              >
                <Tag tone={integrations.data?.github.configured ? "success" : "muted"}>
                  {integrations.data?.github.configured ? "connected" : "not connected"}
                </Tag>
              </Field>
              {(["Gmail", "Google Calendar"] as const).map((name) => (
                <Field
                  key={name}
                  label={name}
                  hint={
                    name === "Gmail"
                      ? "Read-only. Lists conversations waiting for your reply on Updates."
                      : "Read-only. Shows upcoming events on Home and Updates."
                  }
                >
                  <div className="flex items-center gap-2">
                    <Tag tone={google?.connected ? "success" : "muted"}>
                      {integrations.isLoading
                        ? "checking"
                        : google?.connected
                          ? google.email
                            ? `connected · ${google.email}`
                            : "connected"
                          : google && !google.configured
                            ? "server keys missing"
                            : "not connected"}
                    </Tag>
                    {google?.connected ? (
                      <Button size="sm" variant="outline" disabled={busy} onClick={removeGoogle}>
                        Disconnect
                      </Button>
                    ) : google?.configured ? (
                      <Button size="sm" disabled={busy} onClick={connectGoogle}>
                        Connect Google
                      </Button>
                    ) : null}
                  </div>
                </Field>
              ))}
              {google && !google.configured ? (
                <p className="py-2 text-xs text-muted-foreground">
                  Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and APP_URL on the server to enable the
                  Google connection. Steps are in INTEGRATIONS.md.
                </p>
              ) : null}
              <Field
                label="AI providers"
                hint="Real spend from the OpenAI and Anthropic admin APIs. Shown on AI Lab under Models and providers."
              >
                <div className="flex items-center gap-2">
                  <Tag tone={integrations.data?.openai.configured ? "success" : "muted"}>
                    OpenAI {integrations.data?.openai.configured ? "connected" : "not connected"}
                  </Tag>
                  <Tag tone={integrations.data?.anthropic.configured ? "success" : "muted"}>
                    Anthropic{" "}
                    {integrations.data?.anthropic.configured ? "connected" : "not connected"}
                  </Tag>
                </div>
              </Field>
            </Panel>
          ) : null}

          {tab === "data" ? (
            <Panel title="Data">
              <Field
                label="Synchronization"
                hint="Every change is saved to your account immediately and is available on any device you sign in on."
              >
                <Tag tone="success">automatic</Tag>
              </Field>
              <Field
                label="GitHub refresh interval"
                hint="How long GitHub data is kept before it is fetched again"
              >
                <Choice
                  label="GitHub refresh interval"
                  value={String(s.githubRefreshMinutes)}
                  onChange={(v) => save({ githubRefreshMinutes: Number(v) })}
                  options={[
                    ["5", "5 minutes"],
                    ["15", "15 minutes"],
                    ["30", "30 minutes"],
                    ["60", "1 hour"],
                  ]}
                />
              </Field>
              <Field
                label="Export and backup"
                hint="Downloads everything you have stored as one file you can keep as a backup"
              >
                <Button size="sm" variant="outline" onClick={exportAll} disabled={exporting}>
                  {exporting ? "Preparing…" : "Download backup"}
                </Button>
              </Field>
            </Panel>
          ) : null}

          {tab === "personal" ? (
            <Panel title="Personalization">
              <Field label="Greeting" hint="Shown at the top of Home">
                <Saved
                  label="Greeting"
                  value={s.greeting}
                  onSave={(v) => save({ greeting: v.trim().slice(0, 60) || "Welcome back" })}
                />
              </Field>
              <Field label="Date format">
                <Choice
                  label="Date format"
                  value={s.dateFormat}
                  onChange={(dateFormat: Settings["dateFormat"]) => save({ dateFormat })}
                  options={[
                    ["long", "Mon 21 Dec"],
                    ["iso", "2026-12-21"],
                  ]}
                />
              </Field>
              <Field label="Time format">
                <Choice
                  label="Time format"
                  value={s.timeFormat}
                  onChange={(timeFormat: Settings["timeFormat"]) => save({ timeFormat })}
                  options={[
                    ["24h", "24-hour"],
                    ["12h", "12-hour"],
                  ]}
                />
              </Field>
              <Field label="Language" hint="English is the only language available at the moment">
                <Choice
                  label="Language"
                  value={s.language}
                  onChange={(language) => save({ language })}
                  options={[["en", "English"]]}
                />
              </Field>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
