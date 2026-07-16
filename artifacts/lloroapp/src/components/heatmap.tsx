import { useGetHeatmap } from "@workspace/api-client-react";
import { format, subDays, startOfWeek, addDays } from "date-fns";
import { es } from "date-fns/locale";

interface HeatmapProps {
  userId?: string;
  year?: number;
}

export function Heatmap({ userId }: HeatmapProps) {
  // Rolling 53-week window ending today
  const today = new Date();
  const windowStart = startOfWeek(subDays(today, 52 * 7), { weekStartsOn: 1 });
  const startParam = format(windowStart, "yyyy-MM-dd");
  const endParam = format(today, "yyyy-MM-dd");

  const { data: heatmapData, isLoading } = useGetHeatmap({ userId, startDate: startParam, endDate: endParam });

  if (isLoading) {
    return <div className="h-40 w-full bg-muted/20 animate-pulse rounded-2xl" />;
  }

  // Build list of days from windowStart to today (inclusive)
  const days: Date[] = [];
  let cur = windowStart;
  while (cur <= today) {
    days.push(cur);
    cur = addDays(cur, 1);
  }

  // Group into columns of 7 (weeks)
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    const week: (Date | null)[] = days.slice(i, i + 7);
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  const getDayData = (date: Date) => {
    if (!heatmapData) return null;
    const dateStr = format(date, "yyyy-MM-dd");
    return heatmapData.find((d) => d.date.startsWith(dateStr));
  };

  const getColorClass = (count: number) => {
    if (count === 0) return "bg-muted/30 dark:bg-muted/10";
    if (count === 1) return "bg-primary/30";
    if (count === 2) return "bg-primary/50";
    if (count === 3) return "bg-primary/70";
    return "bg-primary";
  };

  return (
    <div className="w-full overflow-x-auto pb-4">
      <div className="flex gap-1" style={{ minWidth: weeks.length * 16 }}>
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-1">
            {week.map((day, dayIndex) => {
              if (!day) return <div key={dayIndex} className="w-3 h-3" />;
              const data = getDayData(day);
              const count = data?.count ?? 0;
              return (
                <div
                  key={dayIndex}
                  className={`w-3 h-3 rounded-sm ${getColorClass(count)} cursor-help transition-colors hover:ring-2 ring-primary/50`}
                  title={`${format(day, "d MMM yyyy", { locale: es })}: ${count} lloro${count !== 1 ? "s" : ""}`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex justify-end items-center gap-2 mt-3 text-xs text-muted-foreground">
        <span>Menos</span>
        <div className="w-3 h-3 rounded-sm bg-muted/30 dark:bg-muted/10" />
        <div className="w-3 h-3 rounded-sm bg-primary/30" />
        <div className="w-3 h-3 rounded-sm bg-primary/50" />
        <div className="w-3 h-3 rounded-sm bg-primary/70" />
        <div className="w-3 h-3 rounded-sm bg-primary" />
        <span>Más</span>
      </div>
    </div>
  );
}
