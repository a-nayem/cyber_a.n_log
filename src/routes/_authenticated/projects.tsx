import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Pencil, Plus, X } from "lucide-react";

import { useQuickActions } from "@/components/empire/AppShell";
import { Checklist, useChecklist } from "@/components/empire/Checklist";
import { RecordDialog } from "@/components/empire/RecordDialog";
import { day, Empty, PageHeader, Panel, SourceTag, stamp, Tag } from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useTaskActions } from "@/lib/empire/actions";
import { useDb, useRows, type Row } from "@/lib/empire/db";
import { projectFields } from "@/lib/empire/fields";
import {
  repoPath,
  useGithub,
  type GhCommit,
  type GhIssue,
  type GhRelease,
  type GhRepo,
  type GhUser,
} from "@/lib/empire/github";
import { pageHead } from "@/lib/empire/head";
import { PROJECT_PROOF } from "@/lib/empire/seed";
import { useSettings } from "@/lib/empire/settings";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/projects")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => {
    const id = s["id"];
    return typeof id === "string" ? { id } : {};
  },
  head: () => pageHead("Projects", "Development projects and proof of work."),
  component: ProjectsPage,
});

function ProofCount({ projectId }: { projectId: string }) {
  const { done, total } = useChecklist("project_proof", projectId);
  return (
    <span className="font-mono text-[11px] text-muted-foreground">
      proof {done}/{total}
    </span>
  );
}

function ProjectsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const projects = useRows("projects", "sort_order");
  const d = useDb();
  const { settings } = useSettings();
  const [dialog, setDialog] = useState<Row<"projects"> | "new" | null>(null);
  const list = projects.data ?? [];
  const selected = list.find((p) => p.id === search.id) ?? list[0];
  const u = settings.githubUsername;
  const profile = useGithub<GhUser>(
    u ? `/users/${encodeURIComponent(u)}` : null,
    settings.githubRefreshMinutes,
  );
  const repos = useGithub<GhRepo[]>(
    u ? `/users/${encodeURIComponent(u)}/repos?per_page=100&sort=pushed` : null,
    settings.githubRefreshMinutes,
  );
  const audit = useChecklist("portfolio");

  return (
    <div>
      <PageHeader
        title="Projects"
        purpose="Development projects and proof of work"
        page="projects"
        actions={
          <Button size="sm" onClick={() => setDialog("new")}>
            <Plus /> New project
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-3xl border bg-card glow-soft px-3 py-2 text-xs">
        <SourceTag source="GitHub" />
        {!u ? (
          <span className="text-muted-foreground">
            No GitHub username set. Add it in Settings → Integrations.
          </span>
        ) : profile.isError ? (
          <span className="text-muted-foreground">
            @{u}: {profile.error.message}
          </span>
        ) : profile.data ? (
          <>
            <a
              href={profile.data.html_url}
              target="_blank"
              rel="noreferrer"
              className="font-mono hover:underline"
            >
              @{profile.data.login}
            </a>
            <span>
              followers <span className="font-mono">{profile.data.followers}</span>
            </span>
            <span>
              stars{" "}
              <span className="font-mono">
                {repos.data ? repos.data.reduce((n, r) => n + r.stargazers_count, 0) : "…"}
              </span>
            </span>
            <span>
              public repositories <span className="font-mono">{profile.data.public_repos}</span>
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">Loading @{u}…</span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="rounded-3xl border bg-card glow-soft">
            {projects.isLoading ? (
              <Empty>Loading…</Empty>
            ) : list.length === 0 ? (
              <Empty>No projects yet.</Empty>
            ) : null}
            <ul className="divide-y">
              {list.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => navigate({ to: ".", search: { id: p.id } })}
                    aria-current={selected?.id === p.id}
                    className={cn(
                      "block w-full border-l-2 border-transparent px-3 py-2 text-left hover:bg-accent/50",
                      selected?.id === p.id && "border-primary bg-accent/60",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{p.name}</span>
                      {p.is_flagship ? <Tag tone="primary">flagship</Tag> : null}
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <Tag>{p.status}</Tag>
                      <ProofCount projectId={p.id} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <Panel
            title="Portfolio audit"
            aside={
              <span className="font-mono text-[11px] text-muted-foreground">
                {audit.done}/{audit.total}
              </span>
            }
          >
            <Checklist kind="portfolio" addPlaceholder="Add audit item" />
          </Panel>
        </div>

        {selected ? (
          <ProjectDetail key={selected.id} project={selected} onEdit={() => setDialog(selected)} />
        ) : (
          <Empty>Create a project to get started.</Empty>
        )}
      </div>

      <RecordDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === "new" ? "New project" : "Edit project"}
        fields={projectFields}
        initial={dialog && dialog !== "new" ? dialog : { status: "active" }}
        onSubmit={async (v) => {
          if (dialog && dialog !== "new") {
            await d.update("projects", dialog.id, v);
            return;
          }
          const res = await d.insert("projects", { ...v, sort_order: list.length });
          const id = res?.[0]?.["id"];
          if (typeof id === "string") {
            await d.insert(
              "checklist_items",
              [...PROJECT_PROOF, ...(v["is_flagship"] ? ["Security controls note"] : [])].map(
                (title, i) => ({ kind: "project_proof", parent_id: id, title, sort_order: i }),
              ),
            );
            await navigate({ to: ".", search: { id } });
          }
        }}
        onDelete={
          dialog && dialog !== "new"
            ? async () => {
                await d.removeWhere("checklist_items", { parent_id: dialog.id });
                await d.remove("projects", dialog.id);
              }
            : undefined
        }
      />
    </div>
  );
}

interface LinkItem {
  label: string;
  url: string;
}

function ProjectDetail({ project: p, onEdit }: { project: Row<"projects">; onEdit: () => void }) {
  const tasks = useRows("tasks");
  const { openTask } = useQuickActions();
  const { complete, reopen } = useTaskActions();
  const d = useDb();
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const links = (Array.isArray(p.links) ? p.links : []) as unknown as LinkItem[];
  const related = (tasks.data ?? []).filter((t) => t.project_id === p.id);
  const repo = repoPath(p.repo_url);

  return (
    <div className="min-w-0 space-y-4">
      <Panel
        title={p.name}
        aside={
          <Button size="sm" variant="outline" className="h-7" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        }
      >
        <div className="space-y-2 text-sm">
          <p className={p.description ? "whitespace-pre-wrap" : "text-muted-foreground"}>
            {p.description || "No description yet."}
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Status</dt>
              <dd>{p.status}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Start</dt>
              <dd className="font-mono">{p.start_date ? day(p.start_date) : "–"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Target</dt>
              <dd className="font-mono">{p.target_date ? day(p.target_date) : "–"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Source</dt>
              <dd>
                <SourceTag source="manual" />
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {p.repo_url ? (
              <a
                href={p.repo_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs hover:bg-accent"
              >
                <ExternalLink className="size-3" /> Repository
              </a>
            ) : (
              <Tag>no repository linked</Tag>
            )}
            {p.deploy_url ? (
              <a
                href={p.deploy_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs hover:bg-accent"
              >
                <ExternalLink className="size-3" /> Deployment
              </a>
            ) : (
              <Tag>no deployment linked</Tag>
            )}
            {links.map((l, i) => (
              <span
                key={`${l.url}-${i}`}
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs"
              >
                <a href={l.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {l.label}
                </a>
                <button
                  type="button"
                  aria-label={`Remove link ${l.label}`}
                  onClick={() =>
                    d.update("projects", p.id, { links: links.filter((_, j) => j !== i) })
                  }
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <form
            className="flex flex-wrap gap-1.5"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!label.trim() || !/^https?:\/\/\S+$/i.test(url.trim())) return;
              await d.update("projects", p.id, {
                links: [...links, { label: label.trim().slice(0, 60), url: url.trim() }],
              });
              setLabel("");
              setUrl("");
            }}
          >
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Link label"
              aria-label="Link label"
              className="h-7 w-32 text-xs"
            />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              aria-label="Link address"
              className="h-7 w-56 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-7">
              Add link
            </Button>
          </form>
          {p.notes ? (
            <p className="border-t pt-2 text-xs whitespace-pre-wrap text-muted-foreground">
              {p.notes}
            </p>
          ) : null}
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Proof checklist">
          <Checklist kind="project_proof" parentId={p.id} addPlaceholder="Add proof item" />
        </Panel>
        <Panel title="Milestones">
          <Checklist
            kind="milestone"
            parentId={p.id}
            addPlaceholder="Add milestone"
            detailLabel="Details"
          />
        </Panel>
      </div>

      <Panel
        title="Associated tasks"
        aside={
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={() => openTask({ project_id: p.id, category: "ai_build" })}
          >
            <Plus /> Task
          </Button>
        }
      >
        {related.length === 0 ? (
          <Empty>No tasks linked to this project.</Empty>
        ) : (
          <ul className="divide-y">
            {related.map((t) => (
              <li key={t.id} className="flex items-center gap-2 py-1.5 text-sm">
                <Checkbox
                  checked={t.status === "done"}
                  onCheckedChange={() => (t.status === "done" ? reopen(t) : complete(t))}
                  aria-label={`Complete ${t.title}`}
                />
                <button
                  type="button"
                  onClick={() => openTask(t)}
                  className={cn(
                    "min-w-0 flex-1 truncate text-left hover:underline",
                    t.status === "done" && "text-muted-foreground line-through",
                  )}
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
      </Panel>

      <Panel title="Repository activity" aside={<SourceTag source="GitHub" />}>
        {repo ? (
          <RepoPanel repo={repo} />
        ) : (
          <Empty>
            Add this project's GitHub repository address to see its commits, pull requests, issues
            and releases.
          </Empty>
        )}
      </Panel>
    </div>
  );
}

function RepoPanel({ repo }: { repo: string }) {
  const { settings } = useSettings();
  const m = settings.githubRefreshMinutes;
  const meta = useGithub<GhRepo>(`/repos/${repo}`, m);
  const commits = useGithub<GhCommit[]>(`/repos/${repo}/commits?per_page=5`, m);
  const pulls = useGithub<GhIssue[]>(`/repos/${repo}/pulls?state=open&per_page=5`, m);
  const issues = useGithub<GhIssue[]>(`/repos/${repo}/issues?state=open&per_page=15`, m);
  const releases = useGithub<GhRelease[]>(`/repos/${repo}/releases?per_page=3`, m);

  if (meta.isError) return <Empty>{meta.error.message}</Empty>;
  if (!meta.data) return <Empty>Loading from GitHub…</Empty>;
  const openIssues = (issues.data ?? []).filter((i) => !i.pull_request);
  const r = meta.data;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <a href={r.html_url} target="_blank" rel="noreferrer" className="font-mono hover:underline">
          {r.full_name}
        </a>
        <span>
          stars <span className="font-mono">{r.stargazers_count}</span>
        </span>
        <span>
          forks <span className="font-mono">{r.forks_count}</span>
        </span>
        {r.language ? <span>{r.language}</span> : null}
        <span className="text-muted-foreground">
          last push <span className="font-mono">{stamp(r.pushed_at)}</span>
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <RepoList
          title="Recent commits"
          empty="No commits found."
          items={(commits.data ?? []).map((c) => ({
            key: c.sha,
            href: c.html_url,
            text: c.commit.message.split("\n")[0] ?? "",
            meta: c.commit.author ? stamp(c.commit.author.date) : c.sha.slice(0, 7),
          }))}
        />
        <RepoList
          title="Open pull requests"
          empty="No open pull requests."
          items={(pulls.data ?? []).map((i) => ({
            key: String(i.id),
            href: i.html_url,
            text: i.title,
            meta: `#${i.number}`,
          }))}
        />
        <RepoList
          title="Open issues"
          empty="No open issues."
          items={openIssues.slice(0, 5).map((i) => ({
            key: String(i.id),
            href: i.html_url,
            text: i.title,
            meta: `#${i.number}`,
          }))}
        />
        <RepoList
          title="Releases"
          empty="No releases published."
          items={(releases.data ?? []).map((x) => ({
            key: String(x.id),
            href: x.html_url,
            text: x.name || x.tag_name,
            meta: x.published_at ? stamp(x.published_at) : x.tag_name,
          }))}
        />
      </div>
    </div>
  );
}

function RepoList({
  title,
  items,
  empty,
}: {
  title: string;
  empty: string;
  items: { key: string; href: string; text: string; meta: string }[];
}) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-xs font-medium text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((i) => (
            <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs">
              <a
                href={i.href}
                target="_blank"
                rel="noreferrer"
                className="truncate hover:underline"
              >
                {i.text}
              </a>
              <span className="font-mono text-muted-foreground">{i.meta}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
