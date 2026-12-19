import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

import { Disconnected, Empty, stamp, Tag } from "@/components/empire/ui";
import {
  useAiUsage,
  useCalendarEvents,
  useGithubInbox,
  useIntegrationStatus,
  useReplyQueue,
  usd,
} from "@/lib/empire/integrations";
import { cn } from "@/lib/utils";

const SETTINGS_HINT = "See Settings → Integrations.";

function when(start: string, allDay: boolean) {
  if (allDay)
    return new Date(`${start}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  return stamp(start);
}

/** Shared gate: shows the right empty state until the Google connection is usable. */
function GoogleGate({
  name,
  what,
  children,
}: {
  name: "Gmail" | "Google Calendar";
  what: string;
  children: (connected: true) => ReactNode;
}) {
  const status = useIntegrationStatus();
  if (status.isLoading) return <Empty>Checking connection…</Empty>;
  if (status.isError) return <Empty>{status.error.message}</Empty>;
  const g = status.data?.google;
  if (!g?.configured)
    return (
      <Disconnected
        name={name}
        hint={`${what} Google sign-in keys are not set on the server. ${SETTINGS_HINT}`}
      />
    );
  if (!g.connected)
    return <Disconnected name={name} hint={`${what} Connect Google first. ${SETTINGS_HINT}`} />;
  return <>{children(true)}</>;
}

export function UpcomingEvents({ limit = 6 }: { limit?: number }) {
  return (
    <GoogleGate name="Google Calendar" what="Events and client calls appear here.">
      {() => <EventList limit={limit} />}
    </GoogleGate>
  );
}

function EventList({ limit }: { limit: number }) {
  const q = useCalendarEvents(true);
  if (q.isLoading) return <Empty>Loading from Google Calendar…</Empty>;
  if (q.isError) return <Empty>{q.error.message}</Empty>;
  const events = (q.data ?? []).slice(0, limit);
  if (events.length === 0) return <Empty>Nothing on your calendar in the next 14 days.</Empty>;
  return (
    <ul className="divide-y">
      {events.map((e) => (
        <li key={e.id} className="py-1.5">
          <a
            href={e.link ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-sm font-medium hover:underline"
          >
            <span className="truncate">{e.title}</span>
            <ExternalLink className="size-3 shrink-0 text-muted-foreground" aria-hidden />
          </a>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {when(e.start, e.allDay)}
            {e.allDay ? " · all day" : ""}
            {e.location ? ` · ${e.location}` : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function ReplyQueue({ limit = 10 }: { limit?: number }) {
  return (
    <GoogleGate name="Gmail" what="Emails waiting for your reply are listed here.">
      {() => <ReplyList limit={limit} />}
    </GoogleGate>
  );
}

function ReplyList({ limit }: { limit: number }) {
  const q = useReplyQueue(true);
  if (q.isLoading) return <Empty>Loading from Gmail…</Empty>;
  if (q.isError) return <Empty>{q.error.message}</Empty>;
  const items = (q.data ?? []).slice(0, limit);
  if (items.length === 0) return <Empty>No conversations are waiting for your reply.</Empty>;
  return (
    <ul className="divide-y">
      {items.map((m) => (
        <li key={m.id} className="py-1.5">
          <a
            href={m.link}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-sm font-medium hover:underline"
          >
            {m.subject}
          </a>
          <p className="truncate text-[11px] text-muted-foreground">
            {m.from} · <span className="font-mono">{stamp(m.at)}</span>
          </p>
          {m.snippet ? (
            <p className="truncate text-[11px] text-muted-foreground">{m.snippet}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function GithubInbox() {
  const status = useIntegrationStatus();
  const on = Boolean(status.data?.github.configured);
  const q = useGithubInbox(on);
  if (status.isLoading) return <Empty>Checking connection…</Empty>;
  if (!on)
    return (
      <Disconnected
        name="GitHub inbox"
        hint={`Your private notifications appear here once a GitHub token is set on the server. ${SETTINGS_HINT}`}
      />
    );
  if (q.isLoading) return <Empty>Loading notifications…</Empty>;
  if (q.isError) return <Empty>{q.error.message}</Empty>;
  const rows = q.data ?? [];
  if (rows.length === 0) return <Empty>No unread GitHub notifications.</Empty>;
  return (
    <ul className="divide-y">
      {rows.map((n) => (
        <li key={n.id} className="py-1.5">
          <a
            href={n.link}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-sm font-medium hover:underline"
          >
            {n.title}
          </a>
          <p className="flex items-center gap-2 truncate font-mono text-[11px] text-muted-foreground">
            <span className="truncate">{n.repo}</span>
            <Tag>{n.reason}</Tag>
            <span>{stamp(n.at)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function AiUsagePanel() {
  const status = useIntegrationStatus();
  const any = Boolean(status.data?.openai.configured || status.data?.anthropic.configured);
  const q = useAiUsage(any);
  if (status.isLoading) return <Empty>Checking connection…</Empty>;
  if (!any)
    return (
      <Disconnected
        name="AI providers"
        hint={`Real cost figures appear once an OpenAI or Anthropic admin key is set on the server. ${SETTINGS_HINT}`}
      />
    );
  if (q.isLoading) return <Empty>Loading provider costs…</Empty>;
  if (q.isError) return <Empty>{q.error.message}</Empty>;
  const providers = (q.data ?? []).filter((p) => p.configured);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {providers.map((p) => {
        const max = Math.max(...p.days.map((d) => d.usd), 0.0001);
        return (
          <div key={p.provider} className="rounded-2xl border bg-field/60 p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-medium">{p.provider}</p>
              <Tag>last 30 days</Tag>
            </div>
            {p.error ? (
              <p className="mt-2 text-xs text-destructive">{p.error}</p>
            ) : (
              <>
                <p className="mt-1 text-3xl font-light tabular-nums">{usd(p.totalUsd)}</p>
                <div className="mt-3 flex h-10 items-end gap-0.5" aria-hidden>
                  {p.days.map((d) => (
                    <span
                      key={d.date}
                      title={`${d.date}: ${usd(d.usd)}`}
                      className={cn("w-full rounded-sm bg-primary/70")}
                      style={{ height: `${Math.max(4, (d.usd / max) * 100)}%` }}
                    />
                  ))}
                </div>
                <ul className="mt-3 space-y-1 text-xs">
                  {p.lines.length === 0 ? (
                    <li className="text-muted-foreground">No spend in this period.</li>
                  ) : (
                    p.lines.map((l) => (
                      <li key={l.name} className="flex justify-between gap-3">
                        <span className="truncate text-muted-foreground">{l.name}</span>
                        <span className="font-mono">{usd(l.usd)}</span>
                      </li>
                    ))
                  )}
                </ul>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
