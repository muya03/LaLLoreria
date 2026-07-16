import "leaflet/dist/leaflet.css";
import { useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { Link } from "wouter";
import { useListCries } from "@workspace/api-client-react";
import type { Cry } from "@workspace/api-client-react";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, SlidersHorizontal, X, ExternalLink } from "lucide-react";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from "date-fns";
import { es } from "date-fns/locale";

const CRY_TYPES = ["Tristeza", "Estrés", "Felicidad", "Nostalgia", "Frustración", "Película/Arte", "Cortando cebolla"];

const SEASONS = {
  primavera: { label: "🌸 Primavera", months: [2, 3, 4] },
  verano: { label: "☀️ Verano", months: [5, 6, 7] },
  otoño: { label: "🍂 Otoño", months: [8, 9, 10] },
  invierno: { label: "❄️ Invierno", months: [11, 0, 1] },
} as const;

type Season = keyof typeof SEASONS;
type DatePreset = "today" | "week" | "month" | "year";

interface EmbedFilters {
  datePreset: DatePreset | null;
  season: Season | null;
  intensityRange: [number, number];
  cryTypes: string[];
}

const DEFAULT: EmbedFilters = {
  datePreset: null,
  season: null,
  intensityRange: [1, 10],
  cryTypes: [],
};

function intensityColor(n: number): string {
  if (n <= 2) return "#93c5fd";
  if (n <= 4) return "#6ee7b7";
  if (n <= 6) return "#fbbf24";
  if (n <= 8) return "#f97316";
  return "#ef4444";
}

function markerIcon(intensity: number) {
  const color = intensityColor(intensity);
  return L.divIcon({
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:white">${intensity}</div>`,
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -17],
  });
}

function applyFilters(
  cries: (Cry & { userName?: string })[],
  filters: EmbedFilters,
  userId?: number,
): (Cry & { userName?: string })[] {
  let r = userId ? cries.filter((c) => c.userId === userId) : [...cries];
  const now = new Date();

  if (filters.season) {
    const months = SEASONS[filters.season].months;
    r = r.filter((c) => (months as readonly number[]).includes(new Date(c.occurredAt).getMonth()));
  } else if (filters.datePreset) {
    let start: Date, end: Date;
    if (filters.datePreset === "today")       { start = startOfDay(now);  end = endOfDay(now); }
    else if (filters.datePreset === "week")   { start = startOfWeek(now, { locale: es }); end = endOfWeek(now, { locale: es }); }
    else if (filters.datePreset === "month")  { start = startOfMonth(now); end = endOfMonth(now); }
    else                                       { start = startOfYear(now); end = endOfYear(now); }
    r = r.filter((c) => isWithinInterval(new Date(c.occurredAt), { start, end }));
  }

  r = r.filter((c) => c.intensity >= filters.intensityRange[0] && c.intensity <= filters.intensityRange[1]);
  if (filters.cryTypes.length > 0) r = r.filter((c) => c.cryType && filters.cryTypes.includes(c.cryType));
  return r;
}

interface Props {
  mode: "personal" | "group";
  userId?: number;
  title?: string;
}

export function EmbeddedCryMap({ mode, userId, title }: Props) {
  const [filters, setFilters] = useState<EmbedFilters>(DEFAULT);
  const [showFilters, setShowFilters] = useState(false);

  const { data: cries = [] } = useListCries({ limit: 1000 });

  const filtered = useMemo(
    () => applyFilters(cries as (Cry & { userName?: string })[], filters, mode === "personal" ? userId : undefined),
    [cries, filters, mode, userId],
  );

  const mapped   = filtered.filter((c) => c.lat != null && c.lng != null);
  const unmapped = filtered.filter((c) => c.lat == null || c.lng == null);

  const activeCount = [
    filters.datePreset || filters.season,
    filters.intensityRange[0] !== 1 || filters.intensityRange[1] !== 10,
    filters.cryTypes.length > 0,
  ].filter(Boolean).length;

  const set = (patch: Partial<EmbedFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const reset = () => setFilters(DEFAULT);

  const DATE_LABELS: Record<DatePreset, string> = { today: "Hoy", week: "Semana", month: "Mes", year: "Año" };

  return (
    <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="font-heading flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            {title ?? (mode === "personal" ? "Dónde has llorado" : "Dónde llora el grupo")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                showFilters || activeCount > 0
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/70"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filtrar{activeCount > 0 ? ` (${activeCount})` : ""}
            </button>
            <Link href="/map">
              <span className="flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-medium bg-muted text-muted-foreground hover:bg-muted/70 transition-colors cursor-pointer">
                Ampliar <ExternalLink className="w-3 h-3" />
              </span>
            </Link>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Filter panel */}
        {showFilters && (
          <div className="px-5 pb-4 pt-1 border-b space-y-4 animate-in slide-in-from-top-2 duration-200">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Período</p>
              <div className="flex flex-wrap gap-1.5">
                {(["today", "week", "month", "year"] as DatePreset[]).map((p) => (
                  <button key={p} onClick={() => set({ datePreset: filters.datePreset === p ? null : p, season: null })}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${filters.datePreset === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                    {DATE_LABELS[p]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(SEASONS) as Season[]).map((s) => (
                  <button key={s} onClick={() => set({ season: filters.season === s ? null : s, datePreset: null })}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${filters.season === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                    {SEASONS[s].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Intensidad · {filters.intensityRange[0]}–{filters.intensityRange[1]}
              </p>
              <Slider min={1} max={10} step={1} value={filters.intensityRange}
                onValueChange={(v) => set({ intensityRange: v as [number, number] })} className="w-full" />
            </div>

            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Tipo</p>
              <div className="flex flex-wrap gap-1.5">
                {CRY_TYPES.map((t) => (
                  <button key={t}
                    onClick={() => set({ cryTypes: filters.cryTypes.includes(t) ? filters.cryTypes.filter((x) => x !== t) : [...filters.cryTypes, t] })}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${filters.cryTypes.includes(t) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {activeCount > 0 && (
              <button onClick={reset} className="flex items-center gap-1 text-xs text-primary hover:underline">
                <X className="w-3 h-3" /> Limpiar filtros
              </button>
            )}
          </div>
        )}

        {/* Stats bar */}
        <div className="flex items-center gap-2 px-5 py-2 text-xs text-muted-foreground border-b bg-muted/30">
          <span className="font-medium text-foreground">{filtered.length} lloros</span>
          <span>·</span>
          <span>{mapped.length} en el mapa</span>
          <span>·</span>
          <span>{unmapped.length} sin ubicación</span>
        </div>

        {/* Map */}
        <div style={{ height: 380 }}>
          {mapped.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 bg-muted/20">
              <span className="text-4xl">🗺️</span>
              <p className="text-sm font-medium text-foreground">Ningún lloro tiene coordenadas aún</p>
              <p className="text-xs text-muted-foreground text-center max-w-[260px]">
                Al registrar un lloro toca "Marcar en el mapa" para fijar la ubicación exacta.
              </p>
            </div>
          ) : (
            <MapContainer
              center={[mapped[0].lat!, mapped[0].lng!]}
              zoom={mapped.length === 1 ? 12 : 5}
              style={{ height: "100%", width: "100%" }}
              scrollWheelZoom={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {mapped.map((cry) => (
                <Marker key={cry.id} position={[cry.lat!, cry.lng!]} icon={markerIcon(cry.intensity)}>
                  <Popup>
                    <div className="text-sm min-w-[160px]">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-xl">{cry.intensity <= 2 ? "🥲" : cry.intensity <= 4 ? "😢" : cry.intensity <= 6 ? "😭" : cry.intensity <= 8 ? "🌧️" : "🌊"}</span>
                        <div>
                          <div className="font-bold">Intensidad {cry.intensity}/10</div>
                          {mode === "group" && cry.userName && <div className="text-xs text-muted-foreground">{cry.userName}</div>}
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <div>📅 {format(new Date(cry.occurredAt), "d MMM · HH:mm", { locale: es })}</div>
                        {cry.cryType && <div>🏷 {cry.cryType}</div>}
                        {cry.reason && <div>💬 {cry.reason}</div>}
                        {cry.location && <div>📍 {cry.location}</div>}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>

        {/* Color legend */}
        <div className="flex items-center gap-3 px-5 py-3 border-t flex-wrap">
          <span className="text-xs text-muted-foreground font-medium">Intensidad:</span>
          {[
            { label: "1–2", color: "#93c5fd" },
            { label: "3–4", color: "#6ee7b7" },
            { label: "5–6", color: "#fbbf24" },
            { label: "7–8", color: "#f97316" },
            { label: "9–10", color: "#ef4444" },
          ].map(({ label, color }) => (
            <span key={label} className="flex items-center gap-1 text-xs text-muted-foreground">
              <span style={{ background: color, width: 10, height: 10, borderRadius: "50%", display: "inline-block" }} />
              {label}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
