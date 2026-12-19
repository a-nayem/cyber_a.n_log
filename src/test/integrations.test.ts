import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchAnthropicUsage,
  fetchGithubInbox,
  fetchOpenAiUsage,
  fetchReplyQueue,
  signState,
  verifyState,
} from "@/lib/empire/integrations.server";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env["INTEGRATIONS_STATE_SECRET"] = "test-secret";
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  for (const k of ["GITHUB_TOKEN", "OPENAI_ADMIN_KEY", "ANTHROPIC_ADMIN_KEY"])
    delete process.env[k];
});

describe("signed OAuth state", () => {
  it("round-trips the user id", async () => {
    expect(await verifyState(await signState("user-1"))).toBe("user-1");
  });
  it("rejects a tampered value", async () => {
    const [payload, sig] = (await signState("user-1")).split(".");
    expect(await verifyState(`${payload}x.${sig}`)).toBeNull();
    expect(await verifyState("garbage")).toBeNull();
  });
  it("rejects an expired value", async () => {
    vi.useFakeTimers();
    const state = await signState("user-1");
    vi.advanceTimersByTime(11 * 60_000);
    expect(await verifyState(state)).toBeNull();
  });
});

describe("GitHub inbox", () => {
  it("needs a token", async () => {
    await expect(fetchGithubInbox()).rejects.toThrow(/GITHUB_TOKEN/);
  });
  it("maps notifications to browser links", async () => {
    process.env["GITHUB_TOKEN"] = "t";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json([
          {
            id: "1",
            unread: true,
            reason: "review_requested",
            updated_at: "2026-12-19T10:00:00Z",
            subject: {
              title: "Add thing",
              type: "PullRequest",
              url: "https://api.github.com/repos/a-nayem/x/pulls/7",
            },
            repository: { full_name: "a-nayem/x", html_url: "https://github.com/a-nayem/x" },
          },
        ]),
      ),
    );
    const [n] = await fetchGithubInbox();
    expect(n?.link).toBe("https://github.com/a-nayem/x/pull/7");
    expect(n?.reason).toBe("review requested");
  });
});

describe("AI provider costs", () => {
  it("is not configured without keys", async () => {
    expect((await fetchOpenAiUsage()).configured).toBe(false);
    expect((await fetchAnthropicUsage()).configured).toBe(false);
  });
  it("sums OpenAI dollars by day and line item", async () => {
    process.env["OPENAI_ADMIN_KEY"] = "k";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          data: [
            {
              start_time: 1766102400,
              results: [
                { amount: { value: 1.5 }, line_item: "gpt-x, input" },
                { amount: { value: 0.5 }, line_item: "gpt-x, output" },
              ],
            },
          ],
          has_more: false,
        }),
      ),
    );
    const u = await fetchOpenAiUsage();
    expect(u.totalUsd).toBe(2);
    expect(u.days).toHaveLength(1);
    expect(u.lines[0]?.name).toBe("gpt-x, input");
  });
  it("converts Anthropic cents to dollars", async () => {
    process.env["ANTHROPIC_ADMIN_KEY"] = "k";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          data: [
            {
              starting_at: "2026-12-18T00:00:00Z",
              results: [{ amount: "250", model: "claude-opus-5-5", description: "x" }],
            },
          ],
          has_more: false,
          next_page: null,
        }),
      ),
    );
    expect((await fetchAnthropicUsage()).totalUsd).toBe(2.5);
  });
  it("reports a rejected key without throwing", async () => {
    process.env["OPENAI_ADMIN_KEY"] = "k";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 401)),
    );
    expect((await fetchOpenAiUsage()).error).toMatch(/Admin key/);
  });
});

describe("Gmail reply queue", () => {
  it("keeps only threads whose newest message is not yours", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("oauth2.googleapis.com")) return json({ access_token: "at" });
        if (url.endsWith("threads") || url.includes("/threads?"))
          return json({ threads: [{ id: "a" }, { id: "b" }] });
        const sent = url.includes("/threads/b");
        return json({
          id: url.includes("/threads/a") ? "a" : "b",
          messages: [
            {
              id: "m",
              labelIds: sent ? ["SENT"] : ["INBOX"],
              internalDate: "1766102400000",
              snippet: "hello",
              payload: {
                headers: [
                  { name: "From", value: '"Sam" <sam@x.com>' },
                  { name: "Subject", value: "Quote" },
                ],
              },
            },
          ],
        });
      }),
    );
    process.env["GOOGLE_CLIENT_ID"] = "id";
    process.env["GOOGLE_CLIENT_SECRET"] = "secret";
    const mod = await import("@/integrations/supabase/client.server");
    (mod.supabaseAdmin as unknown as Record<string, unknown>)["from"] = () => {
      const q: Record<string, unknown> = {};
      q["select"] = () => q;
      q["eq"] = () => q;
      q["maybeSingle"] = async () => ({
        data: { refresh_token: "rt", scopes: "", account_email: null },
        error: null,
      });
      return q;
    };
    const items = await fetchReplyQueue("u1");
    expect(items.map((i) => i.id)).toEqual(["a"]);
    expect(items[0]?.from).toBe("Sam");
    expect(items[0]?.subject).toBe("Quote");
  });
});
