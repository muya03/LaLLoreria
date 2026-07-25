import { useState } from "react";
import { Moon, Sun, Lock, Loader2, Droplet } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetShop, usePurchaseShopItem, getGetShopQueryKey, getGetGotasQueryKey } from "@workspace/api-client-react";
import { useTheme, type ThemeColor } from "@/contexts/theme";

const COLORS: { value: ThemeColor; label: string; swatch: string; swatchDark: string; shopKey?: string }[] = [
  { value: "purple", label: "Morado", swatch: "hsl(270 50% 60%)", swatchDark: "hsl(270 50% 65%)" },
  { value: "blue", label: "Azul", swatch: "hsl(220 75% 55%)", swatchDark: "hsl(220 75% 65%)" },
  { value: "red", label: "Rojo Pasión", swatch: "hsl(0 72% 51%)", swatchDark: "hsl(0 72% 62%)", shopKey: "theme_red" },
  { value: "yellow", label: "Amarillo Sol", swatch: "hsl(40 95% 42%)", swatchDark: "hsl(45 90% 55%)", shopKey: "theme_yellow" },
  { value: "green", label: "Verde Esperanza", swatch: "hsl(152 60% 36%)", swatchDark: "hsl(152 55% 48%)", shopKey: "theme_green" },
];

export function ThemeToggle() {
  const { color, mode, setColor, setMode } = useTheme();
  const queryClient = useQueryClient();
  const { data: shop } = useGetShop();
  const purchase = usePurchaseShopItem();
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);

  const ownedKeys = new Set(shop?.items.filter(i => i.owned).map(i => i.key) ?? []);
  const itemByKey = (key: string) => shop?.items.find(i => i.key === key);

  function handlePick(c: (typeof COLORS)[number]) {
    setShopError(null);
    if (!c.shopKey || ownedKeys.has(c.shopKey)) {
      setConfirmKey(null);
      setColor(c.value);
      return;
    }
    // Tema premium sin desbloquear: primer toque pide confirmación
    if (confirmKey !== c.shopKey) {
      setConfirmKey(c.shopKey);
      return;
    }
    purchase.mutate(
      { data: { itemKey: c.shopKey } },
      {
        onSuccess: () => {
          setConfirmKey(null);
          setColor(c.value);
          queryClient.invalidateQueries({ queryKey: getGetShopQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetGotasQueryKey() });
        },
        onError: (err: unknown) => {
          setConfirmKey(null);
          setShopError((err as { message?: string })?.message ?? "No se pudo desbloquear el tema");
        },
      },
    );
  }

  return (
    <div className="space-y-5">
      {/* Color palette */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Color</p>
          {shop && (
            <span className="text-xs font-semibold text-primary flex items-center gap-1">
              <Droplet className="w-3 h-3" fill="currentColor" /> {shop.balance} gotas
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {COLORS.map((c) => {
            const isActive = color === c.value;
            const swatch = mode === "dark" ? c.swatchDark : c.swatch;
            const locked = !!c.shopKey && !ownedKeys.has(c.shopKey);
            const item = c.shopKey ? itemByKey(c.shopKey) : undefined;
            const confirming = confirmKey === c.shopKey && locked;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => handlePick(c)}
                disabled={purchase.isPending && confirming}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                  isActive
                    ? "border-primary shadow-sm bg-primary/8 text-primary"
                    : confirming
                    ? "border-amber-400 bg-amber-400/10 text-amber-600 dark:text-amber-400"
                    : "border-border/50 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
                aria-pressed={isActive}
              >
                <span
                  className={`w-4 h-4 rounded-full shrink-0 shadow-sm ring-2 ring-white/20 ${locked ? "opacity-60" : ""}`}
                  style={{ background: swatch }}
                />
                {c.label}
                {locked && (
                  purchase.isPending && confirming
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : confirming
                    ? <span className="text-xs font-bold whitespace-nowrap">¿Gastar {item?.cost ?? 150} 💧?</span>
                    : <span className="flex items-center gap-1 text-xs font-semibold whitespace-nowrap">
                        <Lock className="w-3 h-3" /> {item?.cost ?? 150} 💧
                      </span>
                )}
                {isActive && <span className="ml-auto w-2 h-2 rounded-full bg-primary shrink-0" />}
              </button>
            );
          })}
        </div>
        {shopError && <p className="text-xs text-red-500 mt-2">{shopError}</p>}
        {confirmKey && !purchase.isPending && (
          <p className="text-xs text-muted-foreground mt-2">Vuelve a tocar el tema para confirmar el desbloqueo.</p>
        )}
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
