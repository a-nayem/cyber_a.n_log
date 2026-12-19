import { describe, expect, it } from "vitest";
import {
  dayProgress,
  funnelCounts,
  furthestBehind,
  needsDiagnostic,
  nextDueDate,
  resolveSearch,
  sprintInfo,
  weeklyMetrics,
} from "@/lib/empire/metrics";

describe("search", () => {
  it("opens Google results for a query", () => {
    expect(resolveSearch("prompt injection owasp")).toEqual({
      kind: "search",
      href: "https://www.google.com/search?q=prompt%20injection%20owasp",
    });
  });
  it("navigates directly for URL-like input", () => {
    expect(resolveSearch("github.com/a-nayem")).toEqual({
      kind: "url",
      href: "https://github.com/a-nayem",
    });
    expect(resolveSearch("https://arxiv.org")?.kind).toBe("url");
    expect(resolveSearch("langgraph")?.kind).toBe("search");
  });
});

describe("recurring tasks", () => {
  it("generates the next daily occurrence", () => {
    expect(nextDueDate("2026-12-21", "daily", "2026-12-21")).toBe("2026-12-22");
  });
  it("moves an overdue daily task to tomorrow", () => {
    expect(nextDueDate("2026-12-18", "daily", "2026-12-21")).toBe("2026-12-22");
  });
  it("skips the weekend for weekday tasks", () => {
    expect(nextDueDate("2026-12-18", "weekdays", "2026-12-18")).toBe("2026-12-21");
  });
  it("repeats weekly and never for one-off tasks", () => {
    expect(nextDueDate("2026-12-21", "weekly", "2026-12-21")).toBe("2026-12-28");
    expect(nextDueDate("2026-12-21", "none", "2026-12-21")).toBeNull();
  });
});

describe("home progress", () => {
  it("is the share of today's tasks and daily checklist items done", () => {
    const tasks = [
      { status: "done", due_date: "2026-12-21", completed_at: "2026-12-21T05:00:00" },
      { status: "todo", due_date: "2026-12-21", completed_at: null },
      { status: "todo", due_date: "2026-12-25", completed_at: null },
    ];
    expect(dayProgress(tasks, ["a", "b"], ["a"], "2026-12-21")).toBe(50);
    expect(dayProgress([], [], [], "2026-12-21")).toBe(0);
  });
});

describe("weekly metrics", () => {
  const input = {
    log: [
      { kind: "task", category: "security_lab", occurred_on: "2026-12-21" },
      { kind: "task", category: "security_lab", occurred_on: "2026-12-23" },
      { kind: "task", category: "security_lab", occurred_on: "2026-12-14" },
    ],
    leads: [{ date_sent: "2026-12-22" }],
    completions: [],
    commitItemIds: [],
    targets: {},
  };
  const metrics = weeklyMetrics(input, "2026-12-21");
  it("counts this week's rooms against 21 and outreach against 35", () => {
    expect(metrics.find((m) => m.key === "security_lab")).toMatchObject({ actual: 2, target: 21 });
    expect(metrics.find((m) => m.key === "outreach")).toMatchObject({ actual: 1, target: 35 });
  });
  it("picks the metric furthest behind target", () => {
    expect(furthestBehind(metrics)?.actual).toBe(0);
  });
  it("asks for a cause when an active metric is zero by mid-week", () => {
    const zero = { key: "content", label: "LinkedIn posts", actual: 0, target: 1 };
    expect(needsDiagnostic(zero, new Date(2026, 11, 22), [])).toBe(false);
    expect(needsDiagnostic(zero, new Date(2026, 11, 23), [])).toBe(true);
    expect(
      needsDiagnostic(zero, new Date(2026, 11, 23), [
        { week_start: "2026-12-21", metric: "content" },
      ]),
    ).toBe(false);
    expect(needsDiagnostic({ ...zero, actual: 1 }, new Date(2026, 11, 23), [])).toBe(false);
  });
});

describe("outreach funnel and sprint", () => {
  it("counts later stages in earlier ones", () => {
    const f = funnelCounts([
      { status: "sent" },
      { status: "replied" },
      { status: "contract" },
      { status: "closed_lost" },
    ]);
    expect(f.map((s) => s.count)).toEqual([4, 2, 1, 1, 1, 1]);
  });
  it("counts days remaining in the sprint", () => {
    expect(sprintInfo("2026-12-20", "2027-01-20", "2026-12-21").remaining).toBe(30);
  });
});
