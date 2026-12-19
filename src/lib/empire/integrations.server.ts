// Server-only helpers for the Google, GitHub and AI provider integrations.
// Secrets come from environment variables and never reach the browser.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export class IntegrationError extends Error {
  constructor(
    message: string,
    public code: "not_configured" | "not_connected" | "upstream" = "upstream",
  ) {
    super(message);
  }
}

export function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

function requireEnv(name: string, what: string): string {
  const v = env(name);
  if (!v)
    throw new IntegrationError(
      `${what} is not set up. Add ${name} on the server.`,
      "not_configured",
    );
  return v;
}

// ---------- token storage (service role only; the table has no RLS policies) ----------

type TokenRow = {
  refresh_token: string;
  scopes: string;
  account_email: string | null;
};
type Query = {
  select: (cols: string) => Query;
  eq: (col: string, val: string) => Query;
  maybeSingle: () => PromiseLike<{
    data: TokenRow | null;
    error: { message: string } | null;
  }>;
  upsert: (row: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
  delete: () => Query;
  then: PromiseLike<{ error: { message: string } | null }>["then"];
};
const tokens = () =>
  (supabaseAdmin as unknown as { from: (t: string) => Query }).from("integration_tokens");

export async function getGoogleRow(userId: string): Promise<TokenRow | null> {
  const { data, error } = await tokens()
    .select("refresh_token, scopes, account_email")
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle();
  if (error) throw new IntegrationError(`Could not read the Google connection: ${error.message}`);
  return data;
}

export async function saveGoogleRow(
  userId: string,
  row: { refresh_token: string; scopes: string; account_email: string | null },
) {
  const { error } = await tokens().upsert({
    user_id: userId,
    provider: "google",
    ...row,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new IntegrationError(`Could not save the Google connection: ${error.message}`);
}

export async function deleteGoogleRow(userId: string) {
  const { error } = await tokens().delete().eq("user_id", userId).eq("provider", "google");
  if (error) throw new IntegrationError(`Could not remove the Google connection: ${error.message}`);
}

// ---------- Google OAuth ----------

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/gmail.readonly",
];

export function appOrigin(request?: Request): string {
  const configured = env("APP_URL");
  if (configured) return configured.replace(/\/+$/, "");
  if (request) return new URL(request.url).origin;
  throw new IntegrationError("APP_URL is not set on the server.", "not_configured");
}

export const googleRedirectUri = (request?: Request) => `${appOrigin(request)}/api/google/callback`;

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function hmac(data: string): Promise<string> {
  const secret = env("INTEGRATIONS_STATE_SECRET") ?? env("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret)
    throw new IntegrationError("INTEGRATIONS_STATE_SECRET is not set.", "not_configured");
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Signed, 10-minute state value that ties the Google callback to the signed-in owner. */
export async function signState(userId: string): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ u: userId, e: Date.now() + 10 * 60_000 })));
  return `${payload}.${await hmac(payload)}`;
}

export async function verifyState(state: string): Promise<string | null> {
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = await hmac(payload);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { u, e } = JSON.parse(json) as { u?: string; e?: number };
    return u && typeof e === "number" && e > Date.now() ? u : null;
  } catch {
    return null;
  }
}

export async function googleAuthUrl(userId: string, request?: Request): Promise<string> {
  const params = new URLSearchParams({
    client_id: requireEnv("GOOGLE_CLIENT_ID", "Google sign-in"),
    redirect_uri: googleRedirectUri(request),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: await signState(userId),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requireEnv("GOOGLE_CLIENT_ID", "Google sign-in"),
      client_secret: requireEnv("GOOGLE_CLIENT_SECRET", "Google sign-in"),
      ...body,
    }),
  });
  return (await res.json()) as TokenResponse;
}

export async function exchangeGoogleCode(code: string, request?: Request) {
  const t = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: googleRedirectUri(request),
  });
  if (!t.refresh_token) {
    throw new IntegrationError(
      t.error_description ??
        "Google did not return a refresh token. Remove EMPIRE from your Google account permissions and connect again.",
    );
  }
  let email: string | null = null;
  if (t.id_token) {
    try {
      const part = t.id_token.split(".")[1] ?? "";
      const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as {
        email?: string;
      };
      email = claims.email ?? null;
    } catch {
      email = null;
    }
  }
  return {
    refresh_token: t.refresh_token,
    scopes: t.scope ?? "",
    account_email: email,
  };
}

async function googleAccessToken(userId: string): Promise<string> {
  const row = await getGoogleRow(userId);
  if (!row) throw new IntegrationError("Google is not connected.", "not_connected");
  const t = await tokenRequest({
    grant_type: "refresh_token",
    refresh_token: row.refresh_token,
  });
  if (!t.access_token) {
    if (t.error === "invalid_grant") {
      await deleteGoogleRow(userId);
      throw new IntegrationError(
        "Google access was revoked or expired. Connect Google again in Settings.",
        "not_connected",
      );
    }
    throw new IntegrationError(
      t.error_description ?? "Google did not accept the saved connection.",
    );
  }
  return t.access_token;
}

async function googleGet<T>(userId: string, url: string): Promise<T> {
  const token = await googleAccessToken(userId);
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const msg =
      res.status === 403
        ? "Google refused the request. Enable the Gmail and Calendar APIs for the OAuth project and confirm the scopes were granted."
        : `Google returned ${res.status}.`;
    throw new IntegrationError(msg);
  }
  return (await res.json()) as T;
}

// ---------- Calendar ----------

export type CalendarEvent = {
  id: string;
  title: string;
  start: string; // ISO date or date-time
  end: string;
  allDay: boolean;
  location: string | null;
  link: string | null;
};

type GCalEvent = {
  id: string;
  summary?: string;
  status?: string;
  htmlLink?: string;
  location?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

export async function fetchCalendarEvents(userId: string, days = 14): Promise<CalendarEvent[]> {
  const now = new Date();
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: new Date(now.getTime() + days * 86_400_000).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "25",
  });
  const data = await googleGet<{ items?: GCalEvent[] }>(
    userId,
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
  );
  return (data.items ?? [])
    .filter((e) => e.status !== "cancelled" && (e.start?.dateTime || e.start?.date))
    .map((e) => ({
      id: e.id,
      title: e.summary?.trim() || "(no title)",
      start: (e.start?.dateTime ?? e.start?.date) as string,
      end: (e.end?.dateTime ?? e.end?.date ?? e.start?.dateTime ?? e.start?.date) as string,
      allDay: !e.start?.dateTime,
      location: e.location ?? null,
      link: e.htmlLink ?? null,
    }));
}

// ---------- Gmail reply-needed queue ----------

export type ReplyItem = {
  id: string;
  from: string;
  subject: string;
  at: string;
  snippet: string;
  link: string;
};

type GThread = {
  id: string;
  snippet?: string;
  messages?: {
    id: string;
    labelIds?: string[];
    internalDate?: string;
    snippet?: string;
    payload?: { headers?: { name: string; value: string }[] };
  }[];
};

const header = (m: NonNullable<GThread["messages"]>[number], name: string) =>
  m.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? "";

/**
 * Inbox conversations from the last 14 days, excluding promotions, social and forums,
 * where the newest message is not from you. Those are waiting on your reply.
 */
export async function fetchReplyQueue(userId: string): Promise<ReplyItem[]> {
  const q = "in:inbox newer_than:14d -category:promotions -category:social -category:forums";
  const list = await googleGet<{ threads?: { id: string }[] }>(
    userId,
    `https://gmail.googleapis.com/gmail/v1/users/me/threads?${new URLSearchParams({ q, maxResults: "20" })}`,
  );
  const ids = (list.threads ?? []).map((t) => t.id);
  const threads = await Promise.all(
    ids.map((id) =>
      googleGet<GThread>(
        userId,
        `https://gmail.googleapis.com/gmail/v1/users/me/threads/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
      ),
    ),
  );
  const items: ReplyItem[] = [];
  for (const t of threads) {
    const last = t.messages?.[t.messages.length - 1];
    if (!last || last.labelIds?.includes("SENT") || last.labelIds?.includes("DRAFT")) continue;
    items.push({
      id: t.id,
      from:
        header(last, "from").replace(/<.*>/, "").replace(/"/g, "").trim() || header(last, "from"),
      subject: header(last, "subject") || "(no subject)",
      at: new Date(Number(last.internalDate ?? Date.now())).toISOString(),
      snippet: (last.snippet ?? t.snippet ?? "").slice(0, 160),
      link: `https://mail.google.com/mail/u/0/#inbox/${t.id}`,
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

export async function googleAccountEmail(userId: string): Promise<string | null> {
  return (await getGoogleRow(userId))?.account_email ?? null;
}

// ---------- GitHub (signed-in token for the private notification inbox) ----------

export type GithubNotification = {
  id: string;
  title: string;
  repo: string;
  reason: string;
  type: string;
  unread: boolean;
  at: string;
  link: string;
};

type GhNotification = {
  id: string;
  unread: boolean;
  reason: string;
  updated_at: string;
  subject: { title: string; type: string; url: string | null };
  repository: { full_name: string; html_url: string };
};

export const githubConfigured = () => Boolean(env("GITHUB_TOKEN"));

export async function fetchGithubInbox(): Promise<GithubNotification[]> {
  const token = requireEnv("GITHUB_TOKEN", "The GitHub connection");
  const res = await fetch("https://api.github.com/notifications?all=false&per_page=30", {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
      "user-agent": "empire-dashboard",
    },
  });
  if (res.status === 401)
    throw new IntegrationError(
      "GitHub rejected the token. Create a new classic token with the notifications scope.",
    );
  if (res.status === 403 || res.status === 404)
    throw new IntegrationError(
      "GitHub would not return notifications. The inbox needs a classic personal access token with the notifications scope.",
    );
  if (!res.ok) throw new IntegrationError(`GitHub returned ${res.status}.`);
  const rows = (await res.json()) as GhNotification[];
  return rows.map((n) => ({
    id: n.id,
    title: n.subject.title,
    repo: n.repository.full_name,
    reason: n.reason.replace(/_/g, " "),
    type: n.subject.type,
    unread: n.unread,
    at: n.updated_at,
    link: n.subject.url
      ? n.subject.url
          .replace("api.github.com/repos", "github.com")
          .replace("/pulls/", "/pull/")
          .replace("/commits/", "/commit/")
      : n.repository.html_url,
  }));
}

// ---------- AI provider usage and cost (admin keys) ----------

export type ProviderUsage = {
  provider: "OpenAI" | "Anthropic";
  configured: boolean;
  error: string | null;
  totalUsd: number;
  days: { date: string; usd: number }[];
  lines: { name: string; usd: number }[];
};

const emptyUsage = (provider: ProviderUsage["provider"], configured: boolean): ProviderUsage => ({
  provider,
  configured,
  error: null,
  totalUsd: 0,
  days: [],
  lines: [],
});

const round = (n: number) => Math.round(n * 10_000) / 10_000;

function rollUp(
  base: ProviderUsage,
  rows: { date: string; name: string; usd: number }[],
): ProviderUsage {
  const days = new Map<string, number>();
  const lines = new Map<string, number>();
  for (const r of rows) {
    days.set(r.date, (days.get(r.date) ?? 0) + r.usd);
    lines.set(r.name, (lines.get(r.name) ?? 0) + r.usd);
  }
  return {
    ...base,
    totalUsd: round([...days.values()].reduce((a, b) => a + b, 0)),
    days: [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, usd]) => ({ date, usd: round(usd) })),
    lines: [...lines]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, usd]) => ({ name, usd: round(usd) })),
  };
}

const DAYS = 30;

export async function fetchOpenAiUsage(): Promise<ProviderUsage> {
  const key = env("OPENAI_ADMIN_KEY");
  if (!key) return emptyUsage("OpenAI", false);
  const base = emptyUsage("OpenAI", true);
  try {
    const start = Math.floor(Date.now() / 1000) - DAYS * 86_400;
    const rows: { date: string; name: string; usd: number }[] = [];
    let page: string | undefined;
    for (let i = 0; i < 5; i++) {
      const params = new URLSearchParams({
        start_time: String(start),
        bucket_width: "1d",
        limit: String(DAYS),
        "group_by[]": "line_item",
      });
      if (page) params.set("page", page);
      const res = await fetch(`https://api.openai.com/v1/organization/costs?${params}`, {
        headers: { authorization: `Bearer ${key}` },
      });
      if (!res.ok)
        throw new IntegrationError(
          res.status === 401 || res.status === 403
            ? "OpenAI rejected the key. Costs need an Admin key (sk-admin...)."
            : `OpenAI returned ${res.status}.`,
        );
      const json = (await res.json()) as {
        data?: {
          start_time: number;
          results?: {
            amount?: { value?: number | string };
            line_item?: string | null;
          }[];
        }[];
        has_more?: boolean;
        next_page?: string;
      };
      for (const b of json.data ?? [])
        for (const r of b.results ?? [])
          rows.push({
            date: new Date(b.start_time * 1000).toISOString().slice(0, 10),
            name: r.line_item || "Other",
            usd: Number(r.amount?.value ?? 0),
          });
      if (!json.has_more || !json.next_page) break;
      page = json.next_page;
    }
    return rollUp(base, rows);
  } catch (e) {
    return {
      ...base,
      error: e instanceof Error ? e.message : "OpenAI usage could not be read.",
    };
  }
}

export async function fetchAnthropicUsage(): Promise<ProviderUsage> {
  const key = env("ANTHROPIC_ADMIN_KEY");
  if (!key) return emptyUsage("Anthropic", false);
  const base = emptyUsage("Anthropic", true);
  try {
    const start = new Date(Date.now() - DAYS * 86_400_000);
    start.setUTCHours(0, 0, 0, 0);
    const rows: { date: string; name: string; usd: number }[] = [];
    let page: string | undefined;
    for (let i = 0; i < 6; i++) {
      const params = new URLSearchParams({
        starting_at: start.toISOString().replace(/\.\d+Z$/, "Z"),
        bucket_width: "1d",
        // Grouped reports can be large; small pages avoid report_page_too_large.
        limit: "10",
      });
      params.append("group_by[]", "description");
      if (page) params.set("page", page);
      const res = await fetch(`https://api.anthropic.com/v1/organizations/cost_report?${params}`, {
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      });
      if (!res.ok)
        throw new IntegrationError(
          res.status === 401 || res.status === 403
            ? "Anthropic rejected the key. Costs need an Admin API key (sk-ant-admin...) from an organization account."
            : `Anthropic returned ${res.status}.`,
        );
      const json = (await res.json()) as {
        data?: {
          starting_at: string;
          results?: {
            amount?: string;
            description?: string | null;
            model?: string | null;
          }[];
        }[];
        has_more?: boolean;
        next_page?: string;
      };
      for (const b of json.data ?? [])
        for (const r of b.results ?? [])
          rows.push({
            date: b.starting_at.slice(0, 10),
            name: (r.model || r.description || "Other").replace(/ Usage.*$/, ""),
            // The cost report returns amounts as decimal strings in cents.
            usd: Number(r.amount ?? 0) / 100,
          });
      if (!json.has_more || !json.next_page) break;
      page = json.next_page;
    }
    return rollUp(base, rows);
  } catch (e) {
    return {
      ...base,
      error: e instanceof Error ? e.message : "Anthropic usage could not be read.",
    };
  }
}
