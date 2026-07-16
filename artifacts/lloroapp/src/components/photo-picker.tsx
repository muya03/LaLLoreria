import { useRef, useState } from "react";
import { Camera, X, ImageIcon, Loader2 } from "lucide-react";

interface PhotoPickerProps {
  value: string | null;
  onChange: (objectPath: string | null) => void;
  label?: string;
}

export function PhotoPicker({ value, onChange, label = "Añadir foto" }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      const urlRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
      });
      if (!urlRes.ok) throw new Error("No se pudo obtener la URL de subida");
      const { uploadURL, objectPath } = await urlRes.json();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/jpeg" },
      });
      if (!uploadRes.ok) throw new Error("Error al subir la foto");

      onChange(objectPath);
    } catch (err) {
      setError((err as Error).message ?? "Error al subir la foto");
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = () => {
    onChange(null);
    setError(null);
  };

  const photoUrl = value ? `/api/storage${value}` : null;

  return (
    <div className="space-y-2">
      {photoUrl ? (
        <div className="relative rounded-2xl overflow-hidden aspect-video bg-muted">
          <img
            src={photoUrl}
            alt="Foto del lloro"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="w-full flex flex-col items-center justify-center gap-2 py-6 rounded-2xl border-2 border-dashed border-border/50 bg-white/20 dark:bg-white/5 hover:border-primary/40 hover:bg-primary/5 transition-all active:scale-[0.98] disabled:opacity-50"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
              <span className="text-xs text-muted-foreground">Subiendo foto…</span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-primary/70" />
                <ImageIcon className="w-4 h-4 text-primary/40" />
              </div>
              <span className="text-sm font-medium text-muted-foreground">{label}</span>
              <span className="text-xs text-muted-foreground/60">Toca para abrir la cámara o galería</span>
            </>
          )}
        </button>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
