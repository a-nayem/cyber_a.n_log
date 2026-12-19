import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import {
  Disconnected,
  Empty,
  PageHeader,
  Panel,
  SourceTag,
  stamp,
  Tag,
} from "@/components/empire/ui";
import { GithubInbox, ReplyQueue, UpcomingEvents } from "@/components/empire/integrations";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDb, useRows } from "@/lib/empire/db";
import { useGithub, type GhIssue } from "@/lib/empire/github";
import { pageHead } from "@/lib/empire/head";
import { useIntegrationStatus } from "@/lib/empire/integrations";
import { useSettings } from "@/lib/empire/settings";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/updates")({
  head: () => pageHead("Updates", "Important communications from GitHub, Gmail and Calendar."),
  component: UpdatesPage,
});

function UpdatesPage() {
  const { settings } = useSettings();
  const u = settings.githubUsername;
  const integrations = useIntegrationStatus();
  const googleOn = Boolean(integrations.data?.google.connected);
  const gh = useGithub<{ items: GhIssue[] }>(
    u
      ? `/search/issues?q=${encodeURIComponent(`involves:${u} is:open`)}&sort=updated&order=desc&per_page=30`
      : null,
    settings.githubRefreshMinutes,
  );
  const reads = useRows("update_reads", "read_at");
  const d = useDb();
  const qc = useQueryClient();
  const [show, setShow] = useState("all");
  const [type, setType] = useState("all");

  const readKeys = new Set((reads.data ?? []).map((r) => r.item_key));
  const items = (gh.data?.items ?? []).map((i) => ({
    key: `gh-${i.id}-${i.updated_at}`,
    isPr: i.pull_request !== undefined,
    title: i.title,
    href: i.html_url,
    repo: (i.repository_url ?? "").replace("https://api.github.com/repos/", ""),
    at: i.updated_at,
    number: i.number,
  }));
  const visible = items.filter(
    (i) =>
      (show === "unread" ? !readKeys.has(i.key) : true) &&
      (type === "all" || (type === "pr") === i.isPr),
  );
  const unread = items.filter((i) => !readKeys.has(i.key));
  const markRead = (key: string) =>
    readKeys.has(key) ? null : d.insert("update_reads", { item_key: key });

  return (
    <div>
      <PageHeader
        title="Updates"
        purpose="Important external information, grouped by source. Upwork and LinkedIn open from the links below."
        page="updates"
      />

      <section
        aria-label="Source status"
        className="mb-4 grid gap-2 rounded-3xl border bg-card glow-soft px-3 py-2 text-xs sm:grid-cols-3"
      >
        <p className="flex items-center gap-2">
          <span
            className={cn(
              "size-1.5 rounded-full",
              gh.isSuccess ? "bg-success" : gh.isError ? "bg-destructive" : "bg-muted-foreground",
            )}
            aria-hidden
          />
          GitHub:{" "}
          {!u ? (
            "no username set"
          ) : gh.isSuccess ? (
            <>
              public data · synced{" "}
              <span className="font-mono">{stamp(new Date(gh.dataUpdatedAt).toISOString())}</span>
            </>
          ) : gh.isError ? (
            "sync failed"
          ) : (
            "syncing…"
          )}
        </p>
        <p className="flex items-center gap-2">
          <span
            className={cn("size-1.5 rounded-full", googleOn ? "bg-success" : "bg-muted-foreground")}
            aria-hidden
          />
          Gmail: {googleOn ? "connected" : "not connected"}
        </p>
        <p className="flex items-center gap-2">
          <span
            className={cn("size-1.5 rounded-full", googleOn ? "bg-success" : "bg-muted-foreground")}
            aria-hidden
          />
          Google Calendar: {googleOn ? "connected" : "not connected"}
        </p>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel
          title={`GitHub — pull requests and issues (${unread.length} unread)`}
          aside={
            <div className="flex items-center gap-1.5">
              <SourceTag source="GitHub" />
              <Button
                size="sm"
                variant="ghost"
                className="size-7 p-0"
                aria-label="Refresh GitHub"
                onClick={() => qc.invalidateQueries({ queryKey: ["github"] })}
              >
                <RefreshCw className="size-3.5" />
              </Button>
            </div>
          }
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Select value={show} onValueChange={setShow}>
              <SelectTrigger className="h-7 w-28 text-xs" aria-label="Read filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="unread">Unread</SelectItem>
              </SelectContent>
            </Select>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="h-7 w-36 text-xs" aria-label="Type filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="pr">Pull requests</SelectItem>
                <SelectItem value="issue">Issues</SelectItem>
              </SelectContent>
            </Select>
            {unread.length > 0 ? (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-7"
                onClick={() =>
                  d.insert(
                    "update_reads",
                    unread.map((i) => ({ item_key: i.key })),
                  )
                }
              >
                Mark all read
              </Button>
            ) : null}
          </div>
          {!u ? (
            <Disconnected
              name="GitHub"
              hint="Add your GitHub username in Settings → Integrations."
            />
          ) : gh.isError ? (
            <Empty>{gh.error.message}</Empty>
          ) : gh.isLoading ? (
            <Empty>Loading from GitHub…</Empty>
          ) : visible.length === 0 ? (
            <Empty>
              {items.length === 0
                ? `No open pull requests or issues involve @${u}.`
                : "Nothing matches this filter."}
            </Empty>
          ) : (
            <ul className="divide-y">
              {visible.map((i) => {
                const isRead = readKeys.has(i.key);
                return (
                  <li
                    key={i.key}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-1.5"
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        isRead ? "bg-transparent" : "bg-primary",
                      )}
                      aria-label={isRead ? "Read" : "Unread"}
                    />
                    <div className="min-w-0">
                      <a
                        href={i.href}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => markRead(i.key)}
                        className={cn(
                          "block truncate text-sm hover:underline",
                          isRead ? "text-muted-foreground" : "font-medium",
                        )}
                      >
                        {i.title}
                      </a>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {i.repo} #{i.number}
                      </p>
                    </div>
                    <div className="text-right">
                      <Tag>{i.isPr ? "pull request" : "issue"}</Tag>
                      <p className="font-mono text-[11px] text-muted-foreground">{stamp(i.at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            Shows open pull requests and issues that involve you, from GitHub's public data. Your
            private notification inbox is in its own panel on the right.
          </p>
        </Panel>

        <div className="space-y-4">
          <Panel title="Gmail — waiting for your reply" aside={<SourceTag source="Gmail" />}>
            <ReplyQueue />
          </Panel>
          <Panel title="GitHub — notification inbox" aside={<SourceTag source="GitHub" />}>
            <GithubInbox />
          </Panel>
          <Panel
            title="Google Calendar — events and reminders"
            aside={<SourceTag source="Calendar" />}
          >
            <UpcomingEvents limit={10} />
          </Panel>
          <p className="text-xs text-muted-foreground">
            Connection status for every source is in{" "}
            <Link
              to="/settings"
              search={{ tab: "integrations" }}
              className="text-primary hover:underline"
            >
              Settings → Integrations
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
