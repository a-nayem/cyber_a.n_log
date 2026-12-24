// Central seed: the starting data created once for a new account.
import { db, type Values } from "./db";
import { ymd } from "./metrics";

export interface Settings {
  theme: "dark" | "light";
  look: "dusk" | "glass";
  palette: "dusk" | "arctic" | "fjord" | "ember";
  background: "dunes" | "plain";
  density: "compact" | "comfortable";
  animations: boolean;
  sidebarCollapsed: boolean;
  searchNewTab: boolean;
  greeting: string;
  timeFormat: "24h" | "12h";
  dateFormat: "long" | "iso";
  language: "en";
  sprintStart: string;
  sprintEnd: string;
  targets: Record<string, number>;
  baselines: { followers: number; stars: number };
  githubUsername: string;
  githubRefreshMinutes: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  look: "dusk",
  palette: "dusk",
  background: "dunes",
  density: "compact",
  animations: true,
  sidebarCollapsed: false,
  searchNewTab: false,
  greeting: "Welcome back",
  timeFormat: "24h",
  dateFormat: "long",
  language: "en",
  sprintStart: "2026-12-20",
  sprintEnd: "2027-01-20",
  targets: {
    security_lab: 21,
    outreach: 35,
    content: 1,
    commits: 7,
    ai_build: 7,
    study: 7,
    academics: 7,
  },
  baselines: { followers: 4, stars: 2 },
  githubUsername: "a-nayem",
  githubRefreshMinutes: 15,
};

type PinSeed = [page: string, label: string, url: string, icon: string];
// Only well-known public addresses. BRACU Connect and USIS are left for the owner to add.
const PINS: PinSeed[] = [
  ["home", "GitHub", "https://github.com/a-nayem", "code"],
  ["home", "TryHackMe", "https://tryhackme.com", "shield"],
  ["home", "LinkedIn", "https://www.linkedin.com", "briefcase"],
  ["home", "Upwork", "https://www.upwork.com", "briefcase"],
  ["home", "Gmail", "https://mail.google.com", "mail"],
  ["home", "Google Classroom", "https://classroom.google.com", "graduation"],
  ["home", "Portfolio", "https://alifnayem.vercel.app", "globe"],
  ["home", "Claude", "https://claude.ai/new", "cpu"],
  ["tasks", "TryHackMe", "https://tryhackme.com", "shield"],
  ["tasks", "LinkedIn", "https://www.linkedin.com", "briefcase"],
  ["projects", "GitHub", "https://github.com", "code"],
  ["projects", "Vercel", "https://vercel.com", "rocket"],
  ["projects", "Supabase", "https://supabase.com", "database"],
  ["ai-lab", "LangGraph", "https://www.langchain.com/langgraph", "cpu"],
  ["ai-lab", "Qdrant", "https://qdrant.tech", "database"],
  ["ai-lab", "Ollama", "https://ollama.com", "cpu"],
  ["ai-lab", "Hugging Face", "https://huggingface.co", "cpu"],
  ["ai-lab", "arXiv", "https://arxiv.org", "file"],
  ["ai-lab", "OWASP", "https://owasp.org", "shield"],
  ["academics", "Classroom", "https://classroom.google.com", "graduation"],
  ["academics", "Docs", "https://docs.google.com", "file"],
  ["academics", "Drive", "https://drive.google.com", "folder"],
  ["academics", "Gmail", "https://mail.google.com", "mail"],
  ["academics", "Calendar", "https://calendar.google.com", "calendar"],
  ["academics", "Google Scholar", "https://scholar.google.com", "book"],
  ["updates", "Gmail", "https://mail.google.com", "mail"],
  ["updates", "Calendar", "https://calendar.google.com", "calendar"],
  ["updates", "GitHub notifications", "https://github.com/notifications", "code"],
  ["updates", "LinkedIn", "https://www.linkedin.com", "briefcase"],
  ["updates", "Upwork", "https://www.upwork.com", "briefcase"],
];

const DAILY: [string, string][] = [
  ["Three rooms", ""],
  ["Five outreach messages", ""],
  ["One GitHub commit", "commits"],
  ["One academic study block", ""],
];

const PORTFOLIO = [
  "Headline order",
  "Public flagship proof",
  "Outcome-focused metrics",
  "GitHub README consistency",
  "Freelance positioning",
  "Honest location information",
  "Technical understanding",
  "Distribution activity",
];

export const PROJECT_PROOF = [
  "Public source code",
  "Architecture README",
  "Tests",
  "Evaluation results",
  "Demo link",
];
export const ACADEMIC_ITEMS = [
  "Assignments",
  "Quizzes",
  "Midterm preparation",
  "Final preparation",
  "Compressed notes",
];

const PROJECTS: [string, boolean][] = [
  ["Trisien", true],
  ["leadpipe", false],
  ["INTERSPACE", false],
  ["ELUSIVE", false],
];
const COURSES = ["CSE320", "CSE220", "CSE250", "ECO101"];

const RECURRING: [string, string][] = [
  ["Room 1", "security_lab"],
  ["Room 2", "security_lab"],
  ["Room 3", "security_lab"],
  ["Send five outreach messages", "outreach"],
  ["Push one commit", "ai_build"],
  ["Academic study block", "academics"],
];

async function insert(table: string, rows: Values[]): Promise<{ id: string }[]> {
  const { data, error } = await db.from(table).insert(rows).select("id");
  if (error) throw error;
  return (data ?? []) as { id: string }[];
}

/** Creates the starting data once. Returns false when the account was already set up. */
export async function seedAccount(): Promise<boolean> {
  const { error } = await db.from("user_settings").insert({ settings: DEFAULT_SETTINGS });
  if (error) {
    if (error.code === "23505") return false;
    throw error;
  }
  const today = ymd(new Date());
  await insert(
    "pins",
    PINS.map(([page, label, url, icon], i) => ({ page, label, url, icon, sort_order: i })),
  );
  await insert(
    "tasks",
    RECURRING.map(([title, category]) => ({
      title,
      category,
      due_date: today,
      recurrence_rule: "daily",
    })),
  );
  const checklist: Values[] = [
    ...DAILY.map(([title, metric_key], i) => ({ kind: "daily", title, metric_key, sort_order: i })),
    ...PORTFOLIO.map((title, i) => ({ kind: "portfolio", title, sort_order: i })),
  ];
  const projects = await insert(
    "projects",
    PROJECTS.map(([name, is_flagship], i) => ({ name, is_flagship, sort_order: i })),
  );
  projects.forEach((p, pi) => {
    PROJECT_PROOF.forEach((title, i) =>
      checklist.push({ kind: "project_proof", parent_id: p.id, title, sort_order: i }),
    );
    if (PROJECTS[pi]?.[1]) {
      checklist.push({
        kind: "project_proof",
        parent_id: p.id,
        title: "Security controls note",
        sort_order: 9,
      });
    }
  });
  const courses = await insert(
    "courses",
    COURSES.map((code, i) => ({ code, sort_order: i })),
  );
  courses.forEach((c) =>
    ACADEMIC_ITEMS.forEach((title, i) =>
      checklist.push({ kind: "academic", parent_id: c.id, title, sort_order: i }),
    ),
  );
  // Every row in one insert must carry the same keys.
  await insert(
    "checklist_items",
    checklist.map((row) => ({ parent_id: null, metric_key: "", ...row })),
  );
  return true;
}
