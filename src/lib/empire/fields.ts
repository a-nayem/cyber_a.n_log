import { CATEGORIES, LEAD_STAGES } from "./metrics";

export interface Field {
  name: string;
  label: string;
  type: "text" | "textarea" | "date" | "number" | "select" | "url" | "bool";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  half?: boolean;
}

const opts = (list: readonly { key: string; label: string }[]) =>
  list.map((o) => ({ value: o.key, label: o.label }));

export const PAGES = [
  { key: "home", label: "Home" },
  { key: "tasks", label: "Tasks" },
  { key: "projects", label: "Projects" },
  { key: "ai-lab", label: "AI Lab" },
  { key: "academics", label: "Academics" },
  { key: "progress", label: "Progress" },
  { key: "updates", label: "Updates" },
  { key: "settings", label: "Settings" },
] as const;

export const PRIORITIES = [
  { key: "high", label: "High" },
  { key: "medium", label: "Medium" },
  { key: "low", label: "Low" },
] as const;

export const RECURRENCE = [
  { key: "none", label: "Does not repeat" },
  { key: "daily", label: "Every day" },
  { key: "weekdays", label: "Weekdays" },
  { key: "weekly", label: "Every week" },
] as const;

export const taskFields = (projects: { id: string; name: string }[]): Field[] => [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "category", label: "Category", type: "select", options: opts(CATEGORIES), half: true },
  { name: "priority", label: "Priority", type: "select", options: opts(PRIORITIES), half: true },
  { name: "due_date", label: "Due date", type: "date", half: true },
  {
    name: "recurrence_rule",
    label: "Repeats",
    type: "select",
    options: opts(RECURRENCE),
    half: true,
  },
  { name: "minutes", label: "Time spent (minutes)", type: "number", half: true },
  {
    name: "project_id",
    label: "Project",
    type: "select",
    half: true,
    options: [
      { value: "", label: "No project" },
      ...projects.map((p) => ({ value: p.id, label: p.name })),
    ],
  },
  { name: "description", label: "Description", type: "textarea" },
  { name: "notes", label: "Notes / write-up trail", type: "textarea" },
];

export const leadFields: Field[] = [
  { name: "name", label: "Name", type: "text", required: true, half: true },
  { name: "company", label: "Company", type: "text", half: true },
  {
    name: "channel",
    label: "Channel",
    type: "text",
    half: true,
    placeholder: "LinkedIn, Upwork, email",
  },
  { name: "date_sent", label: "Date sent", type: "date", required: true, half: true },
  { name: "status", label: "Status", type: "select", options: opts(LEAD_STAGES) },
  { name: "notes", label: "Notes", type: "textarea" },
];

export const experimentFields: Field[] = [
  { name: "title", label: "Experiment", type: "text", required: true },
  { name: "version", label: "Version", type: "text", half: true },
  { name: "model", label: "Model", type: "text", half: true },
  { name: "run_on", label: "Date", type: "date", required: true, half: true },
  { name: "objective", label: "Objective", type: "textarea" },
  { name: "prompt", label: "Prompt", type: "textarea" },
  { name: "config", label: "Configuration", type: "textarea" },
  { name: "observations", label: "Observations", type: "textarea" },
];

export const evaluationFields: Field[] = [
  { name: "system", label: "System", type: "text", required: true, half: true },
  { name: "version", label: "Version", type: "text", half: true },
  { name: "pass_rate", label: "Pass rate (%)", type: "number", half: true },
  { name: "failure_rate", label: "Failure rate (%)", type: "number", half: true },
  { name: "latency_ms", label: "Latency (ms)", type: "number", half: true },
  { name: "cost_per_task", label: "Cost per task (USD)", type: "number", half: true },
  { name: "run_on", label: "Date", type: "date", required: true, half: true },
  { name: "notes", label: "Notes", type: "textarea" },
];

export const redTeamFields: Field[] = [
  { name: "target_system", label: "Target system", type: "text", required: true, half: true },
  {
    name: "category",
    label: "Type",
    type: "select",
    half: true,
    options: [
      { value: "prompt_injection", label: "Prompt injection" },
      { value: "jailbreak", label: "Jailbreak" },
      { value: "data_exfiltration", label: "Data exfiltration" },
      { value: "other", label: "Other" },
    ],
  },
  { name: "technique", label: "Technique", type: "text" },
  { name: "attempt", label: "Attempted test", type: "textarea" },
  {
    name: "result",
    label: "Result",
    type: "select",
    half: true,
    options: [
      { value: "blocked", label: "Blocked" },
      { value: "partial", label: "Partial bypass" },
      { value: "bypassed", label: "Bypassed" },
    ],
  },
  { name: "tested_on", label: "Date", type: "date", required: true, half: true },
  { name: "observations", label: "Observations", type: "textarea" },
];

export const labItemFields = (titleLabel: string, subtitleLabel: string): Field[] => [
  { name: "title", label: titleLabel, type: "text", required: true, half: true },
  { name: "subtitle", label: subtitleLabel, type: "text", half: true },
  { name: "url", label: "Link", type: "url" },
  { name: "notes", label: "Notes", type: "textarea" },
];

export const courseFields: Field[] = [
  { name: "code", label: "Course code", type: "text", required: true, half: true },
  { name: "title", label: "Course title", type: "text", half: true },
  { name: "classroom_url", label: "Classroom link", type: "url" },
  { name: "next_deadline_title", label: "Next deadline", type: "text", half: true },
  { name: "next_deadline", label: "Deadline date", type: "date", half: true },
  { name: "exam_title", label: "Exam", type: "text", half: true, placeholder: "Midterm, Final" },
  { name: "exam_date", label: "Exam date", type: "date", half: true },
];

export const projectFields: Field[] = [
  { name: "name", label: "Name", type: "text", required: true, half: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    half: true,
    options: [
      { value: "planned", label: "Planned" },
      { value: "active", label: "Active" },
      { value: "paused", label: "Paused" },
      { value: "shipped", label: "Shipped" },
    ],
  },
  { name: "description", label: "Description", type: "textarea" },
  { name: "start_date", label: "Start date", type: "date", half: true },
  { name: "target_date", label: "Target date", type: "date", half: true },
  {
    name: "repo_url",
    label: "Repository address",
    type: "url",
    placeholder: "https://github.com/owner/repo",
  },
  { name: "deploy_url", label: "Deployment address", type: "url" },
  { name: "is_flagship", label: "Flagship project", type: "bool" },
  { name: "notes", label: "Notes", type: "textarea" },
];

export const PIN_ICONS = [
  "link",
  "code",
  "shield",
  "briefcase",
  "mail",
  "graduation",
  "rocket",
  "database",
  "cpu",
  "file",
  "folder",
  "calendar",
  "book",
  "globe",
];

export const pinFields: Field[] = [
  { name: "label", label: "Label", type: "text", required: true, half: true },
  { name: "page", label: "Page", type: "select", options: opts(PAGES), half: true },
  { name: "url", label: "Link", type: "url", required: true },
  { name: "group_name", label: "Group", type: "text", half: true },
  {
    name: "icon",
    label: "Icon",
    type: "select",
    half: true,
    options: PIN_ICONS.map((i) => ({ value: i, label: i })),
  },
  {
    name: "shortcut",
    label: "Shortcut key (Alt + key)",
    type: "text",
    half: true,
    placeholder: "g",
  },
  { name: "sort_order", label: "Order", type: "number", half: true },
  { name: "visible", label: "Show in the page strip", type: "bool" },
];

export const checklistItemFields = (detailLabel: string): Field[] => [
  { name: "title", label: "Item", type: "text", required: true },
  { name: "detail", label: detailLabel, type: "textarea" },
];
