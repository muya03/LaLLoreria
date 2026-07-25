import { useRoute } from "wouter";
import { Link } from "wouter";
import { useGetUserProfile, useGetStatsOverview, useListCries, useGetGamificationSummary } from "@workspace/api-client-react";
import { Heatmap } from "@/components/heatmap";
import { DehydrationCard, FeaturedBadgeChips } from "@/components/gamification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronRight, Droplet } from "lucide-react";

const INTENSITY_EMOJI: Record<number, string> = {
  1: "🥲", 2: "🥲", 3: "😢", 4: "😢", 5: "😭",
  6: "😭", 7: "🌧️", 8: "🌧️", 9: "🌊", 10: "🌊",
};

export function UserProfilePage() {
  const [, params] = useRoute("/users/:userId");
  const userId = params?.userId;

  const { data: user, isLoading: isLoadingUser } = useGetUserProfile(userId || "");
  const { data: stats } = useGetStatsOverview({ userId });
  const { data: cries, isLoading: isLoadingCries } = useListCries({ userId, limit: 20 });
  const { data: gamification } = useGetGamificationSummary(userId ? { userId: parseInt(userId) } : undefined);

  if (isLoadingUser) {
    return <div className="animate-pulse space-y-8 p-4"><div className="h-20 bg-muted rounded-xl"></div></div>;
  }

  if (!user) {
    return <div>Usuario no encontrado</div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-6">
        <Avatar className="h-24 w-24 border-4 border-primary/20 shadow-md">
          <AvatarImage src={user.imageUrl ?? undefined} className="object-cover" />
          <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
            {user.name.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-3xl font-heading font-bold text-foreground">{user.name}</h1>
            {gamification && <FeaturedBadgeChips badges={gamification.featuredBadges} size="md" />}
          </div>
          {gamification && (
            <p className="text-sm font-semibold text-primary">
              {gamification.level.emoji} {gamification.level.name}
            </p>
          )}
          <p className="text-muted-foreground">Miembro desde {new Date(user.createdAt).getFullYear()}</p>
        </div>
      </div>

      {/* Nivel de deshidratación y rachas */}
      {userId && <DehydrationCard userId={parseInt(userId)} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card p-4 rounded-2xl border shadow-sm text-center">
          <p className="text-sm text-muted-foreground mb-1">Total lloros</p>
          <p className="text-2xl font-bold text-primary">{stats?.totalCries || 0}</p>
        </div>
        <div className="bg-card p-4 rounded-2xl border shadow-sm text-center">
          <p className="text-sm text-muted-foreground mb-1">Este mes</p>
          <p className="text-2xl font-bold text-secondary-foreground">{stats?.thisMonth || 0}</p>
        </div>
        <div className="bg-card p-4 rounded-2xl border shadow-sm text-center col-span-2">
          <p className="text-sm text-muted-foreground mb-1">Emoción frecuente</p>
          <p className="text-xl font-bold text-accent-foreground">{stats?.topCryType || "N/A"}</p>
        </div>
      </div>

      <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="font-heading text-lg">El año de {user.name.split(" ")[0]}</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap userId={userId} />
        </CardContent>
      </Card>

      {/* Cry list */}
      <div className="space-y-3">
        <h2 className="text-lg font-heading font-bold">Registros de {user.name.split(" ")[0]}</h2>
        {isLoadingCries ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
          </div>
        ) : !cries?.length ? (
          <div className="text-center py-10 bg-card rounded-2xl border border-dashed">
            <Droplet className="w-7 h-7 text-muted mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Aún sin registros.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {cries.map(cry => (
              <Link key={cry.id} href={`/cry/${cry.id}`}>
                <div className="bg-card p-4 rounded-2xl shadow-sm border border-border/50 flex items-center gap-3 hover:border-primary/30 hover:bg-primary/5 transition-colors cursor-pointer">
                  <span className="text-2xl shrink-0">{INTENSITY_EMOJI[cry.intensity] ?? "😭"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-sm">{cry.intensity}/10</span>
                      {cry.cryType && (
                        <span className="text-xs px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full font-medium truncate">
                          {cry.cryType}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {format(new Date(cry.occurredAt), "d MMM yyyy, p", { locale: es })}
                      {cry.reason ? ` · ${cry.reason}` : ""}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/50 shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
