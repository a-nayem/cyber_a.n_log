import { describe, expect, it } from "vitest";

import { normalizeGithubUsername } from "@/lib/empire/github";

describe("normalizeGithubUsername", () => {
  it("keeps a plain username", () => {
    expect(normalizeGithubUsername("a-nayem")).toBe("a-nayem");
  });

  it("strips a leading @ and spaces", () => {
    expect(normalizeGithubUsername("  @a-nayem ")).toBe("a-nayem");
  });

  it("reduces profile and repository links to the username", () => {
    expect(normalizeGithubUsername("github.com/a-nayem")).toBe("a-nayem");
    expect(normalizeGithubUsername("https://github.com/a-nayem/")).toBe("a-nayem");
    expect(normalizeGithubUsername("https://www.github.com/a-nayem/cyber_a.n_log?tab=readme")).toBe(
      "a-nayem",
    );
  });

  it("returns an empty string for empty input", () => {
    expect(normalizeGithubUsername("")).toBe("");
  });
});
