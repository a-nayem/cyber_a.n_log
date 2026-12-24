import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Settings } from "@/lib/empire/seed";

type Look = Settings["look"];
type Palette = Settings["palette"];

const LOOKS: readonly { id: Look; name: string; note: string }[] = [
  { id: "dusk", name: "Dusk & Sand", note: "Flat graphite panels, thin borders, dune contours" },
  {
    id: "glass",
    name: "Glass",
    note: "Frosted translucent panels, large soft corners, light glow",
  },
];

/** Swatches show the real palette: background, panel, accent, secondary accent, text. */
const PALETTES: readonly { id: Palette; name: string; swatches: readonly string[] }[] = [
  {
    id: "dusk",
    name: "Dusk & Sand",
    swatches: ["#1D1C20", "#252326", "#79B9B7", "#D2B995", "#EEE9E1"],
  },
  {
    id: "arctic",
    name: "Arctic Harbor",
    swatches: ["#0D1E30", "#14293D", "#8DBBD8", "#A9BDC9", "#E8EFF3"],
  },
  {
    id: "fjord",
    name: "Fjord Teal",
    swatches: ["#0A2230", "#0F2F3E", "#5CD3E0", "#9FE3D0", "#E6F4F6"],
  },
  {
    id: "ember",
    name: "Ember",
    swatches: ["#1E1A18", "#28221F", "#D9895A", "#E8C27A", "#F1E8DF"],
  },
];

function LookPreview({ look }: { look: Look }) {
  const glass = look === "glass";
  return (
    <div
      aria-hidden
      className="relative h-20 w-full overflow-hidden rounded-xl border border-border"
      style={{
        background: glass
          ? "radial-gradient(120% 90% at 10% 0%, color-mix(in oklab, var(--primary) 30%, var(--background)), var(--background) 70%)"
          : "var(--background)",
      }}
    >
      <div
        className={cn(
          "absolute inset-x-3 top-3 bottom-0 border border-b-0",
          glass ? "rounded-t-2xl" : "rounded-t-md",
        )}
        style={
          glass
            ? {
                background: "linear-gradient(158deg, oklch(1 0 0 / 0.14), oklch(1 0 0 / 0.03))",
                borderColor: "oklch(1 0 0 / 0.16)",
              }
            : { background: "var(--card)", borderColor: "var(--border)" }
        }
      >
        <div className="m-2.5 h-1.5 w-10 rounded-full" style={{ background: "var(--primary)" }} />
        <div className="mx-2.5 h-1.5 w-16 rounded-full bg-foreground/25" />
      </div>
    </div>
  );
}

function Option({
  selected,
  onSelect,
  label,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={cn(
        "relative flex flex-col gap-3 rounded-2xl border p-3 text-left transition-colors",
        selected ? "border-primary bg-primary/10" : "border-border bg-tile/50 hover:bg-hover",
      )}
    >
      {children}
      {selected ? (
        <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3" aria-hidden />
        </span>
      ) : null}
    </button>
  );
}

export function LookPicker({ value, onChange }: { value: Look; onChange: (v: Look) => void }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-2">
      {LOOKS.map((l) => (
        <Option key={l.id} selected={value === l.id} onSelect={() => onChange(l.id)} label={l.name}>
          <LookPreview look={l.id} />
          <span>
            <span className="block text-sm font-medium">{l.name}</span>
            <span className="block text-xs text-muted-foreground">{l.note}</span>
          </span>
        </Option>
      ))}
    </div>
  );
}

export function PalettePicker({
  value,
  onChange,
}: {
  value: Palette;
  onChange: (v: Palette) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Colour palette" className="grid gap-3 sm:grid-cols-2">
      {PALETTES.map((p) => (
        <Option key={p.id} selected={value === p.id} onSelect={() => onChange(p.id)} label={p.name}>
          <span className="flex h-10 overflow-hidden rounded-xl border border-border">
            {p.swatches.map((c) => (
              <span key={c} className="flex-1" style={{ background: c }} />
            ))}
          </span>
          <span className="block text-sm font-medium">{p.name}</span>
        </Option>
      ))}
    </div>
  );
}
