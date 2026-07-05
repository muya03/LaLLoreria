import { useListCries, useGetStatsOverview, useGetMe } from "@workspace/api-client-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PlusCircle, Droplet, Calendar, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardPage() {
  const { data: user } = useGetMe();
  const { data: cries, isLoading: isLoadingCries } = useListCries({ userId: user?.id.toString(), limit: 5 });
  const { data: stats, isLoading: isLoadingStats } = useGetStatsOverview({ userId: user?.id.toString() });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">
            Hola, {user?.name.split(" ")[0]}
          </h1>
          <p className="text-muted-foreground">Bienvenido a tu espacio seguro.</p>
        </div>
        <Link href="/add">
          <Button className="rounded-xl shadow-sm bg-primary hover:opacity-90">
            <PlusCircle className="w-4 h-4 mr-2" />
            Añadir lloro
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="rounded-3xl border-border/50 shadow-sm bg-secondary/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Este mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? <Skeleton className="h-8 w-16" /> : (
              <p className="text-3xl font-bold text-secondary-foreground">{stats?.thisMonth || 0}</p>
            )}
          </CardContent>
        </Card>
        
        <Card className="rounded-3xl border-border/50 shadow-sm bg-accent/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Droplet className="w-4 h-4" /> Intensidad media
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? <Skeleton className="h-8 w-16" /> : (
              <p className="text-3xl font-bold text-accent-foreground">{stats?.avgIntensity?.toFixed(1) || "0.0"}/10</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/50 shadow-sm bg-primary/10 sm:col-span-2 md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> Tipo más común
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? <Skeleton className="h-8 w-24" /> : (
              <p className="text-xl font-bold text-primary">{stats?.topCryType || "N/A"}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-serif font-bold">Últimos registros</h2>
          <Link href="/stats" className="text-sm text-primary font-medium hover:underline">Ver todo</Link>
        </div>

        {isLoadingCries ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}
          </div>
        ) : cries?.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-3xl border border-dashed">
            <Droplet className="w-8 h-8 text-muted mx-auto mb-3" />
            <p className="text-muted-foreground">Aún no tienes registros.</p>
            <p className="text-sm text-muted-foreground/70">Cuando lo necesites, aquí estamos.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {cries?.map(cry => (
              <div key={cry.id} className="bg-card p-4 rounded-2xl shadow-sm border border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-lg">{cry.intensity}/10</span>
                    {cry.cryType && (
                      <span className="text-xs px-2 py-1 bg-secondary text-secondary-foreground rounded-full font-medium">
                        {cry.cryType}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(cry.occurredAt), "PPP 'a las' p", { locale: es })}
                  </p>
                </div>
                {cry.reason && (
                  <p className="text-sm text-foreground/80 sm:text-right max-w-xs truncate">
                    "{cry.reason}"
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}