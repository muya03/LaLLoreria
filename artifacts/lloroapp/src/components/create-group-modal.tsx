import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateGroup, useCheckGroupSlug, getCheckGroupSlugQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Check, X, Loader2 } from "lucide-react";

interface CreateGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (groupId: number) => void;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .substring(0, 30);
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const MAX = 300;
        let w = img.width, h = img.height;
        if (w > h) { if (w > MAX) { h = Math.round(h * MAX / w); w = MAX; } }
        else { if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; } }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = reject;
      img.src = e.target!.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function CreateGroupModal({ open, onOpenChange, onCreated }: CreateGroupModalProps) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManual, setSlugManual] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [slugDebounced, setSlugDebounced] = useState("");
  const [error, setError] = useState("");

  const createGroup = useCreateGroup();
  const { data: slugCheck, isFetching: checkingSlug } = useCheckGroupSlug(
    { slug: slugDebounced },
    { query: { queryKey: getCheckGroupSlugQueryKey({ slug: slugDebounced }), enabled: slugDebounced.length >= 3 } }
  );

  useEffect(() => {
    if (!slugManual) setSlug(slugify(name));
  }, [name, slugManual]);

  useEffect(() => {
    const t = setTimeout(() => setSlugDebounced(slug), 450);
    return () => clearTimeout(t);
  }, [slug]);

  const SLUG_RE = /^[a-z][a-z0-9-]{2,29}$/;
  const slugValid = SLUG_RE.test(slug);
  const slugAvailable = slugDebounced === slug && slugValid && slugCheck?.available === true;
  const slugTaken = slugDebounced === slug && slugValid && slugCheck?.available === false;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setImagePreview(compressed);
      setImageData(compressed);
    } catch {
      setError("No se pudo procesar la imagen.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) { setError("El nombre es obligatorio."); return; }
    if (!slugValid) { setError("El identificador tiene un formato incorrecto."); return; }
    if (slugTaken) { setError("Este identificador ya está en uso."); return; }
    try {
      const group = await createGroup.mutateAsync({
        data: { name: name.trim(), slug, imageUrl: imageData ?? undefined },
      });
      qc.invalidateQueries({ queryKey: ["/api/groups"] });
      onCreated?.(group.id);
      handleClose();
    } catch (err: any) {
      setError(err?.response?.data?.error ?? "No se pudo crear el grupo.");
    }
  }

  function handleClose() {
    setName("");
    setSlug("");
    setSlugManual(false);
    setImagePreview(null);
    setImageData(null);
    setError("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Crear grupo</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-24 h-24 rounded-full bg-primary/10 border-2 border-dashed border-primary/40 flex items-center justify-center overflow-hidden hover:border-primary/70 transition-colors"
            >
              {imagePreview
                ? <img src={imagePreview} alt="" className="w-full h-full object-cover" />
                : <Camera className="w-8 h-8 text-primary/50" />
              }
            </button>
            <span className="text-xs text-muted-foreground">Foto del grupo (opcional)</span>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="group-name">Nombre del grupo</Label>
            <Input
              id="group-name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Mis amigos llorones"
              className="rounded-xl"
              maxLength={60}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="group-slug">
              Identificador único
              <span className="ml-2 text-xs text-muted-foreground">(3-30 chars, a-z 0-9 -)</span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
              <Input
                id="group-slug"
                value={slug}
                onChange={e => { setSlugManual(true); setSlug(e.target.value.toLowerCase()); }}
                placeholder="mis-amigos-llorones"
                className="rounded-xl pl-7 pr-9"
                maxLength={30}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {checkingSlug && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                {!checkingSlug && slugAvailable && <Check className="w-4 h-4 text-green-500" />}
                {!checkingSlug && slugTaken && <X className="w-4 h-4 text-red-500" />}
              </span>
            </div>
            {slugTaken && <p className="text-xs text-red-500">Este identificador ya está en uso.</p>}
            {slugValid && slugAvailable && <p className="text-xs text-green-600">¡Disponible!</p>}
          </div>

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-xl">{error}</p>}

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={handleClose} className="flex-1 rounded-xl">
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 rounded-xl"
              disabled={createGroup.isPending || !slugAvailable}
            >
              {createGroup.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Crear grupo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
