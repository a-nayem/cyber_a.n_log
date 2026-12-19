import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  BrainCircuit,
  Bell,
  ChartNoAxesCombined,
  Command as CommandIcon,
  Crown,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Plus,
  Search,
  Settings2,
  SquareCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Starfield } from "@/components/empire/Starfield";
import { supabase } from "@/integrations/supabase/client";
import { useDb, useRows, type Values } from "@/lib/empire/db";
import { experimentFields, leadFields, taskFields } from "@/lib/empire/fields";
import { resolveSearch, ymd } from "@/lib/empire/metrics";
import { useSession } from "@/lib/empire/session";
import { useSettings } from "@/lib/empire/settings";
import { cn } from "@/lib/utils";
import { RecordDialog } from "./RecordDialog";

export const NAV = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/tasks", label: "Tasks", icon: SquareCheck },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/ai-lab", label: "AI Lab", icon: BrainCircuit },
  { to: "/academics", label: "Academics", icon: GraduationCap },
  { to: "/progress", label: "Progress", icon: ChartNoAxesCombined },
  { to: "/updates", label: "Updates", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings2 },
] as const;

interface QuickActions {
  /** Opens the task form; pass a row with an id to edit it. */
  openTask: (initial?: Values) => void;
  openLead: () => void;
  openExperiment: () => void;
  openPalette: () => void;
  runSearch: (query: string) => void;
}
const Ctx = createContext<QuickActions | null>(null);
export function useQuickActions(): QuickActions {
  const v = useContext(Ctx);
  if (!v) throw new Error("useQuickActions must be used inside the app shell");
  return v;
}

export function GlobalSearch({ className, large }: { className?: string; large?: boolean }) {
  const { runSearch } = useQuickActions();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        runSearch(q);
        setQ("");
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" />
      <Input
        id="global-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search Google or enter a web address"
        placeholder="Search Google or enter a web address   /"
        className={cn("pl-11", large ? "h-12 text-base" : "h-10")}
        autoComplete="off"
      />
    </form>
  );
}

function Clock() {
  const { settings } = useSettings();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return (
    <time
      dateTime={now.toISOString()}
      className="hidden font-mono text-xs whitespace-nowrap text-foreground/70 md:block"
    >
      {format(now, settings.dateFormat === "iso" ? "yyyy-MM-dd" : "EEE d MMM")} ·{" "}
      {format(now, settings.timeFormat === "12h" ? "h:mm a" : "HH:mm")}
    </time>
  );
}

function NavLinks({
  collapsed,
  onNavigate,
  bottom = false,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  bottom?: boolean;
}) {
  const items = NAV.map((item, i) => ({ item, i })).filter(
    ({ item }) => (item.to === "/settings") === bottom,
  );
  return (
    <nav
      aria-label={bottom ? "Settings" : "Pages"}
      className={cn("space-y-1 px-3", bottom ? "pb-1" : "flex-1 pt-2")}
    >
      {items.map(({ item, i }) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.to === "/" }}
          title={`${item.label} (Alt+${i + 1})`}
          onClick={onNavigate}
          className={cn(
            "group relative flex h-11 items-center gap-3 rounded-2xl text-[15px] text-muted-foreground transition-colors duration-150 hover:bg-white/6 hover:text-foreground",
            collapsed ? "justify-center px-0" : "px-4",
          )}
          activeProps={{
            className: "brand-fade text-foreground! font-medium hover:bg-transparent",
            "aria-current": "page",
          }}
        >
          <item.icon className="size-5 shrink-0" />
          <span className={cn("truncate", collapsed ? "sr-only" : "")}>{item.label}</span>
          <span
            className={cn(
              "ml-auto font-mono text-[10px] opacity-50",
              collapsed ? "sr-only" : "hidden lg:inline",
            )}
          >
            {i + 1}
          </span>
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { settings, save, failed } = useSettings();
  const { data: session } = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const d = useDb();
  const pins = useRows("pins", "sort_order");
  const projects = useRows("projects", "sort_order");

  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [task, setTask] = useState<Values | null>(null);
  const [lead, setLead] = useState(false);
  const [experiment, setExperiment] = useState(false);

  // Appearance settings are applied to the whole document.
  useEffect(() => {
    const el = document.documentElement;
    el.classList.add("dark"); // EMPIRE is dark-only
    el.dataset["accent"] = settings.accent;
    el.dataset["bg"] = settings.background;
    el.dataset["density"] = settings.density;
    el.dataset["anim"] = settings.animations ? "on" : "off";
  }, [settings.accent, settings.background, settings.density, settings.animations]);

  const runSearch = useCallback(
    (query: string) => {
      const target = resolveSearch(query);
      if (target)
        window.open(target.href, settings.searchNewTab ? "_blank" : "_self", "noreferrer");
    },
    [settings.searchNewTab],
  );

  const actions = useMemo<QuickActions>(
    () => ({
      openTask: (initial) => setTask(initial ?? {}),
      openLead: () => setLead(true),
      openExperiment: () => setExperiment(true),
      openPalette: () => setPalette(true),
      runSearch,
    }),
    [runSearch],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const n = Number(e.key);
        const item = Number.isInteger(n) && n >= 1 ? NAV[n - 1] : undefined;
        if (item) {
          e.preventDefault();
          void navigate({ to: item.to });
          return;
        }
        const pin = (pins.data ?? []).find(
          (p) => p.shortcut !== "" && p.shortcut.toLowerCase() === e.key.toLowerCase(),
        );
        if (pin) {
          e.preventDefault();
          window.open(pin.url, "_blank", "noreferrer");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, pins.data]);

  const pick = (fn: () => void) => {
    setPalette(false);
    setPaletteQuery("");
    fn();
  };
  const user = session?.user;
  const collapsed = settings.sidebarCollapsed;
  const here = NAV.find((n) => (n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)));
  const taskId = typeof task?.["id"] === "string" ? task["id"] : null;

  return (
    <Ctx.Provider value={actions}>
      <div className="page-backdrop h-screen p-2 text-foreground md:p-5">
        <div className="app-frame flex h-full gap-2.5 overflow-hidden rounded-[28px] p-2.5 md:gap-3 md:p-3">
          <aside
            className={cn(
              "hidden shrink-0 flex-col rounded-3xl bg-sidebar md:flex",
              collapsed ? "w-[4.75rem]" : "w-60",
            )}
          >
            <div
              className={cn(
                "flex h-20 items-center",
                collapsed ? "justify-center" : "gap-2.5 px-6",
              )}
            >
              <Crown className="size-6 shrink-0 text-primary" aria-hidden />
              {collapsed ? null : (
                <span className="text-lg font-medium tracking-[0.14em]">EMPIRE</span>
              )}
            </div>
            <NavLinks collapsed={collapsed} />
            <NavLinks collapsed={collapsed} bottom />
            <button
              type="button"
              onClick={() => save({ sidebarCollapsed: !collapsed })}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "mx-3 mt-1 mb-3 flex h-11 items-center gap-3 rounded-2xl text-sm text-muted-foreground transition-colors hover:bg-white/6 hover:text-foreground",
                collapsed ? "justify-center" : "px-4",
              )}
            >
              <PanelLeft className="size-5 shrink-0" />
              {collapsed ? null : "Collapse"}
            </button>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <header className="flex min-h-12 shrink-0 items-center gap-2 px-1 md:gap-3 md:px-2">
              <Button
                variant="secondary"
                size="icon"
                className="size-10 md:hidden"
                aria-label="Open navigation"
                onClick={() => setDrawer(true)}
              >
                <Menu className="size-[18px]" />
              </Button>
              <p
                className="hidden shrink-0 font-mono text-xs text-foreground/70 lg:block"
                aria-label="Current page"
              >
                ~/empire<span className="opacity-60">/</span>
                <span className="text-foreground">
                  {here ? here.label.toLowerCase().replace(" ", "-") : ""}
                </span>
              </p>
              {pathname === "/" ? (
                <div className="flex-1" />
              ) : (
                <GlobalSearch className="ml-0 max-w-md min-w-0 flex-1 lg:ml-3" />
              )}
              {pathname === "/" ? null : <div className="hidden flex-1 sm:block" />}
              <Clock />
              <div className="ml-1 flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-10 gap-1.5 px-4 text-foreground/80"
                  onClick={() => setPalette(true)}
                  aria-label="Open command palette"
                >
                  <CommandIcon className="size-4" />
                  <span className="hidden sm:inline">Commands</span>
                  <kbd className="hidden rounded-full bg-white/8 px-1.5 font-mono text-[10px] sm:inline">
                    Ctrl K
                  </kbd>
                </Button>
                <Button asChild variant="secondary" size="icon" className="size-10">
                  <Link to="/updates" aria-label="Open updates">
                    <Bell className="size-[18px]" />
                  </Link>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="size-10 overflow-hidden p-0"
                      aria-label="Account menu"
                    >
                      {user?.image ? (
                        <img src={user.image} alt="" className="size-full object-cover" />
                      ) : (
                        <User className="size-[18px]" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="truncate font-normal">
                      <span className="block truncate font-medium">
                        {user?.name ?? user?.email ?? "Signed in"}
                      </span>
                      {user?.name && user.email ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {user.email}
                        </span>
                      ) : null}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={async () => {
                        const { error } = await supabase.auth.signOut();
                        if (error) {
                          toast.error("Sign-out did not finish. Try again.");
                          return;
                        }
                        await navigate({ to: "/auth", replace: true });
                      }}
                    >
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl">
              {pathname === "/" ? <Starfield scrollRef={mainRef} /> : null}
              <main ref={mainRef} className="relative h-full overflow-y-auto">
                <div className="mx-auto max-w-[1400px] p-1 md:p-2">
                  {failed ? (
                    <p className="mb-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
                      Your saved data could not be loaded. Reload the page to try again.
                    </p>
                  ) : null}
                  {children}
                </div>
              </main>
            </div>
          </div>
        </div>
      </div>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col gap-0 rounded-r-3xl border-0 bg-sidebar p-0"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Go to a page</SheetDescription>
          <div className="flex h-20 items-center gap-2.5 px-6">
            <Crown className="size-6 text-primary" aria-hidden />
            <span className="text-lg font-medium tracking-[0.14em]">EMPIRE</span>
          </div>
          <NavLinks collapsed={false} onNavigate={() => setDrawer(false)} />
          <NavLinks collapsed={false} bottom onNavigate={() => setDrawer(false)} />
          <div className="h-3" />
        </SheetContent>
      </Sheet>

      <CommandDialog open={palette} onOpenChange={setPalette}>
        <CommandInput
          placeholder="Type a command, page or pin…"
          value={paletteQuery}
          onValueChange={setPaletteQuery}
        />
        <CommandList>
          <CommandEmpty>No matching command.</CommandEmpty>
          <CommandGroup heading="Actions">
            <CommandItem onSelect={() => pick(() => setTask({}))}>
              <Plus /> Create a task
            </CommandItem>
            <CommandItem onSelect={() => pick(() => setLead(true))}>
              <Plus /> Log an outreach lead
            </CommandItem>
            <CommandItem onSelect={() => pick(() => setExperiment(true))}>
              <Plus /> Log an AI experiment
            </CommandItem>
            {paletteQuery.trim() !== "" ? (
              <CommandItem
                value={`search google ${paletteQuery}`}
                onSelect={() => pick(() => runSearch(paletteQuery))}
              >
                <Search /> Search Google for “{paletteQuery.trim()}”
              </CommandItem>
            ) : (
              <CommandItem
                value="search google"
                onSelect={() => pick(() => document.getElementById("global-search")?.focus())}
              >
                <Search /> Search Google
                <CommandShortcut>/</CommandShortcut>
              </CommandItem>
            )}
          </CommandGroup>
          <CommandGroup heading="Go to">
            {NAV.map((item, i) => (
              <CommandItem
                key={item.to}
                value={`go to ${item.label}`}
                onSelect={() => pick(() => void navigate({ to: item.to }))}
              >
                <item.icon /> {item.label}
                <CommandShortcut>Alt+{i + 1}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          {(pins.data ?? []).length > 0 ? (
            <CommandGroup heading="Pins">
              {(pins.data ?? []).map((p) => (
                <CommandItem
                  key={p.id}
                  value={`pin ${p.label} ${p.page} ${p.id}`}
                  onSelect={() => pick(() => window.open(p.url, "_blank", "noreferrer"))}
                >
                  <span className="truncate">{p.label}</span>
                  <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                    {p.page}
                    {p.shortcut ? ` · Alt+${p.shortcut}` : ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </CommandDialog>

      <RecordDialog
        open={task !== null}
        onOpenChange={(o) => !o && setTask(null)}
        title={taskId ? "Edit task" : "New task"}
        fields={taskFields(projects.data ?? [])}
        initial={{
          category: "security_lab",
          priority: "medium",
          recurrence_rule: "none",
          due_date: ymd(new Date()),
          ...task,
        }}
        onSubmit={async (v) => {
          if (taskId) await d.update("tasks", taskId, v);
          else await d.insert("tasks", v);
        }}
        onDelete={taskId ? async () => void (await d.remove("tasks", taskId)) : undefined}
      />
      <RecordDialog
        open={lead}
        onOpenChange={setLead}
        title="Log outreach lead"
        fields={leadFields}
        initial={{ date_sent: ymd(new Date()), status: "sent", channel: "LinkedIn" }}
        onSubmit={async (v) => {
          const res = await d.insert("outreach_leads", v);
          const row = res?.[0];
          if (row) {
            await d.insert("activity_log", {
              kind: "lead",
              title: `Outreach to ${String(v["name"])}`,
              category: "outreach",
              ref_id: row["id"],
              occurred_on: v["date_sent"],
            });
          }
        }}
      />
      <RecordDialog
        open={experiment}
        onOpenChange={setExperiment}
        title="Log AI experiment"
        fields={experimentFields}
        initial={{ run_on: ymd(new Date()), version: "v1" }}
        onSubmit={async (v) => {
          const res = await d.insert("experiments", v);
          const row = res?.[0];
          if (row) {
            await d.insert("activity_log", {
              kind: "experiment",
              title: `Experiment: ${String(v["title"])}`,
              category: "ai_build",
              ref_id: row["id"],
              occurred_on: v["run_on"],
            });
          }
        }}
      />
    </Ctx.Provider>
  );
}
