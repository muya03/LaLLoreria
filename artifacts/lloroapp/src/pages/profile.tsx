import { useRef, useState } from "react";
import { useUser, useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe, getGetMeQueryKey, getListUsersQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, Camera, Loader2, Pencil, Check, X } from "lucide-react";
import { ImageCropModal } from "@/components/image-crop-modal";

export function ProfilePage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const { data: dbUser } = useGetMe();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const currentName = dbUser?.name ?? user?.fullName ?? "";

  function startEditing() {
    setNameInput(currentName);
    setNameError(null);
    setNameSaved(false);
    setEditingName(true);
  }

  function cancelEditing() {
    setEditingName(false);
    setNameError(null);
  }

  async function saveName() {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError("El nombre no puede estar vacío.");
      return;
    }
    if (trimmed === currentName) {
      setEditingName(false);
      return;
    }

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

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setPhotoError("Por favor selecciona una imagen (JPG, PNG, GIF…)");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPhotoError("La imagen no puede pesar más de 10 MB");
      return;
    }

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

  return (
    <>
      {cropFile && (
        <ImageCropModal
          file={cropFile}
          onCrop={handleCropConfirm}
          onCancel={() => { setCropFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
        />
      )}

      <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in duration-500">
        <div>
          <h1 className="text-3xl font-heading font-bold text-primary">Tu Perfil</h1>
          <p className="text-muted-foreground">Ajustes y cuenta.</p>
        </div>

        <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-center gap-6">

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
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </div>

              <div className="flex-1 text-center sm:text-left space-y-3 min-w-0">

                {editingName ? (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Nombre o apodo
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveName();
                          if (e.key === "Escape") cancelEditing();
                        }}
                        maxLength={50}
                        placeholder="Tu nombre o apodo"
                        className="rounded-xl text-base font-bold h-10"
                        autoFocus
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={saveName}
                        disabled={savingName}
                        className="shrink-0 rounded-full text-green-600 hover:bg-green-50"
                      >
                        {savingName
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <Check className="w-4 h-4" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={cancelEditing}
                        disabled={savingName}
                        className="shrink-0 rounded-full text-muted-foreground hover:bg-muted"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    {nameError && (
                      <p className="text-xs text-danger">{nameError}</p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 justify-center sm:justify-start">
                    <h2 className="text-2xl font-bold truncate">{currentName || "Sin nombre"}</h2>
                    <button
                      onClick={startEditing}
                      className="shrink-0 p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                      title="Cambiar nombre"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {nameSaved && (
                  <p className="text-xs text-green-600 flex items-center gap-1 justify-center sm:justify-start">
                    <Check className="w-3 h-3" /> Nombre guardado
                  </p>
                )}

                <p className="text-sm text-muted-foreground truncate">
                  {user?.primaryEmailAddress?.emailAddress}
                </p>

                <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="rounded-full text-sm border-primary/30 text-primary hover:bg-primary/10"
                  >
                    {uploading
                      ? <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" />Subiendo…</>
                      : <><Camera className="w-3 h-3 mr-1.5" />Cambiar foto</>}
                  </Button>
                  {!editingName && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={startEditing}
                      className="rounded-full text-sm border-primary/30 text-primary hover:bg-primary/10"
                    >
                      <Pencil className="w-3 h-3 mr-1.5" />
                      Cambiar nombre
                    </Button>
                  )}
                </div>

                {photoError && <p className="text-xs text-danger">{photoError}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden border-danger/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-danger text-base">Cuenta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Para gestionar la privacidad, cambio de contraseña u otros detalles, por favor contacta al administrador del grupo.
            </p>
            <Button
              variant="outline"
              className="w-full text-danger border-danger/30 hover:bg-danger/10"
              onClick={() => signOut()}
            >
              <LogOut className="w-4 h-4 mr-2" /> Cerrar sesión
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
