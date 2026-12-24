import type { ReactNode } from "react";
import { format } from "date-fns";
import {
  BookOpen,
  Briefcase,
  Calendar,
  Code2,
  Cpu,
  Database,
  FileText,
  Folder,
  Globe,
  GraduationCap,
  Link2,
  Mail,
  Rocket,
  Shield,
  Unplug,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useRows } from "@/lib/empire/db";
import { useSettings } from "@/lib/empire/settings";

/** True when the Glass look is active; components change their structure, not just colours. */
export function useGlass() {
  return useSettings().settings.look === "glass";
}

export const PIN_ICON_MAP: Record<string, LucideIcon> = {
  link: Link2,
  code: Code2,
  shield: Shield,
  briefcase: Briefcase,
  mail: Mail,
  graduation: GraduationCap,
  rocket: Rocket,
  database: Database,
  cpu: Cpu,
  file: FileText,
  folder: Folder,
  calendar: Calendar,
  book: BookOpen,
  globe: Globe,
};

export function PinStrip({ page }: { page: string }) {
  const glass = useGlass();
  const { data } = useRows("pins", "sort_order");
  const pins = (data ?? []).filter((p) => p.page === page && p.visible).slice(0, 12);
  if (pins.length === 0) return null;
  return (
    <nav aria-label="Pinned links" className="flex flex-wrap gap-1.5">
      {pins.map((p) => {
        const Icon = PIN_ICON_MAP[p.icon] ?? Link2;
        return (
          <a
            key={p.id}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className={cn(
              "inline-flex items-center gap-1.5 text-foreground/85 transition-colors duration-150 hover:text-foreground",
              glass
                ? "h-9 rounded-full border border-white/10 bg-white/5 px-4 text-[13px] hover:bg-white/10"
                : "pill-outline h-8 rounded-md px-3 text-xs hover:bg-hover",
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            {p.label}
          </a>
        );
      })}
    </nav>
  );
}

export function PageHeader({
  title,
  purpose,
  page,
  actions,
}: {
  title: string;
  purpose: string;
  page: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl leading-8 font-medium tracking-tight">{title}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{purpose}</p>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      <PinStrip page={page} />
    </header>
  );
}

export function Panel({
  title,
  icon: Icon,
  aside,
  children,
  className,
}: {
  title?: string;
  icon?: LucideIcon;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const glass = useGlass();
  if (glass) {
    return (
      <section className={cn("rounded-3xl border bg-card p-6", className)}>
        {title ? (
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="min-w-0 truncate text-xl font-normal tracking-tight">{title}</h2>
            <div className="flex shrink-0 items-center gap-2">
              {aside}
              {Icon ? (
                <span className="grid size-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-muted-foreground">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
        {children}
      </section>
    );
  }
  return (
    <section className={cn("rounded-3xl border bg-card", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-2 px-6 pt-5 pb-2">
          <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-medium">
            {Icon ? <Icon className="size-5 shrink-0 text-champagne" aria-hidden /> : null}
            <span className="truncate">{title}</span>
          </h2>
          {aside}
        </div>
      ) : null}
      <div className="px-6 pt-1 pb-6">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-4 text-center text-sm text-muted-foreground">{children}</p>;
}

export function Tag({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "primary" | "champagne" | "warning" | "success" | "danger";
}) {
  const glass = useGlass();
  const tones = {
    muted: "border-input/70 text-muted-foreground",
    primary: "border-primary/35 bg-primary/10 text-primary",
    champagne: "border-champagne/35 bg-champagne/10 text-champagne",
    warning: "border-warning/35 bg-warning/10 text-warning",
    success: "border-success/35 bg-success/10 text-success",
    danger: "border-destructive/40 bg-destructive/10 text-destructive",
  };
  const soft = {
    muted: "bg-white/8 text-muted-foreground",
    primary: "bg-primary/15 text-primary",
    champagne: "bg-champagne/15 text-champagne",
    warning: "bg-warning/15 text-warning",
    success: "bg-success/15 text-success",
    danger: "bg-destructive/15 text-destructive",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center text-[11px] leading-4 font-medium whitespace-nowrap",
        glass
          ? cn("rounded-full px-2.5 py-1", soft[tone])
          : cn("rounded-md border px-2 py-0.5", tones[tone]),
      )}
    >
      {children}
    </span>
  );
}

/** Marks information that comes from GitHub rather than being typed in by hand. */
export function SourceTag({
  source,
}: {
  source: "GitHub" | "Gmail" | "Calendar" | "OpenAI" | "Anthropic" | "manual";
}) {
  return (
    <Tag>
      <span className="font-mono text-[10px] tracking-wide uppercase">
        {source === "manual" ? "Manual" : source}
      </span>
    </Tag>
  );
}

export function Bar({
  value,
  max,
  tone = "primary",
}: {
  value: number;
  max: number;
  tone?: "primary" | "champagne" | "success" | "muted";
}) {
  const glass = useGlass();
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const bg =
    tone === "champagne"
      ? "bg-champagne"
      : tone === "success"
        ? "bg-success"
        : tone === "muted"
          ? "bg-muted-foreground"
          : "bg-primary";
  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-full",
        glass ? "h-2 bg-white/8" : "h-1.5 bg-border",
      )}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full", bg, glass && "glass-glow")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Disconnected({ name, hint }: { name: string; hint: string }) {
  return (
    <div className="rounded-xl border border-dashed bg-field px-4 py-3 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Unplug className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        {name} is not connected
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export const stamp = (iso: string) => format(new Date(iso), "d MMM, HH:mm");
export const day = (d: string) => format(new Date(`${d}T00:00:00`), "d MMM yyyy");

/** Statistic. Dusk: a flat row. Glass: a tile with the label on top, a large light number and a status pill. */
export function StatCard({
  icon: Icon,
  label,
  value,
  of,
  note,
  flag,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  of?: number;
  note?: string;
  flag?: string;
  className?: string;
}) {
  const glass = useGlass();
  if (glass) {
    return (
      <div
        className={cn(
          "flex min-h-40 flex-col justify-between gap-4 rounded-3xl border bg-tile p-5",
          flag && "border-warning/40",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">{label}</p>
          <Icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-5xl leading-none font-light tracking-tight tabular-nums">
              {value}
              {of !== undefined ? (
                <span className="ml-1.5 text-base font-normal text-muted-foreground">/ {of}</span>
              ) : null}
            </p>
            {flag ? (
              <Tag tone="warning">{flag}</Tag>
            ) : note ? (
              <Tag tone="primary">{note}</Tag>
            ) : null}
          </div>
          {of !== undefined ? <Bar value={value} max={of} /> : null}
        </div>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-3xl border bg-card px-5 py-4",
        flag && "border-warning/50",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[13px] text-foreground/85">
          <Icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{label}</span>
        </p>
        {note ? <p className="mt-0.5 text-[11px] text-muted-foreground">{note}</p> : null}
        {flag ? <p className="mt-0.5 text-[11px] font-medium text-warning">{flag}</p> : null}
      </div>
      <p className="shrink-0 text-3xl font-medium tabular-nums">
        {value}
        {of !== undefined ? <span className="text-sm text-muted-foreground"> / {of}</span> : null}
      </p>
    </div>
  );
}
