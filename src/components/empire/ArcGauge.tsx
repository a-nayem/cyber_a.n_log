/** Glass look: a half-circle gauge with a tick scale, a glowing gradient arc and a large light value. */
export function ArcGauge({ percent }: { percent: number }) {
  const r = 70;
  const len = Math.PI * r;
  const ticks = Array.from({ length: 41 }, (_, i) => i);
  return (
    <svg viewBox="0 0 200 124" className="w-full max-w-64" role="img" aria-label={`${percent}%`}>
      <defs>
        <linearGradient id="gauge-fill" x1="0" x2="1" y1="0" y2="0">
          <stop
            offset="0%"
            style={{ stopColor: "color-mix(in oklab, var(--primary) 70%, white)" }}
          />
          <stop offset="100%" style={{ stopColor: "var(--primary)" }} />
        </linearGradient>
      </defs>
      {ticks.map((i) => {
        const a = Math.PI - (i / 40) * Math.PI;
        const on = (i / 40) * 100 <= percent && percent > 0;
        const x1 = 100 + Math.cos(a) * 82;
        const y1 = 102 - Math.sin(a) * 82;
        const x2 = 100 + Math.cos(a) * (i % 5 === 0 ? 92 : 88);
        const y2 = 102 - Math.sin(a) * (i % 5 === 0 ? 92 : 88);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            strokeWidth="1.4"
            strokeLinecap="round"
            style={{
              stroke: on
                ? "color-mix(in oklab, var(--primary) 75%, transparent)"
                : "oklch(1 0 0 / 0.14)",
            }}
          />
        );
      })}
      <path
        d="M30 102 A70 70 0 0 1 170 102"
        fill="none"
        strokeWidth="14"
        strokeLinecap="round"
        style={{ stroke: "oklch(1 0 0 / 0.08)" }}
      />
      <path
        d="M30 102 A70 70 0 0 1 170 102"
        fill="none"
        strokeWidth="14"
        strokeLinecap="round"
        stroke="url(#gauge-fill)"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - percent / 100)}
        className="glass-glow-svg"
        opacity={percent > 0 ? 1 : 0}
      />
      <text
        x="100"
        y="88"
        textAnchor="middle"
        className="fill-foreground text-[34px] font-light tracking-tight"
      >
        {percent}%
      </text>
      <text
        x="100"
        y="108"
        textAnchor="middle"
        className="fill-muted-foreground text-[8px] tracking-[0.22em]"
      >
        TODAY
      </text>
    </svg>
  );
}
