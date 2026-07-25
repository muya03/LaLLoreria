import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import {
  useGetFeed,
  getGetFeedQueryKey,
  useCreateDrop,
  useSendReaction,
  useGetGotas,
  getGetGotasQueryKey,
  type FeedItem,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Droplet, Send, Loader2, Users, Search, Sparkles } from "lucide-react";

const INTENSITY_EMOJI: Record<number, string> = {
  1: "🥲", 2: "🥲", 3: "😢", 4: "😢", 5: "😭",
  6: "😭", 7: "🌧️", 8: "🌧️", 9: "🌊", 10: "🌊",
};

const FREE_REACTIONS: { kind: string; emoji: string; label: string; criesOnly?: boolean }[] = [
  { kind: "panuelo", emoji: "🤧", label: "Pañuelo" },
  { kind: "abrazo", emoji: "🫂", label: "Abrazo" },
  { kind: "yotambien", emoji: "💧", label: "Yo también", criesOnly: true },
];

const PREMIUM_REACTIONS: { kind: string; emoji: string; label: string; cost: number }[] = [
  { kind: "panuelo_seda", emoji: "🎀", label: "Pañuelo de seda", cost: 25 },
  { kind: "panuelo_oro", emoji: "👑", label: "Pañuelo de oro", cost: 60 },
];

function DropComposer() {
  const queryClient = useQueryClient();
  const createDrop = useCreateDrop();
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setError(null);
    createDrop.mutate(
      { data: { content: trimmed } },
      {
        onSuccess: () => {
          setContent("");
          queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetGotasQueryKey() });
        },
        onError: (err: unknown) => setError((err as { message?: string })?.message ?? "No se pudo publicar"),
      },
    );
  }

  return (
    <form onSubmit={submit} className="glass rounded-3xl p-4 space-y-2">
      <div className="flex items-center gap-2">
        <input
          value={content}
          onChange={e => setContent(e.target.value)}
          maxLength={280}
          placeholder="Suelta una gota… ¿cómo estás hoy?"
          className="flex-1 bg-white/40 dark:bg-white/5 border border-border/50 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-primary/50 transition-colors"
        />
        <button
          type="submit"
          disabled={createDrop.isPending || !content.trim()}
          className="w-10 h-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95 transition-all glow-primary"
          aria-label="Publicar gota"
        >
          {createDrop.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
      {content.length > 200 && (
        <p className="text-[10px] text-muted-foreground text-right">{content.length}/280</p>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </form>
  );
}

function ReactionBar({ item }: { item: FeedItem }) {
  const queryClient = useQueryClient();
  const sendReaction = useSendReaction();
  const [error, setError] = useState<string | null>(null);
  const [premiumOpen, setPremiumOpen] = useState(false);

  function react(kind: string) {
    setError(null);
    sendReaction.mutate(
      { data: { targetType: item.kind, targetId: item.id, kind } as any },
      {
        onSuccess: () => {
          setPremiumOpen(false);
          queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetGotasQueryKey() });
        },
        onError: (err: unknown) => {
          setPremiumOpen(false);
          setError((err as { message?: string })?.message ?? "No se pudo reaccionar");
        },
      },
    );
  }

  const counts = (item.reactions ?? {}) as Record<string, number>;
  const mine = new Set(item.myReactions ?? []);
  const premiumCount = (counts["panuelo_seda"] ?? 0) + (counts["panuelo_oro"] ?? 0);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 flex-wrap">
        {FREE_REACTIONS.filter(r => !r.criesOnly || item.kind === "cry").map(r => {
          const active = mine.has(r.kind);
          const count = counts[r.kind] ?? 0;
          return (
            <button
              key={r.kind}
              type="button"
              onClick={() => react(r.kind)}
              disabled={sendReaction.isPending}
              title={r.kind === "yotambien" ? `${r.label} (+5 ml para su dueño)` : r.label}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95 ${
                active
                  ? "border-primary bg-primary/12 text-primary"
                  : "border-border/50 bg-white/25 dark:bg-white/5 text-muted-foreground hover:border-primary/40"
              }`}
            >
              <span className="text-sm leading-none">{r.emoji}</span>
              {count > 0 && <span>{count}</span>}
            </button>
          );
        })}

        {/* Pañuelos premium */}
        <Popover open={premiumOpen} onOpenChange={setPremiumOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={sendReaction.isPending}
              title="Pañuelos premium"
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95 ${
                premiumCount > 0
                  ? "border-amber-400/60 bg-gradient-to-r from-amber-200/40 to-yellow-100/30 dark:from-amber-500/20 dark:to-yellow-500/10 text-amber-700 dark:text-amber-300"
                  : "border-border/50 bg-white/25 dark:bg-white/5 text-muted-foreground hover:border-amber-400/60"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {premiumCount > 0 && <span>{premiumCount}</span>}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={6} className="w-[min(16rem,calc(100vw-1.5rem))] p-2 rounded-2xl glass-strong border-border/40">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-2 pt-1 pb-2">
              Para lloros de proporciones épicas
            </p>
            {PREMIUM_REACTIONS.map(r => (
              <button
                key={r.kind}
                type="button"
                onClick={() => react(r.kind)}
                disabled={sendReaction.isPending || mine.has(r.kind)}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-white/15 transition-colors disabled:opacity-50 text-left"
              >
                <span className={`text-xl ${r.kind === "panuelo_oro" ? "animate-pulse" : ""}`}>{r.emoji}</span>
                <span className="flex-1 font-medium">{r.label}</span>
                <span className="text-xs font-bold text-primary shrink-0">
                  {mine.has(r.kind) ? "Enviado ✓" : `${r.cost} 💧`}
                </span>
              </button>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

function FeedCard({ item }: { item: FeedItem }) {
  const initials = (item.userName ?? "?").substring(0, 2).toUpperCase();
  const timeAgo = formatDistanceToNow(new Date(item.createdAt), { addSuffix: true, locale: es });

  return (
    <div className="glass rounded-3xl overflow-hidden">
      <div className="p-4 space-y-3">
        {/* Cabecera */}
        <div className="flex items-center gap-2.5">
          <Avatar className="w-9 h-9 shrink-0">
            <AvatarImage src={item.userImageUrl ?? undefined} className="object-cover" />
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate">{item.userName}</p>
            <p className="text-[11px] text-muted-foreground">
              {item.userHandle ? `@${item.userHandle} · ` : ""}{timeAgo}
            </p>
          </div>
          {item.kind === "drop" && (
            <span className="text-lg shrink-0" title="Gota">🫧</span>
          )}
          {item.kind === "cry" && item.collaboratorUserId != null && (
            <span className="w-6 h-6 rounded-full bg-accent/40 flex items-center justify-center shrink-0" title="Lloro compartido">
              <Users className="w-3.5 h-3.5 text-accent-foreground" />
            </span>
          )}
        </div>

        {/* Contenido */}
        {item.kind === "drop" ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{item.content}</p>
        ) : (
          <Link href={`/cry/${item.id}`}>
            <div className="cursor-pointer group">
              <div className="flex items-center gap-3">
                <span className="text-3xl filter drop-shadow-sm">{INTENSITY_EMOJI[item.intensity ?? 5] ?? "😭"}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold group-hover:text-primary transition-colors">
                    Lloró con intensidad {item.intensity}/10
                    {item.tearMl != null && <span className="text-muted-foreground font-medium"> · {item.tearMl} ml</span>}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {item.mystery && !item.mystery.iGuessed && !item.mystery.isMine
                      ? "El motivo es un misterio… 🕵️"
                      : item.reason || item.cryType || "Sin motivo declarado"}
                  </p>
                </div>
              </div>
              {item.photoPath && (
                <img
                  src={`/api/storage${item.photoPath}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="mt-2.5 w-full max-h-72 object-cover rounded-2xl"
                />
              )}
              {item.mystery && (
                <div className={`mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  item.mystery.iGuessed || item.mystery.isMine
                    ? "border-border/50 bg-muted/40 text-muted-foreground"
                    : "border-primary/40 bg-primary/8 text-primary animate-pulse"
                }`}>
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  {item.mystery.isMine
                    ? `Tu misterio · ${item.mystery.totalGuesses} deducciones`
                    : item.mystery.iGuessed
                    ? "Ya hiciste tu deducción"
                    : "Misterio abierto: ¿adivinas por qué lloró?"}
                </div>
              )}
            </div>
          </Link>
        )}

        {/* Reacciones */}
        <ReactionBar item={item} />
      </div>
    </div>
  );
}

const PAGE_SIZE = 20;

export function FeedPage() {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data: items, isLoading, isFetching } = useGetFeed(
    { limit },
    {
      query: {
        queryKey: getGetFeedQueryKey({ limit }),
        refetchInterval: 45_000,
        placeholderData: (prev: FeedItem[] | undefined) => prev,
      },
    },
  );
  const { data: gotas } = useGetGotas();

  // Puede haber más si la última página vino llena
  const canLoadMore = (items?.length ?? 0) >= limit;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !canLoadMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setLimit(l => l + PAGE_SIZE);
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [canLoadMore, limit]);

  return (
    <div className="max-w-xl mx-auto space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-black leading-tight">
            El Rincón del <span className="text-primary">Charco</span>
          </h1>
          <p className="text-sm text-muted-foreground">Gotas, pañuelos y abrazos del grupo.</p>
        </div>
        {gotas && (
          <span className="flex items-center gap-1.5 bg-primary/10 text-primary rounded-full px-3 py-1.5 text-sm font-bold shrink-0">
            <Droplet className="w-4 h-4" fill="currentColor" /> {gotas.balance}
          </span>
        )}
      </div>

      <DropComposer />

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full rounded-3xl" />)}
        </div>
      ) : !items || items.length === 0 ? (
        <div className="glass rounded-3xl py-14 flex flex-col items-center gap-2 text-center px-6">
          <span className="text-4xl">🫧</span>
          <p className="text-sm text-muted-foreground">El charco está en calma.</p>
          <p className="text-xs text-muted-foreground/60">Publica la primera gota o registra un lloro para llenarlo.</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {items.map(item => <FeedCard key={`${item.kind}-${item.id}`} item={item} />)}
          </div>

          {canLoadMore && (
            <div ref={sentinelRef} className="flex justify-center py-6">
              {isFetching
                ? <Loader2 className="w-5 h-5 animate-spin text-primary/60" />
                : (
                  <button
                    type="button"
                    onClick={() => setLimit(l => l + PAGE_SIZE)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Ver más gotas
                  </button>
                )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
