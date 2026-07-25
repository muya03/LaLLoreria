import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Check, Send } from "lucide-react";
import {
  pushSupported,
  getExistingSubscription,
  subscribeToPush,
  unsubscribeFromPush,
  sendTestPush,
} from "@/lib/push";

export function PushSettings() {
  const [supported] = useState(() => pushSupported());
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported) { setEnabled(false); return; }
    getExistingSubscription().then(sub => setEnabled(!!sub)).catch(() => setEnabled(false));
  }, [supported]);

  async function handleEnable() {
    setBusy(true); setError(null); setMessage(null);
    const result = await subscribeToPush();
    setBusy(false);
    if (result.ok) {
      setEnabled(true);
      setMessage("Notificaciones activadas en este dispositivo.");
      setTimeout(() => setMessage(null), 4000);
    } else {
      setError(result.message);
    }
  }

  async function handleDisable() {
    setBusy(true); setError(null); setMessage(null);
    const ok = await unsubscribeFromPush();
    setBusy(false);
    if (ok) { setEnabled(false); setMessage("Notificaciones desactivadas aquí."); setTimeout(() => setMessage(null), 4000); }
    else setError("No se pudieron desactivar.");
  }

  async function handleTest() {
    setBusy(true); setError(null); setMessage(null);
    const ok = await sendTestPush();
    setBusy(false);
    if (ok) { setMessage("Enviada — debería llegarte en un segundo."); setTimeout(() => setMessage(null), 4000); }
    else setError("No se pudo enviar la prueba.");
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Recibe un aviso en el móvil cuando alguien te invite a un lloro, te mande un pañuelo
        o desbloquees una insignia — aunque tengas la app cerrada.
      </p>

      {!supported ? (
        <div className="rounded-xl border border-border/50 bg-white/25 dark:bg-white/5 px-3 py-2.5 text-xs text-muted-foreground">
          Tu navegador no soporta notificaciones push. En iPhone, añade primero La Llorería
          a la pantalla de inicio y ábrela desde ahí.
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {enabled ? (
            <>
              <button
                type="button"
                onClick={handleDisable}
                disabled={busy}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-primary bg-primary/8 text-primary text-sm font-medium transition-all disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Activadas · desactivar
              </button>
              <button
                type="button"
                onClick={handleTest}
                disabled={busy}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-border/50 bg-card text-muted-foreground text-sm font-medium hover:border-primary/40 hover:text-foreground transition-all disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> Probar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleEnable}
              disabled={busy || enabled === null}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-border/50 bg-card text-muted-foreground text-sm font-medium hover:border-primary/40 hover:text-foreground transition-all disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : enabled === null ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
              Activar notificaciones
            </button>
          )}
        </div>
      )}

      {message && <p className="text-xs text-green-600 dark:text-green-400">✓ {message}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
