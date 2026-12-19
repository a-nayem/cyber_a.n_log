// Public GitHub data, read straight from GitHub's public API in the browser. No sign-in is used,
// so only public information is available and GitHub limits how often it can be refreshed.
import { useQuery } from "@tanstack/react-query";

/** Accepts "a-nayem", "@a-nayem" or a profile link and returns just the username. */
export function normalizeGithubUsername(input: string): string {
  const stripped = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?github\.com\//i, "")
    .replace(/^@/, "");
  return stripped.split(/[/?#]/)[0] ?? "";
}

export class GithubError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function useGithub<T>(path: string | null, refreshMinutes = 15) {
  return useQuery({
    queryKey: ["github", path],
    enabled: path !== null,
    staleTime: refreshMinutes * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<T> => {
      const res = await fetch(`https://api.github.com${path ?? ""}`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) {
        const limited = res.status === 403 || res.status === 429;
        throw new GithubError(
          limited
            ? "GitHub's hourly limit for public data was reached. It resets within the hour."
            : res.status === 404
              ? "Not found on GitHub. Check the username or repository address."
              : "GitHub did not respond.",
          res.status,
        );
      }
      return (await res.json()) as T;
    },
  });
}

export function repoPath(url: string): string | null {
  const m = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

export interface GhUser {
  login: string;
  followers: number;
  public_repos: number;
  html_url: string;
}
export interface GhRepo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  pushed_at: string;
  default_branch: string;
}
export interface GhEvent {
  id: string;
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    commits?: { message: string }[];
    action?: string;
    ref_type?: string;
    ref?: string | null;
  };
}
export interface GhCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { date: string } | null };
}
export interface GhIssue {
  id: number;
  number: number;
  title: string;
  html_url: string;
  updated_at: string;
  repository_url?: string;
  pull_request?: unknown;
  user: { login: string } | null;
}
export interface GhRelease {
  id: number;
  name: string | null;
  tag_name: string;
  html_url: string;
  published_at: string | null;
}

export function describeEvent(e: GhEvent): string {
  switch (e.type) {
    case "PushEvent": {
      const first = e.payload.commits?.[0]?.message.split("\n")[0];
      return first ? `Pushed: ${first}` : "Pushed commits";
    }
    case "PullRequestEvent":
      return `Pull request ${e.payload.action ?? "updated"}`;
    case "IssuesEvent":
      return `Issue ${e.payload.action ?? "updated"}`;
    case "CreateEvent":
      return `Created ${e.payload.ref_type ?? "repository"}${e.payload.ref ? ` ${e.payload.ref}` : ""}`;
    case "WatchEvent":
      return "Starred";
    case "ForkEvent":
      return "Forked";
    case "ReleaseEvent":
      return "Published a release";
    case "IssueCommentEvent":
      return "Commented on an issue";
    default:
      return e.type.replace(/Event$/, "");
  }
}
