import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetGamificationSummary,
  getGetGamificationSummaryQueryKey,
  useListBadges,
  getListBadgesQueryKey,
  useSetFeaturedBadges,
  useGetGotas,
  useGetFeaturedBadges,
  getGetFeaturedBadgesQueryKey,
  type GameBadge,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Droplet, Flame, Sprout, Star, Lock, Check, Loader2, Coins } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

/* ══════════ Tarjeta de nivel de deshidratación + rachas ══════════ */

export function DehydrationCard({ userId }: { userId?: number }) {
  const { data: summary, isLoading } = useGetGamificationSummary(
    userId != null ? { userId } : undefined,
  );

  if (isLoading || !summary) {
    return <Skeleton className="h-44 w-full rounded-3xl" />;
  }

  const { level, streaks } = summary;
  const isSelf = summary.gotas != null;

  return (
    <div className="glass rounded-3xl overflow-hidden">
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-4xl filter drop-shadow-sm">{level.emoji}</span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nivel de deshidratación</p>
            <p className="text-lg font-heading font-black text-primary leading-tight truncate">{level.name}</p>
          </div>
          {isSelf && (
            <span className="flex items-center gap-1 bg-primary/10 text-primary rounded-full px-3 py-1 text-sm font-bold shrink-0">
              <Coins className="w-3.5 h-3.5" /> {summary.gotas}
            </span>
          )}
        </div>

        {/* Progreso en ml */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-bold text-foreground">{summary.totalMl.toLocaleString("es")} ml de lágrimas</span>
            {level.nextName != null && level.nextMinMl != null ? (
              <span className="text-muted-foreground">
                {level.nextName} a los {level.nextMinMl.toLocaleString("es")} ml
              </span>
            ) : (
              <span className="text-primary font-semibold">Rango máximo 🌊</span>
            )}
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary/70 to-primary transition-all duration-700"
              style={{ width: `${Math.max(4, Math.round((level.progress ?? 1) * 100))}%` }}
            />
          </div>
        </div>

        {/* Rachas bipolares */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 flex items-center gap-2.5">
            <Sprout className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-base font-black leading-none">{streaks.dryCurrent} <span className="text-xs font-semibold">días</span></p>
              <p className="text-[10px] text-muted-foreground leading-tight">Sequía · récord {streaks.dryBest}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-sky-500/10 border border-sky-500/20 p-3 flex items-center gap-2.5">
            <Flame className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-base font-black leading-none">{streaks.monsoonCurrent} <span className="text-xs font-semibold">días</span></p>
              <p className="text-[10px] text-muted-foreground leading-tight">Monzón · récord {streaks.monsoonBest}</p>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          {summary.badgesUnlocked}/{summary.badgesTotal} insignias del Arte de Llorar
        </p>
      </div>
    </div>
  );
}

/* ══════════ Chips de insignias destacadas ══════════ */

export function FeaturedBadgeChips({ badges, size = "sm" }: {
  badges: { id: string; name: string; emoji: string }[];
  size?: "sm" | "md";
}) {
  if (!badges || badges.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-0.5 align-middle">
      {badges.slice(0, 3).map(b => (
        <span
          key={b.id}
          title={b.name}
          className={size === "sm" ? "text-sm leading-none" : "text-lg leading-none"}
        >
          {b.emoji}
        </span>
      ))}
    </span>
  );
}

/** Mapa userId → insignias destacadas para listas (miembros de grupo, chat…). */
export function useFeaturedBadgesMap(userIds: number[]) {
  const key = useMemo(() => Array.from(new Set(userIds)).sort((a, b) => a - b).join(","), [userIds]);
  const { data } = useGetFeaturedBadges(
    { userIds: key },
    { query: { queryKey: getGetFeaturedBadgesQueryKey({ userIds: key }), enabled: key.length > 0 } },
  );
  return useMemo(() => {
    const map = new Map<number, { id: string; name: string; emoji: string }[]>();
    for (const entry of data ?? []) map.set(entry.userId, entry.badges);
    return map;
  }, [data]);
}

/* ══════════ Sección de insignias del perfil propio ══════════ */

const CATEGORY_LABELS: Record<string, string> = {
  volumen: "Volumen de llanto",
  mililitros: "Mililitros acumulados",
  intensidad: "Intensidad",
  horario: "Horarios del sollozo",
  tipos: "Tipos de lloro",
  duracion: "Duración",
  rachas: "Rachas bipolares",
  social: "Vida social del llanto",
  misterio: "Misterios",
  gotas: "Economía de gotas",
  especial: "Especiales",
};

export function BadgesSection() {
  const queryClient = useQueryClient();
  const { data: badges, isLoading } = useListBadges();
  const { data: summary } = useGetGamificationSummary();
  const setFeatured = useSetFeaturedBadges();

  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showLocked, setShowLocked] = useState(false);

  if (isLoading || !badges) {
    return <Skeleton className="h-40 w-full rounded-3xl" />;
  }

  const unlocked = badges.filter(b => b.unlockedAt != null);
  const locked = badges.filter(b => b.unlockedAt == null);
  const featuredIds = new Set((summary?.featuredBadges ?? []).map(b => b.id));

  function startSelecting() {
    setSelection((summary?.featuredBadges ?? []).map(b => b.id));
    setError(null);
    setSelecting(true);
  }

  function toggle(badge: GameBadge) {
    if (badge.unlockedAt == null) return;
    setSelection(prev => prev.includes(badge.id)
      ? prev.filter(id => id !== badge.id)
      : prev.length >= 3 ? prev : [...prev, badge.id]);
  }

  function save() {
    setError(null);
    setFeatured.mutate(
      { data: { badgeIds: selection } },
      {
        onSuccess: () => {
          setSelecting(false);
          queryClient.invalidateQueries({ queryKey: getGetGamificationSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListBadgesQueryKey() });
        },
        onError: (e: unknown) => setError((e as { message?: string })?.message ?? "No se pudo guardar"),
      },
    );
  }

  const grouped = (list: GameBadge[]) => {
    const byCat = new Map<string, GameBadge[]>();
    for (const b of list) {
      if (!byCat.has(b.category)) byCat.set(b.category, []);
      byCat.get(b.category)!.push(b);
    }
    return byCat;
  };

  return (
    <div className="glass rounded-3xl overflow-hidden">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Star className="w-4 h-4 text-primary" /> El Arte de Llorar
            </h2>
            <p className="text-xs text-muted-foreground">
              {unlocked.length} de {badges.length} insignias desbloqueadas
            </p>
          </div>
          {!selecting ? (
            <button
              type="button"
              onClick={startSelecting}
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Elegir 3 destacadas
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => setSelecting(false)} className="text-xs text-muted-foreground hover:underline">
                Cancelar
              </button>
              <button
                type="button"
                onClick={save}
                disabled={setFeatured.isPending}
                className="text-xs font-bold bg-primary text-primary-foreground rounded-full px-3 py-1.5 flex items-center gap-1 disabled:opacity-50"
              >
                {setFeatured.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                Guardar ({selection.length}/3)
              </button>
            </div>
          )}
        </div>

        {selecting && (
          <p className="text-xs bg-primary/8 border border-primary/20 text-primary rounded-xl px-3 py-2">
            Toca hasta 3 insignias desbloqueadas: aparecerán junto a tu foto en los grupos.
          </p>
        )}
        {error && <p className="text-xs text-red-500">{error}</p>}

        {/* Desbloqueadas */}
        {unlocked.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Aún no tienes insignias. Registra tu primer lloro para empezar 🌱
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unlocked.map(b => {
              const isFeatured = selecting ? selection.includes(b.id) : featuredIds.has(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selecting && toggle(b)}
                  title={`${b.name} — ${b.description}${b.unlockedAt ? ` (desbloqueada el ${format(new Date(b.unlockedAt), "d MMM yyyy", { locale: es })})` : ""}`}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-all ${
                    isFeatured
                      ? "border-primary bg-primary/10 text-primary shadow-sm"
                      : "border-border/50 bg-card hover:border-primary/40"
                  } ${selecting ? "cursor-pointer active:scale-95" : "cursor-default"}`}
                >
                  <span className="text-base leading-none">{b.emoji}</span>
                  <span className="truncate max-w-[9rem]">{b.name}</span>
                  {isFeatured && <Star className="w-3 h-3 fill-current shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Bloqueadas */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowLocked(!showLocked)}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5"
          >
            <Lock className="w-3 h-3" />
            {showLocked ? "Ocultar" : "Ver"} las {locked.length} por desbloquear
          </button>
          {showLocked && (
            <div className="mt-3 space-y-4">
              {Array.from(grouped(locked).entries()).map(([cat, list]) => (
                <div key={cat}>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
                    {CATEGORY_LABELS[cat] ?? cat}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map(b => (
                      <span
                        key={b.id}
                        title={b.description}
                        className="flex items-center gap-1.5 rounded-full border border-dashed border-border/50 bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground/70"
                      >
                        <span className="text-base leading-none grayscale opacity-60">{b.emoji}</span>
                        <span className="truncate max-w-[9rem]">{b.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ══════════ Monedero de gotas (perfil propio) ══════════ */

export function GotasCard() {
  const { data } = useGetGotas();
  const [showAll, setShowAll] = useState(false);

  if (!data) return null;
  const txs = showAll ? data.transactions : data.transactions.slice(0, 5);

  return (
    <div className="glass rounded-3xl overflow-hidden">
      <div className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Droplet className="w-4 h-4 text-primary" fill="currentColor" /> Tus gotas
          </h2>
          <span className="text-xl font-black text-primary">{data.balance} 💧</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Gana gotas registrando lloros, consolando a otros y jugando a los misterios. Gástalas en temas y pañuelos premium.
        </p>
        {data.transactions.length > 0 && (
          <div className="space-y-1.5 border-t border-border/30 pt-3">
            {txs.map(tx => (
              <div key={tx.id} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground truncate mr-2">{describeTx(tx.reason)}</span>
                <span className={`font-bold shrink-0 ${tx.amount >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500"}`}>
                  {tx.amount >= 0 ? "+" : ""}{tx.amount} 💧
                </span>
              </div>
            ))}
            {data.transactions.length > 5 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="text-xs text-primary font-semibold hover:underline">
                {showAll ? "Ver menos" : `Ver ${data.transactions.length - 5} más`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function describeTx(reason: string): string {
  if (reason.startsWith("lloro-diario")) return "Bono del primer lloro del día";
  if (reason.startsWith("lloro:")) return "Lloro registrado";
  if (reason.startsWith("foto:")) return "Foto añadida";
  if (reason.startsWith("colaboracion:")) return "Respuesta como colaborador";
  if (reason.startsWith("reaccion-dada")) return "Reacción enviada";
  if (reason.startsWith("reaccion-recibida")) return "Reacción recibida";
  if (reason.startsWith("panuelo-premium:panuelo_seda")) return "Pañuelo de seda enviado";
  if (reason.startsWith("panuelo-premium:panuelo_oro")) return "Pañuelo de oro enviado";
  if (reason.startsWith("gota-publicada")) return "Gota publicada en el Charco";
  if (reason.startsWith("misterio-creado")) return "Misterio creado";
  if (reason.startsWith("misterio-deduccion")) return "Deducción en un misterio";
  if (reason.startsWith("misterio-participante")) return "Alguien jugó tu misterio";
  if (reason.startsWith("desbloqueo:")) return "Tema desbloqueado";
  return reason;
}
