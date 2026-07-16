import { Moon, Sun } from "lucide-react";
import { useTheme, type ThemeColor } from "@/contexts/theme";

const COLORS: { value: ThemeColor; label: string; swatch: string; swatchDark: string }[] = [
  {
    value: "purple",
    label: "Morado",
    swatch: "hsl(270 50% 60%)",
    swatchDark: "hsl(270 50% 65%)",
  },
  {
    value: "blue",
    label: "Azul",
    swatch: "hsl(220 75% 55%)",
    swatchDark: "hsl(220 75% 65%)",
  },
];

export function ThemeToggle() {
  const { color, mode, setColor, setMode } = useTheme();

  return (
    <div className="space-y-5">
      {/* Color palette */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Color</p>
        <div className="flex gap-3">
          {COLORS.map((c) => {
            const isActive = color === c.value;
            const swatch = mode === "dark" ? c.swatchDark : c.swatch;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                  isActive
                    ? "border-primary shadow-sm bg-primary/8 text-primary"
                    : "border-border/50 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
                aria-pressed={isActive}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0 shadow-sm ring-2 ring-white/20"
                  style={{ background: swatch }}
                />
                {c.label}
                {isActive && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-primary shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Light / Dark toggle */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Apariencia</p>
        <div className="flex gap-3">
          {(["light", "dark"] as const).map((m) => {
            const isActive = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                  isActive
                    ? "border-primary shadow-sm bg-primary/8 text-primary"
                    : "border-border/50 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
                aria-pressed={isActive}
              >
                {m === "light"
                  ? <Sun className="w-4 h-4 shrink-0" />
                  : <Moon className="w-4 h-4 shrink-0" />}
                {m === "light" ? "Claro" : "Oscuro"}
                {isActive && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-primary shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live preview chip */}
      <div className="flex items-center gap-2.5 rounded-xl bg-primary/8 border border-primary/20 px-3 py-2.5">
        <span
          className="w-3.5 h-3.5 rounded-full shrink-0"
          style={{ background: mode === "dark" ? COLORS.find(c => c.value === color)!.swatchDark : COLORS.find(c => c.value === color)!.swatch }}
        />
        <span className="text-xs text-primary font-medium">
          {COLORS.find(c => c.value === color)?.label}{" · "}
          {mode === "light" ? "Modo claro" : "Modo oscuro"}
        </span>
      </div>
    </div>
  );
}
