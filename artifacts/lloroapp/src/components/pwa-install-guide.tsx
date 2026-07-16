import { useState, useEffect } from "react";
import { Smartphone, Monitor, Share, MoreVertical, Plus, Download } from "lucide-react";

type Platform = "ios" | "android" | "desktop" | "unknown";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as { MSStream?: unknown }).MSStream;
  const isAndroid = /Android/.test(ua);
  if (isIOS) return "ios";
  if (isAndroid) return "android";
  if (!/Mobi|Android/i.test(ua)) return "desktop";
  return "unknown";
}

const TABS: { id: Platform | "all"; label: string; icon: React.ReactNode }[] = [
  { id: "ios",     label: "iPhone / iPad", icon: <Smartphone className="w-3.5 h-3.5" /> },
  { id: "android", label: "Android",       icon: <Smartphone className="w-3.5 h-3.5" /> },
  { id: "desktop", label: "Ordenador",     icon: <Monitor className="w-3.5 h-3.5" />    },
];

function StepList({ steps }: { steps: { icon: React.ReactNode; text: React.ReactNode }[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="shrink-0 w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center mt-0.5">
            {i + 1}
          </span>
          <div className="flex items-center gap-2 text-sm text-foreground/90 leading-snug">
            {s.icon && <span className="shrink-0 text-primary">{s.icon}</span>}
            <span>{s.text}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

function IOSSteps() {
  return (
    <StepList steps={[
      {
        icon: null,
        text: <>Abre <strong>Safari</strong> (en iPhone / iPad solo funciona desde Safari).</>,
      },
      {
        icon: <Share className="w-4 h-4" />,
        text: <>Pulsa el botón <strong>Compartir</strong> (el cuadrado con una flecha hacia arriba) en la barra inferior.</>,
      },
      {
        icon: <Plus className="w-4 h-4" />,
        text: <>Desplázate y pulsa <strong>"Añadir a pantalla de inicio"</strong>.</>,
      },
      {
        icon: null,
        text: <>Escribe el nombre que quieras o déjalo como está, y pulsa <strong>Añadir</strong>.</>,
      },
      {
        icon: null,
        text: <>¡Listo! Verás el icono de La Llorería en tu pantalla de inicio. Ábrela como cualquier otra app.</>,
      },
    ]} />
  );
}

function AndroidSteps() {
  return (
    <StepList steps={[
      {
        icon: null,
        text: <>Abre la web con <strong>Chrome</strong> (la opción más sencilla en Android).</>,
      },
      {
        icon: <MoreVertical className="w-4 h-4" />,
        text: <>Pulsa los <strong>tres puntos</strong> del menú (arriba a la derecha).</>,
      },
      {
        icon: <Download className="w-4 h-4" />,
        text: <>Toca <strong>"Añadir a pantalla de inicio"</strong> o <strong>"Instalar app"</strong>.</>,
      },
      {
        icon: null,
        text: <>Confirma en el diálogo que aparece.</>,
      },
      {
        icon: null,
        text: <>El icono aparecerá en tu pantalla de inicio. Se abrirá sin la barra del navegador, como una app nativa.</>,
      },
    ]} />
  );
}

function DesktopSteps() {
  return (
    <StepList steps={[
      {
        icon: null,
        text: <>Abre la web con <strong>Chrome</strong> o <strong>Edge</strong>.</>,
      },
      {
        icon: null,
        text: <><strong>Chrome</strong>: busca el icono de instalar (<Download className="w-3.5 h-3.5 inline" />) a la derecha de la barra de direcciones. Si no aparece, ve al menú (⋮) → "Instalar La Llorería".</>,
      },
      {
        icon: null,
        text: <><strong>Edge</strong>: menú (…) → "Aplicaciones" → "Instalar este sitio como aplicación".</>,
      },
      {
        icon: null,
        text: <>Confirma la instalación. La Llorería se abrirá como ventana propia sin interfaz del navegador.</>,
      },
    ]} />
  );
}

export function PWAInstallGuide({ compact = false }: { compact?: boolean }) {
  const [active, setActive] = useState<Platform>(() => {
    const p = detectPlatform();
    return p === "unknown" ? "ios" : p;
  });

  useEffect(() => {
    const p = detectPlatform();
    setActive(p === "unknown" ? "ios" : p);
  }, []);

  return (
    <div className="space-y-4">
      {!compact && (
        <p className="text-sm text-muted-foreground">
          La Llorería puede instalarse en tu dispositivo como una app — sin pasar por ninguna tienda. Elige tu dispositivo:
        </p>
      )}

      {/* Tab bar */}
      <div className="flex gap-1.5 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActive(t.id as Platform)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
              active === t.id
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground bg-card"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Steps */}
      <div className="rounded-2xl bg-muted/40 border border-border/40 p-4">
        {active === "ios"     && <IOSSteps />}
        {active === "android" && <AndroidSteps />}
        {active === "desktop" && <DesktopSteps />}
      </div>

      <p className="text-xs text-muted-foreground">
        💡 Una vez instalada, se abre directamente sin barra de navegador, con el icono rosa en tu pantalla de inicio.
      </p>
    </div>
  );
}
