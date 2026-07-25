import { useRef, useState, useEffect } from "react";
import { useUser, useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  useUpdateMe,
  getGetMeQueryKey,
  getListUsersQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, Camera, Loader2, Pencil, Check, X, AtSign, Palette, Smartphone, Bell } from "lucide-react";
import { PushSettings } from "@/components/push-settings";
import { ThemeToggle } from "@/components/theme-toggle";
import { PWAInstallGuide } from "@/components/pwa-install-guide";
import { ImageCropModal } from "@/components/image-crop-modal";
import { DehydrationCard, BadgesSection, GotasCard, FeaturedBadgeChips } from "@/components/gamification";
import { useGetGamificationSummary } from "@workspace/api-client-react";

const HANDLE_RE = /^[a-z][a-z0-9_]{2,19}$/;

export function ProfilePage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const { data: dbUser } = useGetMe();
  const { data: gamification } = useGetGamificationSummary();
  const updateMe = useUpdateMe();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  const [editingHandle, setEditingHandle] = useState(false);
  const [handleInput, setHandleInput] = useState("");
  const [handleChecking, setHandleChecking] = useState(false);
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleSuggestion, setHandleSuggestion] = useState<string | null>(null);
  const [handleError, setHandleError] = useState<string | null>(null);
  const [handleSaved, setHandleSaved] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const currentName = dbUser?.name ?? user?.fullName ?? "";
  const currentHandle = dbUser?.handle ?? null;
  const normalizedHandle = handleInput.trim().toLowerCase();
  const handleFormatValid = HANDLE_RE.test(normalizedHandle);

  function startEditingName() {
    setNameInput(currentName);
    setNameError(null);
    setNameSaved(false);
    setEditingName(true);
  }

  function cancelEditingName() {
    setEditingName(false);
    setNameError(null);
  }

  async function saveName() {
    const trimmed = nameInput.trim();
    if (!trimmed) { setNameError("El nombre no puede estar vacío."); return; }
    if (trimmed === currentName) { setEditingName(false); return; }
    setSavingName(true);
    setNameError(null);
    try {
      const email = user?.primaryEmailAddress?.emailAddress ?? dbUser?.email ?? "";
      const imageUrl = user?.imageUrl ?? undefined;
      const res = await fetch("/api/users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, email, imageUrl }),
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? `Error ${res.status}`);
      }
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
      setEditingName(false);
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 3000);
    } catch (err: unknown) {
      setNameError((err as Error)?.message ?? "No se pudo guardar el nombre.");
    } finally {
      setSavingName(false);
    }
  }

  function startEditingHandle() {
    setHandleInput(currentHandle ?? "");
    setHandleAvailable(null);
    setHandleSuggestion(null);
    setHandleError(null);
    setHandleSaved(false);
    setEditingHandle(true);
  }

  function cancelEditingHandle() {
    setEditingHandle(false);
    setHandleError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }

  useEffect(() => {
    if (!editingHandle) return;
    setHandleAvailable(null);
    setHandleSuggestion(null);
    if (!normalizedHandle || !handleFormatValid) return;
    if (normalizedHandle === currentHandle) { setHandleAvailable(true); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setHandleChecking(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/check-handle?handle=${encodeURIComponent(normalizedHandle)}`, { credentials: "include" });
        const data = await res.json() as { available: boolean; suggestion: string | null };
        setHandleAvailable(data.available);
        setHandleSuggestion(data.suggestion);
      } catch {
        setHandleAvailable(null);
      } finally {
        setHandleChecking(false);
      }
    }, 450);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [normalizedHandle, handleFormatValid, editingHandle, currentHandle]);

  async function saveHandle() {
    if (!handleFormatValid || handleAvailable === false) return;
    updateMe.mutate(
      { data: { handle: normalizedHandle } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          setEditingHandle(false);
          setHandleSaved(true);
          setTimeout(() => setHandleSaved(false), 3000);
        },
        onError: (err: unknown) => {
          const msg = (err as { message?: string })?.message ?? "No se pudo guardar";
          setHandleError(msg);
        },
      },
    );
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoError("Por favor selecciona una imagen (JPG, PNG, GIF…)"); return; }
    if (file.size > 10 * 1024 * 1024) { setPhotoError("La imagen no puede pesar más de 10 MB"); return; }
    setPhotoError(null);
    setCropFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleCropConfirm(blob: Blob) {
    setCropFile(null);
    if (!user) return;
    setUploading(true);
    setPhotoError(null);
    try {
      const file = new File([blob], "profile.png", { type: "image/png" });
      await user.setProfileImage({ file });
      const email = user.primaryEmailAddress?.emailAddress ?? dbUser?.email ?? "";
      const imageUrl = user.imageUrl ?? undefined;
      await fetch("/api/users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: currentName, email, imageUrl }),
        credentials: "include",
      });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
    } catch (err: unknown) {
      const clerkErr = err as { errors?: Array<{ message: string }> };
      setPhotoError(clerkErr?.errors?.[0]?.message ?? "No se pudo subir la foto. Inténtalo de nuevo.");
    } finally {
      setUploading(false);
    }
  }

  const handleCanSave = handleFormatValid && handleAvailable === true && !updateMe.isPending && !handleChecking;

  return (
    <>
      {cropFile && (
        <ImageCropModal
          file={cropFile}
          onCrop={handleCropConfirm}
          onCancel={() => { setCropFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
        />
      )}

      <div className="space-y-5 max-w-2xl mx-auto animate-in fade-in duration-500">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-black text-foreground leading-tight">
            Tu <span className="text-primary">Perfil</span>
          </h1>
          <p className="text-sm text-muted-foreground">Ajustes y cuenta.</p>
        </div>

        <div className="glass rounded-3xl overflow-hidden">
          <div className="p-5 sm:p-7">
            <div className="flex flex-col sm:flex-row items-center gap-6">

              {/* Avatar */}
              <div className="relative group shrink-0">
                <Avatar className="h-24 w-24 border-4 border-primary/20 shadow-md">
                  <AvatarImage src={user?.imageUrl} className="object-cover" />
                  <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                    {currentName.substring(0, 2).toUpperCase() || "ME"}
                  </AvatarFallback>
                </Avatar>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute inset-0 rounded-full flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                  title="Cambiar foto"
                >
                  {uploading
                    ? <Loader2 className="w-6 h-6 text-white animate-spin" />
                    : <Camera className="w-6 h-6 text-white" />}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
              </div>

              <div className="flex-1 text-center sm:text-left space-y-3 min-w-0">

                {/* Name */}
                {!editingName && gamification && gamification.featuredBadges.length > 0 && (
                  <div className="flex justify-center sm:justify-start">
                    <FeaturedBadgeChips badges={gamification.featuredBadges} size="md" />
                  </div>
                )}

                {editingName ? (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Nombre o apodo</label>
                    <div className="flex items-center gap-2">
                      <Input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") saveName(); if (e.key === "Escape") cancelEditingName(); }}
                        maxLength={50}
                        placeholder="Tu nombre o apodo"
                        className="rounded-xl text-base font-bold h-10"
                        autoFocus
                      />
                      <Button size="icon" variant="ghost" onClick={saveName} disabled={savingName} className="shrink-0 rounded-full text-green-600 hover:bg-green-50">
                        {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      </Button>
                      <Button size="icon" variant="ghost" onClick={cancelEditingName} disabled={savingName} className="shrink-0 rounded-full text-muted-foreground hover:bg-muted">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    {nameError && <p className="text-xs text-danger">{nameError}</p>}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 justify-center sm:justify-start">
                    <h2 className="text-2xl font-bold truncate">{currentName || "Sin nombre"}</h2>
                    <button onClick={startEditingName} className="shrink-0 p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Cambiar nombre">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {nameSaved && (
                  <p className="text-xs text-green-600 flex items-center gap-1 justify-center sm:justify-start">
                    <Check className="w-3 h-3" /> Nombre guardado
                  </p>
                )}

                {/* Handle */}
                {editingHandle ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">@usuario</label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">@</span>
                        <Input
                          value={handleInput}
                          onChange={(e) => setHandleInput(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                          onKeyDown={(e) => { if (e.key === "Enter" && handleCanSave) saveHandle(); if (e.key === "Escape") cancelEditingHandle(); }}
                          maxLength={20}
                          placeholder="tu_nombre"
                          className="pl-7 rounded-xl h-10 font-mono text-sm"
                          autoFocus
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          {normalizedHandle && handleFormatValid && (
                            handleChecking
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                              : handleAvailable === true
                                ? <Check className="w-3.5 h-3.5 text-green-500" />
                                : handleAvailable === false
                                  ? <X className="w-3.5 h-3.5 text-red-400" />
                                  : null
                          )}
                        </div>
                      </div>
                      <Button size="icon" variant="ghost" onClick={saveHandle} disabled={!handleCanSave} className="shrink-0 rounded-full text-green-600 hover:bg-green-50 disabled:opacity-30">
                        {updateMe.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      </Button>
                      <Button size="icon" variant="ghost" onClick={cancelEditingHandle} className="shrink-0 rounded-full text-muted-foreground hover:bg-muted">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="h-4 text-xs px-1">
                      {normalizedHandle && !handleFormatValid && <span className="text-amber-500">3-20 chars, solo a-z 0-9 _</span>}
                      {handleFormatValid && !handleChecking && handleAvailable === false && (
                        <span className="text-red-500">
                          @{normalizedHandle} ya está en uso.{" "}
                          {handleSuggestion && (
                            <button type="button" onClick={() => setHandleInput(handleSuggestion)} className="underline text-primary">
                              Usar @{handleSuggestion}
                            </button>
                          )}
                        </span>
                      )}
                      {handleFormatValid && !handleChecking && handleAvailable === true && (
                        <span className="text-green-600">✓ @{normalizedHandle} disponible</span>
                      )}
                    </div>
                    {handleError && <p className="text-xs text-danger">{handleError}</p>}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 justify-center sm:justify-start">
                    {currentHandle ? (
                      <span className="text-base font-mono font-semibold text-primary/80 bg-primary/8 px-2.5 py-0.5 rounded-full">
                        @{currentHandle}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground italic">Sin @usuario</span>
                    )}
                    <button onClick={startEditingHandle} className="shrink-0 p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Cambiar @usuario">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {handleSaved && (
                  <p className="text-xs text-green-600 flex items-center gap-1 justify-center sm:justify-start">
                    <Check className="w-3 h-3" /> @usuario guardado
                  </p>
                )}

                <p className="text-sm text-muted-foreground truncate">{user?.primaryEmailAddress?.emailAddress}</p>

                <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="rounded-full text-sm border-primary/30 text-primary hover:bg-primary/10">
                    {uploading ? <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" />Subiendo…</> : <><Camera className="w-3 h-3 mr-1.5" />Cambiar foto</>}
                  </Button>
                  {!editingName && (
                    <Button variant="outline" size="sm" onClick={startEditingName} className="rounded-full text-sm border-primary/30 text-primary hover:bg-primary/10">
                      <Pencil className="w-3 h-3 mr-1.5" />Cambiar nombre
                    </Button>
                  )}
                  {!editingHandle && (
                    <Button variant="outline" size="sm" onClick={startEditingHandle} className="rounded-full text-sm border-primary/30 text-primary hover:bg-primary/10">
                      <AtSign className="w-3 h-3 mr-1.5" />Cambiar @usuario
                    </Button>
                  )}
                </div>

                {photoError && <p className="text-xs text-danger">{photoError}</p>}
              </div>
            </div>
          </div>
        </div>

        {/* Gamificación: nivel, rachas y gotas */}
        <DehydrationCard />

        {/* Insignias del Arte de Llorar */}
        <BadgesSection />

        {/* Monedero de gotas */}
        <GotasCard />

        {/* Notificaciones push */}
        <div className="glass rounded-3xl overflow-hidden">
          <div className="px-5 pt-5 pb-2 flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold">Notificaciones en el móvil</h2>
          </div>
          <div className="px-5 pb-5">
            <PushSettings />
          </div>
        </div>

        {/* PWA install guide */}
        <div className="glass rounded-3xl overflow-hidden">
          <div className="px-5 pt-5 pb-2 flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold">¿Cómo ponerme la app de La Llorería?</h2>
          </div>
          <div className="px-5 pb-5">
            <PWAInstallGuide />
          </div>
        </div>

        {/* Theme picker */}
        <div className="glass rounded-3xl overflow-hidden">
          <div className="px-5 pt-5 pb-2 flex items-center gap-2">
            <Palette className="w-4 h-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold">Apariencia</h2>
          </div>
          <div className="px-5 pb-5">
            <ThemeToggle />
          </div>
        </div>

        {/* Account / danger zone */}
        <div className="glass rounded-3xl overflow-hidden border border-danger/20">
          <div className="px-5 pt-5 pb-2">
            <h2 className="text-sm font-bold text-danger">Cuenta</h2>
          </div>
          <div className="px-5 pb-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Para gestionar la privacidad, cambio de contraseña u otros detalles, por favor contacta al administrador del grupo.
            </p>
            <Button variant="outline" className="w-full text-danger border-danger/30 hover:bg-danger/10" onClick={() => signOut()}>
              <LogOut className="w-4 h-4 mr-2" /> Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
