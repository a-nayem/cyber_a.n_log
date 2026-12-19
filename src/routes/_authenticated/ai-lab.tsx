import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { Checklist } from "@/components/empire/Checklist";
import { AiUsagePanel } from "@/components/empire/integrations";
import { CrudSection, type Column } from "@/components/empire/CrudSection";
import { PageHeader, Panel, SourceTag, Tag } from "@/components/empire/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDb, useRows } from "@/lib/empire/db";
import {
  evaluationFields,
  experimentFields,
  labItemFields,
  redTeamFields,
} from "@/lib/empire/fields";
import { pageHead } from "@/lib/empire/head";
import { cn } from "@/lib/utils";

const TABS = [
  ["experiments", "Experiments"],
  ["evaluations", "Evaluation table"],
  ["red-team", "Red-team log"],
  ["models", "Models and providers"],
  ["workflows", "Agents and workflows"],
  ["explain", "Explain-it cards"],
  ["research", "Research"],
] as const;
type Tab = (typeof TABS)[number][0];

export const Route = createFileRoute("/_authenticated/ai-lab")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => {
    const t = s["tab"];
    return TABS.some(([k]) => k === t) ? { tab: t as Tab } : {};
  },
  head: () =>
    pageHead(
      "AI Lab",
      "AI engineering workspace: experiments, evaluations, red-team records and references.",
    ),
  component: AiLabPage,
});

const link: NonNullable<Column["render"]> = (r) =>
  r["url"] ? (
    <a
      href={String(r["url"])}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="text-primary hover:underline"
    >
      open
    </a>
  ) : (
    <span className="text-muted-foreground">–</span>
  );

const num =
  (key: string, suffix = ""): NonNullable<Column["render"]> =>
  (r) =>
    r[key] === null || r[key] === undefined ? (
      <span className="text-muted-foreground">–</span>
    ) : (
      `${String(r[key])}${suffix}`
    );

function AiLabPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: Tab = search.tab ?? "experiments";
  return (
    <div>
      <PageHeader
        title="AI Lab"
        purpose="Experiment records, evaluations and technical references. EMPIRE stores records only; it does not run models or agents."
        page="ai-lab"
      />
      <div role="tablist" aria-label="AI Lab sections" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() =>
              navigate({
                to: ".",
                search: k === "experiments" ? {} : { tab: k },
              })
            }
            className={cn(
              "h-9 rounded-full px-5 text-sm transition-colors",
              tab === k
                ? "brand-fill font-medium"
                : "pill-dark text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "experiments" ? <Experiments /> : null}
      {tab === "evaluations" ? (
        <CrudSection
          table="evaluations"
          noun="evaluation"
          fields={evaluationFields}
          orderBy="run_on"
          empty="No evaluation results recorded yet. Add the numbers from a real evaluation run."
          toolbar={<span>· provider usage and cost are on the Models and providers tab</span>}
          columns={[
            { key: "run_on", label: "Date", mono: true },
            { key: "system", label: "System" },
            { key: "version", label: "Version", mono: true },
            {
              key: "pass_rate",
              label: "Pass rate",
              mono: true,
              render: num("pass_rate", "%"),
            },
            {
              key: "failure_rate",
              label: "Failure rate",
              mono: true,
              render: num("failure_rate", "%"),
            },
            {
              key: "latency_ms",
              label: "Latency",
              mono: true,
              render: num("latency_ms", " ms"),
            },
            {
              key: "cost_per_task",
              label: "Cost / task",
              mono: true,
              render: num("cost_per_task", " USD"),
            },
            {
              key: "source",
              label: "Source",
              render: () => <SourceTag source="manual" />,
            },
            { key: "notes", label: "Notes", wide: true },
          ]}
        />
      ) : null}
      {tab === "red-team" ? (
        <CrudSection
          table="red_team_entries"
          noun="red-team entry"
          fields={redTeamFields}
          orderBy="tested_on"
          empty="No red-team tests recorded yet. Log prompt-injection and jailbreak attempts here."
          columns={[
            { key: "tested_on", label: "Date", mono: true },
            { key: "target_system", label: "Target" },
            {
              key: "category",
              label: "Type",
              render: (r) => <Tag>{String(r["category"]).replace("_", " ")}</Tag>,
            },
            { key: "technique", label: "Technique", wide: true },
            { key: "attempt", label: "Attempted test", wide: true },
            {
              key: "result",
              label: "Result",
              render: (r) => (
                <Tag
                  tone={
                    r["result"] === "blocked"
                      ? "success"
                      : r["result"] === "bypassed"
                        ? "danger"
                        : "warning"
                  }
                >
                  {String(r["result"])}
                </Tag>
              ),
            },
            { key: "observations", label: "Observations", wide: true },
          ]}
        />
      ) : null}
      {tab === "models" ? (
        <div className="space-y-4">
          <Panel title="Provider usage and cost" aside={<SourceTag source="OpenAI" />}>
            <AiUsagePanel />
          </Panel>
          <CrudSection
            table="lab_items"
            noun="model"
            fields={labItemFields("Model", "Provider")}
            filter={(r) => r["kind"] === "model"}
            defaults={{ kind: "model" }}
            empty="No models recorded. Add the models and providers you use, with endpoint references and configuration notes."
            columns={[
              { key: "title", label: "Model", mono: true },
              { key: "subtitle", label: "Provider" },
              { key: "url", label: "Endpoint reference", render: link },
              { key: "notes", label: "Configuration notes", wide: true },
            ]}
          />
        </div>
      ) : null}
      {tab === "workflows" ? (
        <CrudSection
          table="lab_items"
          noun="workflow record"
          fields={labItemFields("Agent or workflow", "Framework")}
          filter={(r) => r["kind"] === "workflow"}
          defaults={{ kind: "workflow" }}
          empty="No agent or workflow records. These are notes and external references; nothing is executed here."
          columns={[
            { key: "title", label: "Agent or workflow" },
            { key: "subtitle", label: "Framework" },
            { key: "url", label: "Reference", render: link },
            {
              key: "notes",
              label: "Configuration and execution notes",
              wide: true,
            },
          ]}
        />
      ) : null}
      {tab === "explain" ? <ExplainCards /> : null}
      {tab === "research" ? (
        <CrudSection
          table="lab_items"
          noun="reference"
          fields={labItemFields("Title", "Type (paper, tool, dataset, docs)")}
          filter={(r) => r["kind"] === "research"}
          defaults={{ kind: "research" }}
          empty="No research references saved yet."
          columns={[
            { key: "title", label: "Title", wide: true },
            { key: "subtitle", label: "Type" },
            { key: "url", label: "Link", render: link },
            { key: "notes", label: "Notes", wide: true },
          ]}
        />
      ) : null}
    </div>
  );
}

function Experiments() {
  const rows = useRows("experiments", "run_on", false);
  const [compare, setCompare] = useState("none");
  const titles = [...new Set((rows.data ?? []).map((r) => r.title))];
  const versions = (rows.data ?? [])
    .filter((r) => r.title === compare)
    .sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));
  return (
    <div className="space-y-3">
      {compare !== "none" && versions.length > 0 ? (
        <Panel title={`Version comparison — ${compare}`}>
          <div
            className="grid gap-3"
            style={{
              gridTemplateColumns: `repeat(${Math.min(versions.length, 3)}, minmax(0, 1fr))`,
            }}
          >
            {versions.map((v) => (
              <div
                key={v.id}
                className="min-w-0 space-y-2 border-l pl-3 text-xs first:border-l-0 first:pl-0"
              >
                <p className="font-mono text-sm font-medium">
                  {v.version} <span className="text-muted-foreground">· {v.run_on}</span>
                </p>
                {(["model", "objective", "prompt", "config", "observations"] as const).map((k) => (
                  <div key={k}>
                    <p className="text-muted-foreground capitalize">{k}</p>
                    <p
                      className={cn(
                        "whitespace-pre-wrap",
                        (k === "prompt" || k === "config" || k === "model") && "font-mono",
                      )}
                    >
                      {v[k] || "–"}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
      <CrudSection
        table="experiments"
        noun="experiment"
        fields={experimentFields}
        orderBy="run_on"
        empty="No experiments logged yet. Record the objective, prompt, configuration and what you observed."
        toolbar={
          titles.length > 0 ? (
            <Select value={compare} onValueChange={setCompare}>
              <SelectTrigger className="h-7 w-52 text-xs" aria-label="Compare versions">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Compare versions of…</SelectItem>
                {titles.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
        columns={[
          { key: "run_on", label: "Date", mono: true },
          { key: "title", label: "Experiment" },
          { key: "version", label: "Version", mono: true },
          { key: "model", label: "Model", mono: true },
          { key: "objective", label: "Objective", wide: true },
          { key: "observations", label: "Observations", wide: true },
        ]}
      />
    </div>
  );
}

function ExplainCards() {
  const items = useRows("checklist_items", "sort_order");
  const d = useDb();
  const [system, setSystem] = useState("");
  const [layer, setLayer] = useState("");
  const systems = [
    ...new Set((items.data ?? []).filter((i) => i.kind === "explain").map((i) => i.group_label)),
  ];
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        One card per shipped system, one entry per layer. Tick a layer only when you can explain it
        without looking at reference material.
      </p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!system.trim() || !layer.trim()) return;
          await d.insert("checklist_items", {
            kind: "explain",
            group_label: system.trim().slice(0, 80),
            title: layer.trim().slice(0, 200),
          });
          setSystem("");
          setLayer("");
        }}
      >
        <Input
          value={system}
          onChange={(e) => setSystem(e.target.value)}
          placeholder="System name"
          aria-label="System name"
          className="h-8 w-48"
        />
        <Input
          value={layer}
          onChange={(e) => setLayer(e.target.value)}
          placeholder="First layer (e.g. retrieval)"
          aria-label="First layer"
          className="h-8 w-60"
        />
        <Button type="submit" size="sm">
          Add card
        </Button>
      </form>
      {systems.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          No explain-it cards yet. Add one for each system you have shipped.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {systems.map((s) => (
            <Panel key={s} title={s}>
              <Checklist
                kind="explain"
                group={s}
                addPlaceholder="Add layer"
                detailLabel="Layer notes and self-test questions"
              />
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
