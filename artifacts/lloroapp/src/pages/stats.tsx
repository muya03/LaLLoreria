import { useGetTrends, useGetMe } from "@workspace/api-client-react";
import { EmbeddedCryMap } from "@/components/embedded-cry-map";
import { Heatmap } from "@/components/heatmap";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from "recharts";

export function StatsPage() {
  const { data: user } = useGetMe();
  const { data: trends, isLoading } = useGetTrends({ userId: user?.id.toString() });

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-black text-foreground leading-tight">
          Tus <span className="text-primary">Estadísticas</span>
        </h1>
        <p className="text-sm text-muted-foreground">Un vistazo a tu mundo emocional.</p>
      </div>

      {/* Heatmap */}
      <div className="glass rounded-3xl overflow-hidden">
        <div className="px-5 pt-5 pb-2">
          <h2 className="text-base font-heading font-bold">El mapa de tus lágrimas</h2>
        </div>
        <div className="px-4 pb-5">
          <Heatmap userId={user?.id.toString()} />
        </div>
      </div>

      {/* Insight banner */}
      {trends?.peakInsight && (
        <div className="glass rounded-3xl p-5 text-center border-primary/20">
          <p className="text-base font-heading italic text-primary">"{trends.peakInsight}"</p>
        </div>
      )}

      {/* Charts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass rounded-3xl overflow-hidden">
          <div className="px-5 pt-5 pb-2">
            <h2 className="text-base font-heading font-bold">Por tipo de emoción</h2>
          </div>
          <div className="px-4 pb-5 h-64">
            {isLoading ? <Skeleton className="w-full h-full rounded-xl" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends?.byType || []} layout="vertical" margin={{ left: 30 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="cryType" type="category" axisLine={false} tickLine={false} fontSize={12} />
                  <RechartsTooltip
                    cursor={{ fill: "transparent" }}
                    contentStyle={{ borderRadius: "1rem", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", background: "rgba(255,255,255,0.9)", backdropFilter: "blur(12px)" }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {(trends?.byType || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={`hsl(270 50% ${maxMath(40, 80 - index * 10)}%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="glass rounded-3xl overflow-hidden">
          <div className="px-5 pt-5 pb-2">
            <h2 className="text-base font-heading font-bold">Acompañamiento</h2>
          </div>
          <div className="px-4 pb-5 flex flex-col items-center justify-center h-64">
            {isLoading ? <Skeleton className="w-40 h-40 rounded-full" /> : (
              <div className="flex w-full gap-6 h-full items-end pb-4 px-8">
                <div className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full bg-secondary/60 rounded-t-xl transition-all"
                    style={{
                      height: `${Math.max(10, (trends?.aloneVsCompany.alone || 0) / (Math.max(1, (trends?.aloneVsCompany.alone || 0) + (trends?.aloneVsCompany.withOthers || 0))) * 100)}%`,
                    }}
                  />
                  <span className="text-sm font-semibold text-center">A solas<br /><span className="text-primary font-black">{trends?.aloneVsCompany.alone}</span></span>
                </div>
                <div className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full bg-accent/60 rounded-t-xl transition-all"
                    style={{
                      height: `${Math.max(10, (trends?.aloneVsCompany.withOthers || 0) / (Math.max(1, (trends?.aloneVsCompany.alone || 0) + (trends?.aloneVsCompany.withOthers || 0))) * 100)}%`,
                    }}
                  />
                  <span className="text-sm font-semibold text-center">Acompañado<br /><span className="text-primary font-black">{trends?.aloneVsCompany.withOthers}</span></span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <EmbeddedCryMap mode="personal" userId={user?.id} />
    </div>
  );
}

function maxMath(min: number, val: number) {
  return Math.max(min, val);
}
