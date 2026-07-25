import "leaflet/dist/leaflet.css";
import { useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import { useListCries, useGetMe, useListUsers, useGetTearMap, getGetTearMapQueryKey } from "@workspace/api-client-react";
import type { Cry } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Filter, X, Users, User, ChevronDown, ChevronUp, Navigation } from "lucide-react";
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

interface Filters {
  mode: "personal" | "group";
  datePreset: DatePreset | null;
  season: Season | null;
  dateFrom: string;
  dateTo: string;
  intensityRange: [number, number];
  cryTypes: string[];
  wasAlone: "all" | "solo" | "acompañado";
  selectedUserId: string;
}

const DEFAULT_FILTERS: Filters = {
  mode: "personal",
  datePreset: null,
  season: null,
  dateFrom: "",
  dateTo: "",
  intensityRange: [1, 10],
  cryTypes: [],
  wasAlone: "all",
  selectedUserId: "all",
};

function intensityColor(n: number): string {
  if (n <= 2) return "#93c5fd";
  if (n <= 4) return "#6ee7b7";
  if (n <= 6) return "#fbbf24";
  if (n <= 8) return "#f97316";
  return "#ef4444";
}

function createMarker(intensity: number) {
  const color = intensityColor(intensity);
  return L.divIcon({
    html: `<div style="
      background:${color};width:30px;height:30px;border-radius:50%;
      border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.3);
      display:flex;align-items:center;justify-content:center;
      font-size:12px;font-weight:800;color:white;cursor:pointer;
    ">${intensity}</div>`,
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18],
  });
}

function applyFilters(
  cries: (Cry & { userName?: string })[],
  filters: Filters,
  currentUserId?: number,
): (Cry & { userName?: string })[] {
  let result = [...cries];

  if (filters.mode === "personal" && currentUserId) {
    result = result.filter((c) => c.userId === currentUserId);
  }

  if (filters.mode === "group" && filters.selectedUserId !== "all") {
    result = result.filter((c) => String(c.userId) === filters.selectedUserId);
  }

  const now = new Date();

  if (filters.season) {
    const months = SEASONS[filters.season].months;
    result = result.filter((c) => (months as readonly number[]).includes(new Date(c.occurredAt).getMonth()));
  } else if (filters.datePreset) {
    let start: Date, end: Date;
    if (filters.datePreset === "today") {
      start = startOfDay(now); end = endOfDay(now);
    } else if (filters.datePreset === "week") {
      start = startOfWeek(now, { locale: es }); end = endOfWeek(now, { locale: es });
    } else if (filters.datePreset === "month") {
      start = startOfMonth(now); end = endOfMonth(now);
    } else {
      start = startOfYear(now); end = endOfYear(now);
    }
    result = result.filter((c) => isWithinInterval(new Date(c.occurredAt), { start, end }));
  } else if (filters.dateFrom || filters.dateTo) {
    if (filters.dateFrom) result = result.filter((c) => new Date(c.occurredAt) >= new Date(filters.dateFrom));
    if (filters.dateTo) result = result.filter((c) => new Date(c.occurredAt) <= endOfDay(new Date(filters.dateTo)));
  }

  result = result.filter(
    (c) => c.intensity >= filters.intensityRange[0] && c.intensity <= filters.intensityRange[1],
  );

  if (filters.cryTypes.length > 0) {
    result = result.filter((c) => c.cryType && filters.cryTypes.includes(c.cryType));
  }

  if (filters.wasAlone === "solo") result = result.filter((c) => c.wasAlone === true);
  if (filters.wasAlone === "acompañado") result = result.filter((c) => c.wasAlone === false);

  return result;
}

function CryPopup({ cry, showUser }: { cry: Cry & { userName?: string }; showUser: boolean }) {
  const emoji = cry.intensity <= 2 ? "🥲" : cry.intensity <= 4 ? "😢" : cry.intensity <= 6 ? "😭" : cry.intensity <= 8 ? "🌧️" : "🌊";
  return (
    <div className="text-sm min-w-[180px]">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-2xl">{emoji}</span>
        <div>
          <div className="font-bold text-base">Intensidad {cry.intensity}/10</div>
          {showUser && cry.userName && <div className="text-xs text-muted-foreground">{cry.userName}</div>}
        </div>
      </div>
      <div className="text-xs text-muted-foreground space-y-0.5">
        <div>📅 {format(new Date(cry.occurredAt), "d MMM yyyy · HH:mm", { locale: es })}</div>
        {cry.cryType && <div>🏷 {cry.cryType}</div>}
        {cry.reason && <div>💬 {cry.reason}</div>}
        {cry.location && <div>📍 {cry.location}</div>}
        {cry.wasAlone !== null && cry.wasAlone !== undefined && (
          <div>{cry.wasAlone ? "👤 Solo/a" : "👥 Acompañado/a"}</div>
        )}
      </div>
    </div>
  );
}

function FilterPanel({
  filters,
  onChange,
  users,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  users?: { id: number; name: string }[];
}) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const toggleCryType = (t: string) => {
    const next = filters.cryTypes.includes(t)
      ? filters.cryTypes.filter((x) => x !== t)
      : [...filters.cryTypes, t];
    set({ cryTypes: next });
  };

  const activeCount = [
    filters.datePreset || filters.season || filters.dateFrom || filters.dateTo,
    filters.intensityRange[0] !== 1 || filters.intensityRange[1] !== 10,
    filters.cryTypes.length > 0,
    filters.wasAlone !== "all",
    filters.selectedUserId !== "all",
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {activeCount > 0 && (
        <button
          onClick={() => onChange({ ...DEFAULT_FILTERS, mode: filters.mode })}
          className="text-xs text-primary underline"
        >
          Limpiar {activeCount} filtro{activeCount > 1 ? "s" : ""}
        </button>
      )}

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Período</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(["today", "week", "month", "year"] as DatePreset[]).map((p) => {
            const labels = { today: "Hoy", week: "Semana", month: "Mes", year: "Año" };
            return (
              <button
                key={p}
                onClick={() => set({ datePreset: filters.datePreset === p ? null : p, season: null, dateFrom: "", dateTo: "" })}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  filters.datePreset === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {labels[p]}
              </button>
            );
          })}
        </div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Temporada</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(Object.keys(SEASONS) as Season[]).map((s) => (
            <button
              key={s}
              onClick={() => set({ season: filters.season === s ? null : s, datePreset: null, dateFrom: "", dateTo: "" })}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                filters.season === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {SEASONS[s].label}
            </button>
          ))}
        </div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Rango de fechas</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground">Desde</label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => set({ dateFrom: e.target.value, datePreset: null, season: null })}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-border bg-background"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Hasta</label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => set({ dateTo: e.target.value, datePreset: null, season: null })}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-border bg-background"
            />
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Intensidad · {filters.intensityRange[0]}–{filters.intensityRange[1]}
        </p>
        <Slider
          min={1}
          max={10}
          step={1}
          value={filters.intensityRange}
          onValueChange={(v) => set({ intensityRange: v as [number, number] })}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>1</span><span>10</span>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Tipo de lloro</p>
        <div className="flex flex-wrap gap-1.5">
          {CRY_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => toggleCryType(t)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                filters.cryTypes.includes(t) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Compañía</p>
        <div className="flex gap-1.5">
          {(["all", "solo", "acompañado"] as const).map((v) => {
            const labels = { all: "Todos", solo: "Solo/a", acompañado: "Acompañado/a" };
            return (
              <button
                key={v}
                onClick={() => set({ wasAlone: v })}
                className={`px-2.5 py-1 rounded-full text-xs font-medium flex-1 transition-colors ${
                  filters.wasAlone === v ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {labels[v]}
              </button>
            );
          })}
        </div>
      </div>

      {filters.mode === "group" && users && users.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Persona</p>
          <Select
            value={filters.selectedUserId}
            onValueChange={(v) => set({ selectedUserId: v })}
          >
            <SelectTrigger className="rounded-xl text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las personas</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

export function MapPage() {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [anonMode, setAnonMode] = useState(false);

  const { data: me } = useGetMe();
  const { data: users } = useListUsers();
  const { data: allCries = [] } = useListCries({ limit: 1000 });
  const { data: tearMap = [] } = useGetTearMap(
    { days: 30 },
    { query: { queryKey: getGetTearMapQueryKey({ days: 30 }), enabled: anonMode, refetchInterval: 60_000 } },
  );

  const filtered = useMemo(
    () => applyFilters(allCries as (Cry & { userName?: string })[], filters, me?.id),
    [allCries, filters, me?.id],
  );

  const mapped = filtered.filter((c) => c.lat != null && c.lng != null);
  const unmapped = filtered.filter((c) => c.lat == null || c.lng == null);

  const activeFilterCount = [
    filters.datePreset || filters.season || filters.dateFrom || filters.dateTo,
    filters.intensityRange[0] !== 1 || filters.intensityRange[1] !== 10,
    filters.cryTypes.length > 0,
    filters.wasAlone !== "all",
    filters.selectedUserId !== "all",
  ].filter(Boolean).length;

  return (
    <div className="animate-in fade-in duration-500 -mx-4 -mt-4 md:-mx-8 md:-mt-8">
      <div className="flex flex-col md:flex-row h-[100dvh] md:h-[calc(100vh-0px)]">

        {/* Sidebar filters — desktop */}
        <div className="hidden md:flex w-72 shrink-0 flex-col border-r bg-card/50 overflow-y-auto">
          <div className="p-5 border-b">
            <h1 className="text-xl font-heading font-bold text-primary flex items-center gap-2">
              <MapPin className="w-5 h-5" /> Mapa de lloros
            </h1>
            <div className="flex gap-1.5 mt-3">
              {(["personal", "group"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => { setAnonMode(false); setFilters({ ...DEFAULT_FILTERS, mode: m }); }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    !anonMode && filters.mode === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                  }`}
                >
                  {m === "personal" ? <><User className="w-3.5 h-3.5" /> Personal</> : <><Users className="w-3.5 h-3.5" /> Grupo</>}
                </button>
              ))}
              <button
                onClick={() => setAnonMode(true)}
                title="Mapa de Lágrimas: zonas calientes anónimas de los últimos 30 días"
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  anonMode ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                🌧️ Anónimo
              </button>
            </div>
          </div>
          <div className="p-5 flex-1">
            <FilterPanel filters={filters} onChange={setFilters} users={users} />
          </div>
        </div>

        {/* Map area */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Mobile top bar */}
          <div className="md:hidden flex items-center justify-between px-4 py-3 bg-background border-b">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              <h1 className="font-heading font-bold text-lg text-primary">Mapa de lloros</h1>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {(["personal", "group"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setAnonMode(false); setFilters({ ...DEFAULT_FILTERS, mode: m }); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      !anonMode && filters.mode === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {m === "personal" ? "Yo" : "Grupo"}
                  </button>
                ))}
                <button
                  onClick={() => setAnonMode(true)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    anonMode ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  🌧️
                </button>
              </div>
              <button
                onClick={() => setFiltersOpen(!filtersOpen)}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  filtersOpen || activeFilterCount > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
                {filtersOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* Mobile filter panel */}
          {filtersOpen && (
            <div className="md:hidden border-b bg-card overflow-y-auto max-h-[50vh] px-4 py-4">
              <FilterPanel filters={filters} onChange={setFilters} users={users} />
            </div>
          )}

          {/* Stats bar */}
          <div className="flex items-center gap-3 px-4 py-2 bg-background/80 backdrop-blur-sm border-b text-xs text-muted-foreground shrink-0">
            {anonMode ? (
              <>
                <span className="font-medium text-foreground">🌧️ Mapa de Lágrimas anónimo</span>
                <span>·</span>
                <span>{tearMap.reduce((acc, p) => acc + p.count, 0)} lloros en 30 días</span>
                <span>·</span>
                <span>{tearMap.length} zonas</span>
              </>
            ) : (
              <>
                <span className="font-medium text-foreground">{filtered.length} lloros</span>
                <span>·</span>
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-primary" /> {mapped.length} en el mapa</span>
                <span>·</span>
                <span>{unmapped.length} sin ubicación</span>
              </>
            )}
            {activeFilterCount > 0 && (
              <>
                <span>·</span>
                <button
                  onClick={() => setFilters({ ...DEFAULT_FILTERS, mode: filters.mode })}
                  className="flex items-center gap-0.5 text-primary hover:underline"
                >
                  <X className="w-3 h-3" /> Limpiar
                </button>
              </>
            )}
          </div>

          {/* Leaflet map */}
          <div className="flex-1 min-h-0">
            <MapContainer
              center={[40.4168, -3.7038]}
              zoom={6}
              style={{ height: "100%", width: "100%" }}
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {!anonMode && mapped.map((cry) => (
                <Marker
                  key={cry.id}
                  position={[cry.lat!, cry.lng!]}
                  icon={createMarker(cry.intensity)}
                >
                  <Popup>
                    <CryPopup cry={cry} showUser={filters.mode === "group"} />
                  </Popup>
                </Marker>
              ))}

              {/* Nubes de lluvia anónimas */}
              {anonMode && tearMap.map((p, i) => (
                <CircleMarker
                  key={i}
                  center={[p.lat, p.lng]}
                  radius={Math.min(36, 12 + p.count * 4)}
                  pathOptions={{ color: "#6366f1", weight: 1, fillColor: "#818cf8", fillOpacity: 0.35 }}
                >
                  <Popup>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 22 }}>🌧️</div>
                      <strong>{p.count} {p.count === 1 ? "lloro" : "lloros"}</strong> por esta zona
                      <div style={{ fontSize: 11, color: "#666" }}>en los últimos 30 días · anónimo</div>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>

          {/* Unmapped cries */}
          {!anonMode && unmapped.length > 0 && (
            <div className="shrink-0 bg-card border-t">
              <div className="px-4 py-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Navigation className="w-3.5 h-3.5" /> Sin coordenadas ({unmapped.length})
                  <span className="font-normal normal-case tracking-normal">— añade ubicación al registrar el lloro</span>
                </p>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {unmapped.slice(0, 20).map((cry) => {
                    const emoji = cry.intensity <= 2 ? "🥲" : cry.intensity <= 4 ? "😢" : cry.intensity <= 6 ? "😭" : cry.intensity <= 8 ? "🌧️" : "🌊";
                    return (
                      <div
                        key={cry.id}
                        className="shrink-0 flex flex-col gap-1 px-3 py-2 rounded-2xl border bg-background text-xs min-w-[120px]"
                      >
                        <span className="text-lg">{emoji}</span>
                        <span className="font-bold" style={{ color: intensityColor(cry.intensity) }}>
                          {cry.intensity}/10
                        </span>
                        {cry.location && <span className="text-muted-foreground truncate max-w-[100px]">{cry.location}</span>}
                        <span className="text-muted-foreground">
                          {format(new Date(cry.occurredAt), "d MMM", { locale: es })}
                        </span>
                        {filters.mode === "group" && cry.userName && (
                          <span className="text-muted-foreground truncate">{cry.userName}</span>
                        )}
                      </div>
                    );
                  })}
                  {unmapped.length > 20 && (
                    <div className="shrink-0 flex items-center justify-center px-4 text-xs text-muted-foreground">
                      +{unmapped.length - 20} más
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Empty state */}
          {!anonMode && filtered.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-background/90 backdrop-blur-sm rounded-2xl p-6 text-center shadow-lg pointer-events-auto">
                <p className="text-4xl mb-2">🗺️</p>
                <p className="font-semibold text-foreground">Sin lloros con estos filtros</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {activeFilterCount > 0 ? (
                    <button onClick={() => setFilters({ ...DEFAULT_FILTERS, mode: filters.mode })} className="text-primary underline">
                      Limpiar filtros
                    </button>
                  ) : (
                    "¡Empieza registrando un lloro!"
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
