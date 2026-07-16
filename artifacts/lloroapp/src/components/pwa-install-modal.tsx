import { useState, useEffect } from "react";
import { Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PWAInstallGuide } from "@/components/pwa-install-guide";

const STORAGE_KEY = "lloro-pwa-shown";

export function PWAInstallModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        timer = setTimeout(() => setOpen(true), 1800);
      }
    } catch {}
    return () => { if (timer) clearTimeout(timer); };
  }, []);

  function dismiss() {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch {}
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={dismiss}
      />

      {/* Sheet / dialog */}
      <div className="relative w-full max-w-md bg-card rounded-3xl shadow-2xl shadow-black/20 border border-border/50 overflow-hidden animate-in slide-in-from-bottom-4 duration-300 sm:animate-in sm:fade-in sm:zoom-in-95 sm:duration-200">

        {/* Header */}
        <div className="flex items-start justify-between p-5 pb-3 border-b border-border/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/15 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg text-foreground leading-tight">
                Instala La Llorería
              </h2>
              <p className="text-xs text-muted-foreground">Como una app, en segundos</p>
            </div>
          </div>
          <button
            onClick={dismiss}
            className="p-1.5 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0 mt-0.5"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[70dvh] overflow-y-auto">
          <PWAInstallGuide compact />
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-4 pt-0">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 text-muted-foreground rounded-xl"
            onClick={dismiss}
          >
            Ahora no
          </Button>
          <Button
            size="sm"
            className="flex-1 rounded-xl"
            onClick={dismiss}
          >
            ¡Entendido!
          </Button>
        </div>
      </div>
    </div>
  );
}
