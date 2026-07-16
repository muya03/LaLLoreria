import "leaflet/dist/leaflet.css";
import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useCreateCry, useListUsers } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Heart, MapPin, Navigation, X } from "lucide-react";

const cryTypes = [
  "Tristeza", "Estrés", "Felicidad", "Nostalgia", "Frustración", "Película/Arte", "Cortando cebolla"
];

const formSchema = z.object({
  intensity: z.number().min(1).max(10),
  occurredAt: z.string(),
  reason: z.string().optional(),
  cryType: z.string().optional(),
  wasAlone: z.boolean().default(true),
  durationMinutes: z.coerce.number().optional(),
  trigger: z.string().optional(),
  notes: z.string().optional(),
  location: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

const INTENSITY_EMOJI = (val: number) => {
  if (val <= 2) return "🥲";
  if (val <= 4) return "😢";
  if (val <= 6) return "😭";
  if (val <= 8) return "🌧️";
  return "🌊";
};

function pinIcon() {
  return L.divIcon({
    html: `<div style="
      background:#7c3aed;width:28px;height:28px;border-radius:50%;
      border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;
    ">📍</div>`,
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function LocationPickerMap({
  lat, lng, onPick, onClear,
}: {
  lat?: number;
  lng?: number;
  onPick: (lat: number, lng: number) => void;
  onClear: () => void;
}) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleGps = useCallback(() => {
    if (!navigator.geolocation) { setGpsError("Tu navegador no soporta geolocalización"); return; }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setGpsLoading(false); onPick(pos.coords.latitude, pos.coords.longitude); },
      () => { setGpsLoading(false); setGpsError("No se pudo obtener tu ubicación"); },
    );
  }, [onPick]);

  const center: [number, number] = lat != null && lng != null ? [lat, lng] : [40.4168, -3.7038];

  return (
    <div className="space-y-2">
      <div className="rounded-xl overflow-hidden border border-border" style={{ height: 220 }}>
        <MapContainer center={center} zoom={lat != null ? 13 : 6} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onPick={onPick} />
          {lat != null && lng != null && (
            <Marker position={[lat, lng]} icon={pinIcon()} />
          )}
        </MapContainer>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleGps}
            disabled={gpsLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-xs font-medium text-muted-foreground hover:bg-muted/70 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            {gpsLoading ? "Obteniendo…" : "Usar mi ubicación"}
          </button>
          {lat != null && (
            <button
              type="button"
              onClick={onClear}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-muted text-xs font-medium text-muted-foreground hover:bg-muted/70 transition-colors"
            >
              <X className="w-3 h-3" /> Quitar
            </button>
          )}
        </div>
        {lat != null && lng != null ? (
          <span className="text-xs text-muted-foreground font-mono">
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Toca el mapa para marcar</span>
        )}
      </div>
      {gpsError && <p className="text-xs text-red-500">{gpsError}</p>}
    </div>
  );
}

export function AddCryPage() {
  const [, setLocation] = useLocation();
  const createCry = useCreateCry();
  const { data: users } = useListUsers();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      intensity: 5,
      occurredAt: new Date().toISOString().slice(0, 16),
      wasAlone: true,
      reason: "",
      trigger: "",
      location: "",
      notes: "",
      cryType: "",
    },
  });

  const intensity = form.watch("intensity");
  const lat = form.watch("lat");
  const lng = form.watch("lng");

  const handlePickLocation = useCallback((la: number, lo: number) => {
    form.setValue("lat", la);
    form.setValue("lng", lo);
  }, [form]);

  const handleClearLocation = useCallback(() => {
    form.setValue("lat", undefined);
    form.setValue("lng", undefined);
  }, [form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    setSubmitError(null);
    createCry.mutate(
      { data: { ...values, occurredAt: new Date(values.occurredAt).toISOString() } },
      {
        onSuccess: (cry) => {
          sessionStorage.setItem("lastCry", JSON.stringify({
            intensity: cry.intensity,
            cryType: cry.cryType,
            trigger: cry.trigger,
          }));
          setLocation("/calm");
        },
        onError: (err: unknown) => {
          const msg = (err as { message?: string })?.message ?? String(err);
          if (msg.includes("User not found") || msg.includes("sync")) {
            setSubmitError("Primero debes iniciar sesión correctamente. Recarga la página e inténtalo de nuevo.");
          } else if (msg.includes("401") || msg.includes("Unauthorized")) {
            setSubmitError("Sesión expirada. Por favor, vuelve a iniciar sesión.");
          } else {
            setSubmitError(`No se pudo guardar el lloro: ${msg}`);
          }
        },
      }
    );
  };

  return (
    <div className="max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-6">
        <h1 className="text-2xl font-heading font-bold text-primary mb-1">Registrar lloro</h1>
        <p className="text-sm text-muted-foreground">Tómate tu tiempo. Este es un espacio seguro.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

          {/* Intensidad — tarjeta principal */}
          <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
            <CardContent className="p-5 space-y-4">
              <FormField
                control={form.control}
                name="intensity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-semibold">¿Qué tan intenso fue?</FormLabel>
                    <div className="flex flex-col items-center gap-4 py-3">
                      <div className="text-6xl transition-all duration-200 ease-out">
                        {INTENSITY_EMOJI(field.value)}
                      </div>
                      <FormControl>
                        <Slider
                          min={1}
                          max={10}
                          step={1}
                          value={[field.value]}
                          onValueChange={(vals) => field.onChange(vals[0])}
                          className="w-full"
                        />
                      </FormControl>
                      <div className="flex justify-between w-full text-xs text-muted-foreground font-medium px-1">
                        <span>1 · Una lagrimita</span>
                        <span className="font-black text-lg text-primary">{field.value}</span>
                        <span>10 · Mar de lágrimas</span>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Necesito ayuda — aparece en intensidad 10 */}
              {intensity === 10 && (
                <div className="bg-danger/10 border border-danger/20 rounded-2xl p-4 animate-in zoom-in-95 duration-300">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-danger text-sm">Parece que ha sido duro</h4>
                      <p className="text-xs text-danger/80 mb-3">No estás solo. Puedes contactar a alguien del grupo:</p>
                      <div className="flex flex-wrap gap-2">
                        {users?.map(u => (
                          <span key={u.id} className="bg-white/50 dark:bg-black/20 px-3 py-1.5 rounded-full text-xs font-medium border border-danger/10">
                            {u.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detalles */}
          <Card className="rounded-3xl border-border/50 shadow-sm">
            <CardContent className="p-5 space-y-5">

              {/* Tipo de lloro — chips */}
              <FormField
                control={form.control}
                name="cryType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de lloro</FormLabel>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {cryTypes.map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => field.onChange(field.value === type ? undefined : type)}
                          className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                            field.value === type
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>¿Por qué lloraste?</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej. Me sentí abrumado en el trabajo…" {...field} className="rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="trigger"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Detonante</FormLabel>
                    <FormControl>
                      <Input placeholder="Una canción, un comentario…" {...field} className="rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="occurredAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>¿Cuándo fue?</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} className="rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="durationMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duración (min)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="15"
                          min={0}
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value === "" ? undefined : Number(e.target.value)
                            )
                          }
                          className="rounded-xl"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lugar</FormLabel>
                      <FormControl>
                        <Input placeholder="Mi cuarto…" {...field} className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Location map picker */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowMap(!showMap)}
                  className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  {lat != null ? "📍 Ubicación marcada en el mapa" : "Marcar en el mapa (opcional)"}
                  <span className="text-xs text-muted-foreground ml-1">{showMap ? "▲" : "▼"}</span>
                </button>
                {showMap && (
                  <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
                    <LocationPickerMap
                      lat={lat}
                      lng={lng}
                      onPick={handlePickLocation}
                      onClear={handleClearLocation}
                    />
                  </div>
                )}
              </div>

              <FormField
                control={form.control}
                name="wasAlone"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-xl border p-4 bg-card">
                    <div className="space-y-0.5">
                      <FormLabel className="text-sm">¿Estabas solo/a?</FormLabel>
                      <FormDescription className="text-xs">
                        A veces es bueno estar acompañado.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas privadas</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Escribe lo que necesites sacar…"
                        className="resize-none h-20 rounded-xl"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {submitError && (
            <div className="flex items-start gap-2 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <Button
            type="submit"
            className="w-full h-14 text-base rounded-2xl shadow-lg bg-primary hover:bg-primary/90 font-semibold"
            disabled={createCry.isPending}
          >
            {createCry.isPending ? "Guardando…" : "Guardar en el diario"}{" "}
            <Heart className="w-4 h-4 ml-2" />
          </Button>
        </form>
      </Form>
    </div>
  );
}
