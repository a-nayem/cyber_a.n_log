// Server functions for the Google, GitHub and AI provider integrations.
// Handlers run on the server only; the browser just receives the results.
// Server-only code is loaded inside each handler so it never ships to the client bundle.
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  CalendarEvent,
  GithubNotification,
  ProviderUsage,
  ReplyItem,
} from "./integrations.server";

export type IntegrationStatus = {
  google: { configured: boolean; connected: boolean; email: string | null };
  github: { configured: boolean };
  openai: { configured: boolean };
  anthropic: { configured: boolean };
};

const authed = () => createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]);

export const getIntegrationStatus = authed().handler(
  async ({ context }): Promise<IntegrationStatus> => {
    const s = await import("./integrations.server");
    const configured = Boolean(s.env("GOOGLE_CLIENT_ID") && s.env("GOOGLE_CLIENT_SECRET"));
    let connected = false;
    let email: string | null = null;
    if (configured) {
      const row = await s.getGoogleRow(context.userId);
      connected = Boolean(row);
      email = row?.account_email ?? null;
    }
    return {
      google: { configured, connected, email },
      github: { configured: s.githubConfigured() },
      openai: { configured: Boolean(s.env("OPENAI_ADMIN_KEY")) },
      anthropic: { configured: Boolean(s.env("ANTHROPIC_ADMIN_KEY")) },
    };
  },
);

export const startGoogleConnect = authed().handler(
  async ({ context }): Promise<{ url: string }> => {
    const s = await import("./integrations.server");
    return { url: await s.googleAuthUrl(context.userId) };
  },
);

export const disconnectGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const s = await import("./integrations.server");
    await s.deleteGoogleRow(context.userId);
    return { ok: true };
  });

export const getCalendarEvents = authed().handler(async ({ context }): Promise<CalendarEvent[]> => {
  const s = await import("./integrations.server");
  return s.fetchCalendarEvents(context.userId);
});

export const getReplyQueue = authed().handler(async ({ context }): Promise<ReplyItem[]> => {
  const s = await import("./integrations.server");
  return s.fetchReplyQueue(context.userId);
});

export const getGithubInbox = authed().handler(async (): Promise<GithubNotification[]> => {
  const s = await import("./integrations.server");
  return s.fetchGithubInbox();
});

export const getAiUsage = authed().handler(async (): Promise<ProviderUsage[]> => {
  const s = await import("./integrations.server");
  return Promise.all([s.fetchOpenAiUsage(), s.fetchAnthropicUsage()]);
});
