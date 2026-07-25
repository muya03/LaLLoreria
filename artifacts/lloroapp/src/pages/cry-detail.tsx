import "leaflet/dist/leaflet.css";
import { useState, useCallback, useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useQueryClient } from "@tanstack/react-query";
import { useGetCry, useUpdateCry, useGetMe, useListUsers, useRespondAsCollaborator, getGetCryQueryKey, useGetCryMystery, getGetCryMysteryQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ArrowLeft, Camera, Edit2, Heart, Link2, MapPin, Navigation, Users, X, Check } from "lucide-react";
import { CryTypePicker } from "@/components/cry-type-picker";
import { CryLinkPicker } from "@/components/cry-link-picker";
import { PhotoPicker } from "@/components/photo-picker";
import { MysteryCard } from "@/components/mystery-card";

const INTENSITY_EMOJI = (val: number) => {
  if (val <= 2) return "🥲";
  if (val <= 4) return "😢";
  if (val <= 6) return "😭";
  if (val <= 8) return "🌧️";
  return "🌊";
};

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
  relatedCryId: z.number().nullable().optional(),
});

type FormValues = z.infer<typeof formSchema>;

function pinIcon() {
  return L.divIcon({
    html: `<div style="background:#7c3aed;width:28px;height:28px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">📍</div>`,
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function LocationPickerMap({ lat, lng, onPick, onClear }: {
  lat?: number; lng?: number;
  onPick: (lat: number, lng: number) => void;
  onClear: () => void;
}) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const handleGps = useCallback(() => {
    if (!navigator.geolocation) { setGpsError("Tu navegador no soporta geolocalización"); return; }
    setGpsLoading(true); setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setGpsLoading(false); onPick(pos.coords.latitude, pos.coords.longitude); },
      () => { setGpsLoading(false); setGpsError("No se pudo obtener tu ubicación"); },
    );
  }, [onPick]);
  const center: [number, number] = lat != null && lng != null ? [lat, lng] : [40.4168, -3.7038];
  return (
    <div className="space-y-2">
      <div className="rounded-xl overflow-hidden border border-border" style={{ height: 200 }}>
        <MapContainer center={center} zoom={lat != null ? 13 : 6} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <MapClickHandler onPick={onPick} />
          {lat != null && lng != null && <Marker position={[lat, lng]} icon={pinIcon()} />}
        </MapContainer>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button type="button" onClick={handleGps} disabled={gpsLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-xs font-medium text-muted-foreground hover:bg-muted/70 transition-colors">
            <Navigation className="w-3.5 h-3.5" />
            {gpsLoading ? "Obteniendo…" : "Usar mi ubicación"}
          </button>
          {lat != null && (
            <button type="button" onClick={onClear}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-muted text-xs font-medium text-muted-foreground hover:bg-muted/70 transition-colors">
              <X className="w-3 h-3" /> Quitar
            </button>
          )}
        </div>
        {lat != null && lng != null
          ? <span className="text-xs text-muted-foreground font-mono">{lat.toFixed(4)}, {lng.toFixed(4)}</span>
          : <span className="text-xs text-muted-foreground">Toca el mapa para marcar</span>}
      </div>
      {gpsError && <p className="text-xs text-red-500">{gpsError}</p>}
    </div>
  );
}

function StaticMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="rounded-xl overflow-hidden border border-border" style={{ height: 180 }}>
      <MapContainer center={[lat, lng]} zoom={13} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false} dragging={false} zoomControl={false}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={[lat, lng]} icon={pinIcon()} />
      </MapContainer>
    </div>
  );
}

export function CryDetailPage() {
  const [, params] = useRoute("/cry/:id");
  const id = parseInt(params?.id ?? "0");
  const [, setLocation] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const queryClient = useQueryClient();
  const { data: cry, isLoading } = useGetCry(id);
  const { data: me } = useGetMe();
  const { data: users } = useListUsers();
  const { data: mystery } = useGetCryMystery(id, {
    query: { queryKey: getGetCryMysteryQueryKey(id), retry: false },
  });
  const updateCry = useUpdateCry();
  const respondAsCollaborator = useRespondAsCollaborator();

  const [editPhotoPath, setEditPhotoPath] = useState<string | null>(null);

  const [collabNote, setCollabNote] = useState("");
  const [collabSameLocation, setCollabSameLocation] = useState<boolean | null>(null);
  const [collabLat, setCollabLat] = useState<number | undefined>();
  const [collabLng, setCollabLng] = useState<number | undefined>();
  const [collabShowMap, setCollabShowMap] = useState(false);
  const [collabPhotoPath, setCollabPhotoPath] = useState<string | null>(null);
  const [collabSubmitError, setCollabSubmitError] = useState<string | null>(null);
  const [collabSaveSuccess, setCollabSaveSuccess] = useState(false);

  const isOwner = !!(me && cry && me.id === cry.userId);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { intensity: 5, wasAlone: true, occurredAt: new Date().toISOString().slice(0, 16), relatedCryId: null },
  });

  useEffect(() => {
    if (cry) {
      form.reset({
        intensity: cry.intensity,
        occurredAt: new Date(cry.occurredAt).toISOString().slice(0, 16),
        reason: cry.reason ?? "",
        cryType: cry.cryType ?? "",
        wasAlone: cry.wasAlone ?? true,
        durationMinutes: cry.durationMinutes ?? undefined,
        trigger: cry.trigger ?? "",
        notes: cry.notes ?? "",
        location: cry.location ?? "",
        lat: (cry as any).lat ?? undefined,
        lng: (cry as any).lng ?? undefined,
        relatedCryId: (cry as any).relatedCryId ?? null,
      });
      setEditPhotoPath((cry as any).photoPath ?? null);
    }
  }, [cry, form]);

  const intensity = form.watch("intensity");
  const lat = form.watch("lat");
  const lng = form.watch("lng");
  const relatedCryId = form.watch("relatedCryId");

  const handlePickLocation = useCallback((la: number, lo: number) => {
    form.setValue("lat", la); form.setValue("lng", lo);
  }, [form]);
  const handleClearLocation = useCallback(() => {
    form.setValue("lat", undefined); form.setValue("lng", undefined);
  }, [form]);

  function cancelEdit() {
    setIsEditing(false);
    setSubmitError(null);
    if (cry) {
      form.reset({
        intensity: cry.intensity,
        occurredAt: new Date(cry.occurredAt).toISOString().slice(0, 16),
        reason: cry.reason ?? "",
        cryType: cry.cryType ?? "",
        wasAlone: cry.wasAlone ?? true,
        durationMinutes: cry.durationMinutes ?? undefined,
        trigger: cry.trigger ?? "",
        notes: cry.notes ?? "",
        location: cry.location ?? "",
        lat: (cry as any).lat ?? undefined,
        lng: (cry as any).lng ?? undefined,
        relatedCryId: (cry as any).relatedCryId ?? null,
      });
      setEditPhotoPath((cry as any).photoPath ?? null);
    }
  }

  const onSubmit = (values: FormValues) => {
    setSubmitError(null);
    updateCry.mutate(
      { id, data: { ...values, occurredAt: new Date(values.occurredAt).toISOString(), relatedCryId: relatedCryId, photoPath: editPhotoPath } as any },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCryQueryKey(id) });
          setIsEditing(false); setSaveSuccess(true); setTimeout(() => setSaveSuccess(false), 3000);
        },
        onError: (err: unknown) => {
          setSubmitError((err as { message?: string })?.message ?? "Error al guardar");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto space-y-4 animate-pulse">
        <Skeleton className="h-10 w-32 rounded-xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-60 w-full rounded-3xl" />
      </div>
    );
  }

  if (!cry) {
    return (
      <div className="text-center py-20">
        <p className="text-4xl mb-4">💧</p>
        <p className="text-muted-foreground">No se encontró este lloro.</p>
        <Button variant="ghost" onClick={() => setLocation("/dashboard")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver
        </Button>
      </div>
    );
  }

  const relatedCry = (cry as any).relatedCry as { id: number; intensity: number; occurredAt: string; cryType?: string | null; reason?: string | null } | null | undefined;
  const linkedBy = ((cry as any).linkedBy as Array<{ id: number; intensity: number; occurredAt: string; cryType?: string | null; reason?: string | null }>) ?? [];
  // Con un misterio sin resolver, el motivo real queda oculto para el resto
  const hideReason = !!mystery && !mystery.isMine && mystery.myGuessIndex == null;

  return (
    <div className="max-w-xl mx-auto space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => history.back()} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        {isOwner && !isEditing && (
          <Button size="sm" variant="outline" onClick={() => setIsEditing(true)} className="rounded-xl gap-1.5">
            <Edit2 className="w-3.5 h-3.5" /> Editar
          </Button>
        )}
        {isEditing && (
          <Button size="sm" variant="ghost" onClick={cancelEdit} className="rounded-xl text-muted-foreground gap-1.5">
            <X className="w-3.5 h-3.5" /> Cancelar
          </Button>
        )}
      </div>

      {saveSuccess && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-2xl px-4 py-3 text-sm font-medium animate-in fade-in">
          ✓ Cambios guardados
        </div>
      )}

      {/* ── VIEW MODE ── */}
      {!isEditing && (
        <>
          {/* Intensity hero */}
          <div className="glass rounded-3xl overflow-hidden">
            <div className="p-6 text-center space-y-3">
              <div className="text-7xl">{INTENSITY_EMOJI(cry.intensity)}</div>
              <div>
                <span className="text-4xl font-heading font-black text-primary">{cry.intensity}</span>
                <span className="text-xl text-muted-foreground font-heading">/10</span>
              </div>
              {cry.cryType && (
                <span className="inline-block px-3 py-1 bg-secondary text-secondary-foreground rounded-full text-sm font-medium">
                  {cry.cryType}
                </span>
              )}
              <p className="text-sm text-muted-foreground">
                {format(new Date(cry.occurredAt), "EEEE d 'de' MMMM, p", { locale: es })}
              </p>
              {!isOwner && (
                <p className="text-xs font-medium text-primary/80">por {cry.userName}</p>
              )}
            </div>
          </div>

          {/* Fotos del momento */}
          {(() => {
            const ownerPhoto = (cry as any).photoPath as string | null;
            const collabPhoto = (cry as any).collaboratorPhotoPath as string | null;
            if (!ownerPhoto && !collabPhoto) return null;
            const cu = (cry as any).collaboratorUser as { name: string } | null;
            const both = !!ownerPhoto && !!collabPhoto;
            const isCollaborative = (cry as any).collaboratorUserId != null;
            return (
              <div className="glass rounded-3xl overflow-hidden">
                <div className="p-5 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" /> {both ? "Fotos del momento" : "Foto del momento"}
                  </p>
                  <div className={both ? "grid grid-cols-2 gap-3" : ""}>
                    {ownerPhoto && (
                      <figure className="space-y-1.5">
                        <img
                          src={`/api/storage${ownerPhoto}`}
                          alt={`Foto de ${cry.userName}`}
                          loading="lazy"
                          decoding="async"
                          className={`w-full rounded-2xl object-cover bg-muted ${both ? "aspect-square" : "max-h-96"}`}
                        />
                        {isCollaborative && (
                          <figcaption className="text-xs text-muted-foreground text-center font-medium">{cry.userName}</figcaption>
                        )}
                      </figure>
                    )}
                    {collabPhoto && (
                      <figure className="space-y-1.5">
                        <img
                          src={`/api/storage${collabPhoto}`}
                          alt={`Foto de ${cu?.name ?? "colaborador"}`}
                          loading="lazy"
                          decoding="async"
                          className={`w-full rounded-2xl object-cover bg-muted ${both ? "aspect-square" : "max-h-96"}`}
                        />
                        <figcaption className="text-xs text-muted-foreground text-center font-medium">{cu?.name ?? "Colaborador"}</figcaption>
                      </figure>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Misterio */}
          {mystery && <MysteryCard mystery={mystery} cryId={id} />}

          {/* Details */}
          <div className="glass rounded-3xl overflow-hidden">
            <div className="p-5 space-y-4">
              {cry.reason && !hideReason && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">¿Por qué lloraste?</p>
                  <p className="text-sm">{cry.reason}</p>
                </div>
              )}
              {hideReason && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">¿Por qué lloraste?</p>
                  <p className="text-sm italic text-muted-foreground">🕵️ Es un misterio… haz tu deducción arriba.</p>
                </div>
              )}
              {cry.trigger && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Detonante</p>
                  <p className="text-sm">{cry.trigger}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                {cry.durationMinutes != null && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Duración</p>
                    <p className="text-sm">{cry.durationMinutes} min</p>
                  </div>
                )}
                {cry.wasAlone != null && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">¿Solo/a?</p>
                    <p className="text-sm">{cry.wasAlone ? "Sí" : "No, acompañado/a"}</p>
                  </div>
                )}
                {cry.location && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Lugar</p>
                    <p className="text-sm flex items-center gap-1"><MapPin className="w-3 h-3" />{cry.location}</p>
                  </div>
                )}
              </div>
              {isOwner && cry.notes && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Notas privadas</p>
                  <p className="text-sm text-muted-foreground italic">{cry.notes}</p>
                </div>
              )}
              {(cry as any).lat != null && (cry as any).lng != null && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Ubicación</p>
                  <StaticMap lat={(cry as any).lat} lng={(cry as any).lng} />
                </div>
              )}
            </div>
          </div>

          {/* Linked cry (outbound) */}
          {relatedCry && (
            <div className="glass rounded-3xl overflow-hidden">
              <div className="p-5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> Vinculado a
                </p>
                <Link href={`/cry/${relatedCry.id}`}>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20 hover:border-primary/40 transition-colors cursor-pointer">
                    <span className="text-2xl">{INTENSITY_EMOJI(relatedCry.intensity)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">
                        {relatedCry.reason || `Intensidad ${relatedCry.intensity}/10`}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(relatedCry.occurredAt), "d 'de' MMMM yyyy", { locale: es })}
                        {relatedCry.cryType && ` · ${relatedCry.cryType}`}
                      </div>
                    </div>
                    <ArrowLeft className="w-4 h-4 text-primary/50 rotate-180 shrink-0" />
                  </div>
                </Link>
              </div>
            </div>
          )}

          {/* Cries that link to this one (inbound) */}
          {linkedBy.length > 0 && (
            <div className="glass rounded-3xl overflow-hidden">
              <div className="p-5 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> Lloros vinculados a este
                </p>
                {linkedBy.map((linked) => (
                  <Link key={linked.id} href={`/cry/${linked.id}`}>
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary/30 border border-border hover:border-primary/30 transition-colors cursor-pointer">
                      <span className="text-xl">{INTENSITY_EMOJI(linked.intensity)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {linked.reason || `Intensidad ${linked.intensity}/10`}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(linked.occurredAt), "d 'de' MMMM yyyy", { locale: es })}
                          {linked.cryType && ` · ${linked.cryType}`}
                        </div>
                      </div>
                      <ArrowLeft className="w-4 h-4 text-muted-foreground rotate-180 shrink-0" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {/* ── SECCIÓN COLABORADOR: vista del dueño ── */}
          {isOwner && (cry as any).collaboratorUserId && (() => {
            const cu = (cry as any).collaboratorUser as { id: number; name: string; handle: string | null; imageUrl: string | null } | null;
            const responded = (cry as any).collaboratorRespondedAt != null;
            const sameLocation = (cry as any).collaboratorSameLocation as boolean | null;
            const cNote = (cry as any).collaboratorNote as string | null;
            const cLat = (cry as any).collaboratorLat as number | null;
            const cLng = (cry as any).collaboratorLng as number | null;
            return (
              <div className="glass rounded-3xl overflow-hidden border border-primary/25">
                <div className="p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <p className="text-sm font-semibold text-primary">Lloro colaborativo</p>
                    {responded
                      ? <span className="ml-auto text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5 font-medium flex items-center gap-1"><Check className="w-3 h-3" /> Respondido</span>
                      : <span className="ml-auto text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5 font-medium">Pendiente</span>}
                  </div>

                  <div className="flex items-center gap-3">
                    {cu?.imageUrl
                      ? <img src={cu.imageUrl} alt={cu.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                      : <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                          {cu?.name?.[0]?.toUpperCase() ?? "?"}
                        </div>}
                    <div>
                      <p className="text-sm font-semibold">{cu?.name ?? "Colaborador"}</p>
                      {cu?.handle && <p className="text-xs text-muted-foreground">@{cu.handle}</p>}
                    </div>
                  </div>

                  {responded && (
                    <div className="space-y-2 border-t border-border/40 pt-3">
                      {sameLocation != null && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">
                            {sameLocation ? "Estaban en el mismo sitio" : "Estaban en un sitio diferente"}
                          </p>
                        </div>
                      )}
                      {!sameLocation && cLat != null && cLng != null && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Ubicación del colaborador</p>
                          <StaticMap lat={cLat} lng={cLng} />
                        </div>
                      )}
                      {cNote && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Nota</p>
                          <p className="text-sm italic text-muted-foreground">"{cNote}"</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ── SECCIÓN COLABORADOR: vista del colaborador ── */}
          {!isOwner && me && (cry as any).collaboratorUserId === me.id && (() => {
            const alreadyResponded = (cry as any).collaboratorRespondedAt != null;
            const existingSameLocation = (cry as any).collaboratorSameLocation as boolean | null;
            const existingNote = (cry as any).collaboratorNote as string | null;
            const existingLat = (cry as any).collaboratorLat as number | null;
            const existingLng = (cry as any).collaboratorLng as number | null;
            const existingPhotoPath = (cry as any).collaboratorPhotoPath as string | null;

            const handleSubmit = () => {
              setCollabSubmitError(null);
              if (collabSameLocation === null) {
                setCollabSubmitError("Indica si estabas en el mismo sitio o en otro.");
                return;
              }
              respondAsCollaborator.mutate(
                { id, data: { note: collabNote || null, sameLocation: collabSameLocation, lat: collabLat, lng: collabLng, collaboratorPhotoPath: collabPhotoPath } as any },
                {
                  onSuccess: () => {
                    queryClient.invalidateQueries({ queryKey: getGetCryQueryKey(id) });
                    setCollabSaveSuccess(true); setTimeout(() => setCollabSaveSuccess(false), 3000);
                  },
                  onError: (e: unknown) => setCollabSubmitError((e as { message?: string })?.message ?? "Error al guardar"),
                }
              );
            };

            return (
              <div className="glass rounded-3xl overflow-hidden border border-primary/30">
                <div className="p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <p className="text-sm font-semibold text-primary">Tu perspectiva en este lloro</p>
                    {alreadyResponded && (
                      <span className="ml-auto text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5 font-medium flex items-center gap-1">
                        <Check className="w-3 h-3" /> Guardado
                      </span>
                    )}
                  </div>

                  {alreadyResponded && !collabSaveSuccess && (
                    <div className="space-y-2 text-sm text-muted-foreground border border-border/40 rounded-xl p-3 bg-card">
                      <p>{existingSameLocation ? "✅ Estabas en el mismo sitio" : "📍 Estabas en un sitio diferente"}</p>
                      {existingNote && <p className="italic">"{existingNote}"</p>}
                      {!existingSameLocation && existingLat != null && existingLng != null && (
                        <div className="pt-1"><StaticMap lat={existingLat} lng={existingLng} /></div>
                      )}
                      <button type="button" onClick={() => {
                        setCollabSameLocation(existingSameLocation);
                        setCollabNote(existingNote ?? "");
                        setCollabPhotoPath(existingPhotoPath);
                        if (existingSameLocation === false && existingLat != null && existingLng != null) {
                          setCollabLat(existingLat); setCollabLng(existingLng);
                        }
                        setCollabSaveSuccess(true);
                      }} className="text-xs text-primary font-semibold hover:underline mt-1">
                        Editar respuesta
                      </button>
                    </div>
                  )}

                  {(!alreadyResponded || collabSaveSuccess) && (
                    <div className="space-y-4">
                      {/* Ubicación */}
                      <div>
                        <p className="text-sm font-medium mb-2">¿Dónde estabas?</p>
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button"
                            onClick={() => { setCollabSameLocation(true); setCollabShowMap(false); setCollabLat(undefined); setCollabLng(undefined); }}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-sm font-medium transition-colors ${collabSameLocation === true ? "border-primary bg-primary/10 text-primary" : "border-border/50 bg-card hover:border-primary/30"}`}>
                            <span className="text-xl">📍</span>
                            Mismo sitio
                          </button>
                          <button type="button"
                            onClick={() => { setCollabSameLocation(false); setCollabShowMap(true); }}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-sm font-medium transition-colors ${collabSameLocation === false ? "border-primary bg-primary/10 text-primary" : "border-border/50 bg-card hover:border-primary/30"}`}>
                            <span className="text-xl">🗺️</span>
                            Otro sitio
                          </button>
                        </div>
                      </div>

                      {collabSameLocation === false && (
                        <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                          <LocationPickerMap
                            lat={collabLat} lng={collabLng}
                            onPick={(la, lo) => { setCollabLat(la); setCollabLng(lo); }}
                            onClear={() => { setCollabLat(undefined); setCollabLng(undefined); }}
                          />
                        </div>
                      )}

                      {/* Nota */}
                      <div>
                        <p className="text-sm font-medium mb-1.5">Añade una nota (opcional)</p>
                        <Textarea
                          value={collabNote}
                          onChange={e => setCollabNote(e.target.value)}
                          placeholder="¿Cómo viviste tú ese momento?"
                          className="resize-none h-20 rounded-xl"
                        />
                      </div>

                      {/* Foto */}
                      <div>
                        <p className="text-sm font-medium mb-1.5">Tu foto del momento (opcional)</p>
                        <PhotoPicker value={collabPhotoPath} onChange={setCollabPhotoPath} label="Añadir tu foto" />
                      </div>

                      {collabSubmitError && (
                        <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{collabSubmitError}</span>
                        </div>
                      )}

                      {collabSaveSuccess && (
                        <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-3 py-2 text-sm font-medium animate-in fade-in">
                          ✓ Respuesta guardada
                        </div>
                      )}

                      <Button type="button" onClick={handleSubmit}
                        className="w-full rounded-xl bg-primary hover:bg-primary/90"
                        disabled={respondAsCollaborator.isPending || collabSameLocation === null}>
                        {respondAsCollaborator.isPending ? "Guardando…" : "Guardar mi perspectiva"}{" "}
                        <Heart className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </>
      )}

      {/* ── EDIT MODE ── */}
      {isEditing && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

            {/* Intensidad */}
            <div className="glass rounded-3xl overflow-hidden">
              <div className="p-5 space-y-4">
                <FormField control={form.control} name="intensity" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-semibold">¿Qué tan intenso fue?</FormLabel>
                    <div className="flex flex-col items-center gap-4 py-3">
                      <div className="text-6xl transition-all duration-200">{INTENSITY_EMOJI(field.value)}</div>
                      <FormControl>
                        <Slider min={1} max={10} step={1} value={[field.value]} onValueChange={(v) => field.onChange(v[0])} className="w-full" />
                      </FormControl>
                      <div className="flex justify-between w-full text-xs text-muted-foreground font-medium px-1">
                        <span>1 · Una lagrimita</span>
                        <span className="font-black text-lg text-primary">{field.value}</span>
                        <span>10 · Mar de lágrimas</span>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />

                {intensity === 10 && (
                  <div className="bg-danger/10 border border-danger/20 rounded-2xl p-4 animate-in zoom-in-95 duration-300">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-bold text-danger text-sm">Parece que ha sido duro</h4>
                        <p className="text-xs text-danger/80 mb-3">No estás solo. Puedes contactar a alguien del grupo:</p>
                        <div className="flex flex-wrap gap-2">
                          {users?.map(u => (
                            <span key={u.id} className="bg-white/50 dark:bg-black/20 px-3 py-1.5 rounded-full text-xs font-medium border border-danger/10">{u.name}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Detalles */}
            <div className="glass rounded-3xl overflow-hidden">
              <div className="p-5 space-y-5">

                <FormField control={form.control} name="cryType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de lloro</FormLabel>
                    <CryTypePicker
                      value={field.value || undefined}
                      onChange={(type) => field.onChange(type ?? "")}
                    />
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="reason" render={({ field }) => (
                  <FormItem>
                    <FormLabel>¿Por qué lloraste?</FormLabel>
                    <FormControl><Input placeholder="Ej. Me sentí abrumado…" {...field} className="rounded-xl" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="trigger" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Detonante</FormLabel>
                    <FormControl><Input placeholder="Una canción, un comentario…" {...field} className="rounded-xl" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* Vincular a otro lloro */}
                {me && (
                  <CryLinkPicker
                    value={relatedCryId}
                    onChange={(linkId) => form.setValue("relatedCryId", linkId)}
                    userId={me.id}
                    excludeId={id}
                  />
                )}

                <FormField control={form.control} name="occurredAt" render={({ field }) => (
                  <FormItem>
                    <FormLabel>¿Cuándo fue?</FormLabel>
                    <FormControl><Input type="datetime-local" {...field} className="rounded-xl" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="grid grid-cols-2 gap-3">
                  <FormField control={form.control} name="durationMinutes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duración (min)</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="15" min={0} {...field} value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                          className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lugar</FormLabel>
                      <FormControl><Input placeholder="Mi cuarto…" {...field} className="rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div>
                  <button type="button" onClick={() => setShowMap(!showMap)}
                    className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors">
                    <MapPin className="w-4 h-4" />
                    {lat != null ? "📍 Ubicación marcada en el mapa" : "Marcar en el mapa (opcional)"}
                    <span className="text-xs text-muted-foreground ml-1">{showMap ? "▲" : "▼"}</span>
                  </button>
                  {showMap && (
                    <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
                      <LocationPickerMap lat={lat} lng={lng} onPick={handlePickLocation} onClear={handleClearLocation} />
                    </div>
                  )}
                </div>

                <FormField control={form.control} name="wasAlone" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-xl border p-4 bg-card">
                    <div className="space-y-0.5">
                      <FormLabel className="text-sm">¿Estabas solo/a?</FormLabel>
                      <FormDescription className="text-xs">A veces es bueno estar acompañado.</FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas privadas</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Escribe lo que necesites sacar…" className="resize-none h-20 rounded-xl" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>

            {/* Foto */}
            <div className="glass rounded-3xl overflow-hidden">
              <div className="p-5 space-y-3">
                <p className="text-sm font-semibold">📷 Foto del momento <span className="text-muted-foreground font-normal">(opcional)</span></p>
                <PhotoPicker value={editPhotoPath} onChange={setEditPhotoPath} />
              </div>
            </div>

            {submitError && (
              <div className="flex items-start gap-2 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <Button type="submit" className="w-full h-14 text-base rounded-2xl shadow-lg bg-primary hover:bg-primary/90 font-semibold" disabled={updateCry.isPending}>
              {updateCry.isPending ? "Guardando…" : "Guardar cambios"}{" "}
              <Heart className="w-4 h-4 ml-2" />
            </Button>
          </form>
        </Form>
      )}
    </div>
  );
}
