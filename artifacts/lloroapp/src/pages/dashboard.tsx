import { useListCries, useGetStatsOverview, useGetMe, useListSharedWithMe } from "@workspace/api-client-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PlusCircle, Droplet, Calendar, TrendingUp, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const INTENSITY_EMOJI: Record<number, string> = {
  1: "🥲", 2: "🥲", 3: "😢", 4: "😢", 5: "😭",
  6: "😭", 7: "🌧️", 8: "🌧️", 9: "🌊", 10: "🌊",
};

export function DashboardPage() {
  const { data: user } = useGetMe();
  const { data: cries, isLoading: isLoadingCries } = useListCries({ userId: user?.id.toString(), limit: 6 });
  const { data: stats, isLoading: isLoadingStats } = useGetStatsOverview({ userId: user?.id.toString() });
  const { data: sharedCries } = useListSharedWithMe();

  const pendingShared = sharedCries?.filter(c => (c as any).collaboratorSameLocation == null) ?? [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-500">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-black text-foreground leading-tight">
            Hola, <span className="text-primary">{user?.name.split(" ")[0] ?? "…"}</span> 👋
          </h1>
          <p className="text-sm text-muted-foreground">Bienvenido a tu espacio seguro.</p>
        </div>
        <Link href="/add">
          <Button size="sm" className="rounded-xl glow-primary shrink-0 font-semibold">
            <PlusCircle className="w-4 h-4 mr-1.5" />
            <span className="hidden sm:inline">Añadir</span>
            <span className="sm:hidden">+</span>
          </Button>
        </Link>
      </div>

      {/* Stat tiles — liquid glass 3-col */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          {
            icon: <Calendar className="w-3.5 h-3.5" />,
            label: "Este mes",
            value: isLoadingStats ? null : (stats?.thisMonth ?? 0),
            accent: "text-primary",
          },
          {
            icon: <Droplet className="w-3.5 h-3.5" />,
            label: "Intensidad",
            value: isLoadingStats ? null : (stats?.avgIntensity?.toFixed(1) ?? "0.0"),
            accent: "text-accent-foreground",
          },
          {
            icon: <TrendingUp className="w-3.5 h-3.5" />,
            label: "Tipo top",
            value: isLoadingStats ? null : (stats?.topCryType ?? "—"),
            small: true,
            accent: "text-foreground",
          },
        ].map((tile, i) => (
          <div key={i} className="glass rounded-2xl p-3 md:p-4 flex flex-col gap-1.5">
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
              <span className="text-primary/70">{tile.icon}</span>
              {tile.label}
            </p>
            {tile.value === null
              ? <Skeleton className="h-7 w-10 rounded-lg" />
              : tile.small
              ? <p className={`text-xs font-bold leading-tight line-clamp-2 ${tile.accent}`}>{tile.value}</p>
              : <p className={`text-2xl font-black ${tile.accent}`}>{tile.value}</p>
            }
          </div>
        ))}
      </div>

      {/* Quick action — glass with dashed ring */}
      <Link href="/add">
        <div className="glass rounded-2xl p-5 flex items-center justify-between cursor-pointer hover:bg-white/20 transition-all active:scale-[0.99] group">
          <div className="flex items-center gap-4">
            <span className="text-3xl filter drop-shadow-md">💧</span>
            <div>
              <p className="font-bold text-primary">Registrar un lloro</p>
              <p className="text-xs text-muted-foreground">Tómate tu tiempo, aquí estamos.</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-primary/40 group-hover:text-primary/70 group-hover:translate-x-0.5 transition-all" />
        </div>
      </Link>

      {/* Shared with me */}
      {sharedCries && sharedCries.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 px-1">
            <Users className="w-4 h-4 text-primary" />
            <h2 className="text-base font-heading font-bold">Comparten contigo</h2>
            {pendingShared.length > 0 && (
              <span className="text-[10px] bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-bold">
                {pendingShared.length}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {sharedCries.slice(0, 3).map(cry => {
              const isPending = (cry as any).collaboratorSameLocation == null;
              return (
                <Link key={cry.id} href={`/cry/${cry.id}`}>
                  <div className={`glass rounded-2xl p-4 flex items-center gap-3 cursor-pointer hover:bg-white/20 transition-all active:scale-[0.99] ${
                    isPending ? "ring-1 ring-primary/30" : ""
                  }`}>
                    <span className="text-2xl shrink-0 filter drop-shadow-sm">{INTENSITY_EMOJI[cry.intensity] ?? "😭"}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                        <span className="font-bold text-sm">{cry.intensity}/10</span>
                        {cry.cryType && (
                          <span className="text-xs px-2 py-0.5 glass rounded-full font-medium truncate">
                            {cry.cryType}
                          </span>
                        )}
                        {isPending && (
                          <span className="text-xs px-2 py-0.5 bg-primary/15 text-primary rounded-full font-bold shrink-0">
                            Responder
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {format(new Date(cry.occurredAt), "d MMM, p", { locale: es })}
                        {" · "}<span className="font-semibold">{cry.userName}</span>
                      </p>
                    </div>
                    {(cry as any).photoPath && (
                      <img src={`/api/storage${(cry as any).photoPath}`} alt="" loading="lazy" decoding="async" className="w-10 h-10 rounded-xl object-cover shrink-0" />
                    )}
                    <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent cries */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1 pt-4 border-t border-border/25">
          <h2 className="text-base font-heading font-bold">Últimos lloros</h2>
          <Link href="/stats" className="text-xs text-primary font-semibold flex items-center gap-0.5 hover:underline">
            Ver todo <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {isLoadingCries ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="aspect-square w-full rounded-2xl" />)}
          </div>
        ) : cries?.length === 0 ? (
          <div className="glass rounded-2xl py-10 flex flex-col items-center gap-2">
            <Droplet className="w-7 h-7 text-primary/30" />
            <p className="text-sm text-muted-foreground">Aún no tienes registros.</p>
            <p className="text-xs text-muted-foreground/60">Cuando lo necesites, aquí estamos.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {cries?.map(cry => {
              const photoPath = (cry as any).photoPath as string | null;
              return (
                <Link key={cry.id} href={`/cry/${cry.id}`}>
                  <div className="relative aspect-square rounded-2xl overflow-hidden glass cursor-pointer active:scale-[0.98] hover:bg-white/20 transition-all group">
                    {photoPath ? (
                      <>
                        <img
                          src={`/api/storage${photoPath}`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 to-transparent" />
                      </>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center pb-6">
                        <span className="text-6xl filter drop-shadow-sm">{INTENSITY_EMOJI[cry.intensity] ?? "😭"}</span>
                      </div>
                    )}

                    {(cry as any).collaboratorUserId && (
                      <span className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center ${
                        photoPath ? "bg-black/40 backdrop-blur-sm" : "bg-accent/40"
                      }`}>
                        <Users className={`w-3.5 h-3.5 ${photoPath ? "text-white" : "text-accent-foreground"}`} />
                      </span>
                    )}

                    <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`text-sm font-bold leading-tight ${photoPath ? "text-white" : ""}`}>
                          {cry.intensity}/10
                        </p>
                        <p className={`text-[11px] truncate ${photoPath ? "text-white/80" : "text-muted-foreground"}`}>
                          {format(new Date(cry.occurredAt), "d MMM, p", { locale: es })}
                        </p>
                      </div>
                      {photoPath && (
                        <span className="text-xl filter drop-shadow-sm shrink-0">{INTENSITY_EMOJI[cry.intensity] ?? "😭"}</span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
