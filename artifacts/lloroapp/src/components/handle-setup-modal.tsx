import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2, X, AtSign } from "lucide-react";

const HANDLE_RE = /^[a-z][a-z0-9_]{2,19}$/;

interface Props {
  defaultSuggestion?: string;
}

export function HandleSetupModal({ defaultSuggestion = "" }: Props) {
  const queryClient = useQueryClient();
  const updateMe = useUpdateMe();

  const [handle, setHandle] = useState(defaultSuggestion);
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const normalized = handle.trim().toLowerCase();
  const formatValid = HANDLE_RE.test(normalized);

  useEffect(() => {
    setAvailable(null);
    setSuggestion(null);
    setError(null);

    if (!normalized || !formatValid) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    setChecking(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/check-handle?handle=${encodeURIComponent(normalized)}`, {
          credentials: "include",
        });
        const data = await res.json() as { available: boolean; suggestion: string | null };
        setAvailable(data.available);
        setSuggestion(data.suggestion);
      } catch {
        setAvailable(null);
      } finally {
        setChecking(false);
      }
    }, 450);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [normalized, formatValid]);

  async function handleSave() {
    if (!formatValid || available === false) return;
    setSaving(true);
    setError(null);
    updateMe.mutate(
      { data: { handle: normalized } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
        onError: (err: unknown) => {
          const msg = (err as { message?: string })?.message ?? "No se pudo guardar";
          setError(msg);
          setSaving(false);
        },
      },
    );
  }

  function getStatusIcon() {
    if (!normalized || !formatValid) return null;
    if (checking) return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />;
    if (available === true) return <Check className="w-4 h-4 text-green-500" />;
    if (available === false) return <X className="w-4 h-4 text-red-400" />;
    return null;
  }

  function getHint() {
    if (!normalized) return null;
    if (!formatValid) {
      if (normalized.length < 3) return <span className="text-amber-500">Mínimo 3 caracteres</span>;
      if (normalized.length > 20) return <span className="text-amber-500">Máximo 20 caracteres</span>;
      if (!/^[a-z]/.test(normalized)) return <span className="text-amber-500">Debe empezar por una letra</span>;
      return <span className="text-amber-500">Solo letras minúsculas, números y _</span>;
    }
    if (checking) return <span className="text-muted-foreground">Comprobando disponibilidad…</span>;
    if (available === true) return <span className="text-green-600 font-medium">✓ @{normalized} está disponible</span>;
    if (available === false) {
      return (
        <span className="text-red-500">
          @{normalized} ya está en uso.{" "}
          {suggestion && (
            <button
              type="button"
              onClick={() => setHandle(suggestion)}
              className="underline text-primary hover:text-primary/80 ml-1"
            >
              Usar @{suggestion}
            </button>
          )}
        </span>
      );
    }
    return null;
  }

  const canSave = formatValid && available === true && !saving && !checking;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-background rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6 animate-in zoom-in-95 duration-300">

        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AtSign className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-foreground">Elige tu @usuario</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Tu identificador único dentro de La Llorería. Lo verán tus amigos del grupo y aparecerá en tu perfil público.
          </p>
        </div>

        {/* Input */}
        <div className="space-y-2">
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-lg select-none">
              @
            </span>
            <Input
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              onKeyDown={(e) => { if (e.key === "Enter" && canSave) handleSave(); }}
              maxLength={20}
              placeholder="tu_nombre"
              className="pl-9 pr-10 h-12 rounded-2xl text-base font-mono font-semibold tracking-wide border-2 focus-visible:ring-primary/30"
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2">
              {getStatusIcon()}
            </div>
          </div>

          <div className="h-4 text-xs px-1">
            {getHint()}
          </div>
        </div>

        {/* Rules */}
        <ul className="text-xs text-muted-foreground space-y-1 bg-muted/40 rounded-2xl p-4">
          <li className={`flex items-center gap-2 ${normalized.length >= 3 ? "text-green-600" : ""}`}>
            <span>{normalized.length >= 3 ? "✓" : "·"}</span> Entre 3 y 20 caracteres
          </li>
          <li className={`flex items-center gap-2 ${/^[a-z]/.test(normalized) && normalized.length > 0 ? "text-green-600" : ""}`}>
            <span>{/^[a-z]/.test(normalized) && normalized.length > 0 ? "✓" : "·"}</span> Empieza por una letra
          </li>
          <li className={`flex items-center gap-2 ${normalized.length > 0 && /^[a-z0-9_]+$/.test(normalized) ? "text-green-600" : ""}`}>
            <span>{normalized.length > 0 && /^[a-z0-9_]+$/.test(normalized) ? "✓" : "·"}</span> Solo minúsculas, números y guión bajo (_)
          </li>
        </ul>

        {error && (
          <p className="text-sm text-red-500 text-center bg-red-50 rounded-xl px-4 py-2">{error}</p>
        )}

        <Button
          onClick={handleSave}
          disabled={!canSave}
          className="w-full h-12 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-md"
        >
          {saving ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Guardando…</>
          ) : (
            <>Confirmar @{normalized || "usuario"}</>
          )}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Podrás cambiarlo después en tu perfil.
        </p>
      </div>
    </div>
  );
}
