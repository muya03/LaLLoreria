import { Link, useLocation } from "wouter";
import { Show, useClerk } from "@clerk/react";
import {
  Droplet,
  Home,
  Users,
  BarChart2,
  Plus,
  User as UserIcon,
  LogOut,
  Leaf,
  Map,
  ChevronLeft,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationsBell } from "@/components/notifications-bell";

const NAV_ITEMS = [
  { href: "/dashboard", icon: Home,     label: "Inicio"  },
  { href: "/feed",      icon: Waves,    label: "Charco"  },
  { href: "/add",       icon: Plus,     label: "Añadir", primary: true },
  { href: "/group",     icon: Users,    label: "Grupo"   },
  { href: "/profile",   icon: UserIcon, label: "Perfil"  },
];

/* ─── Floating glass orbs behind every page ─── */
function GlassBackground() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden>
      <div
        className="absolute rounded-full blur-[100px] opacity-60"
        style={{
          width: "70vw", height: "70vw",
          top: "-20%", left: "-15%",
          background: "hsl(var(--primary) / 0.18)",
          animation: "orb-drift-a 20s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full blur-[80px] opacity-50"
        style={{
          width: "60vw", height: "60vw",
          bottom: "-20%", right: "-12%",
          background: "hsl(var(--accent) / 0.16)",
          animation: "orb-drift-b 26s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full blur-[70px] opacity-35"
        style={{
          width: "40vw", height: "40vw",
          top: "45%", right: "20%",
          background: "hsl(var(--secondary) / 0.14)",
          animation: "orb-drift-c 18s ease-in-out infinite",
        }}
      />
    </div>
  );
}

/* ─── Route metadata for the mobile header ─── */
type RouteMeta = { title: string; hasBack: boolean };

function getRouteMeta(location: string): RouteMeta {
  if (/^\/cry\/\d+/.test(location)) return { title: "Detalle del lloro", hasBack: true };
  if (/^\/group\/\d+/.test(location))  return { title: "El grupo", hasBack: true };
  if (/^\/user\/.+/.test(location))    return { title: "Perfil", hasBack: true };
  if (location === "/wrapped")         return { title: "Tu Wrapped", hasBack: true };
  if (location === "/stats")           return { title: "Estadísticas", hasBack: false };
  if (location === "/feed")            return { title: "El Rincón del Charco", hasBack: false };
  if (location === "/add")             return { title: "Nuevo lloro", hasBack: false };
  if (location === "/group")           return { title: "Grupos", hasBack: false };
  if (location === "/profile")         return { title: "Perfil", hasBack: false };
  if (location === "/map")             return { title: "Mapa", hasBack: false };
  if (location === "/calm")            return { title: "Calm Corner", hasBack: false };
  // /dashboard and root → show brand
  return { title: "", hasBack: false };
}

/* ─── Mobile contextual top bar ─── */
function MobileHeader() {
  const [location] = useLocation();
  const { title, hasBack } = getRouteMeta(location);
  const showBrand = !title;

  return (
    <header className="md:hidden sticky top-0 z-40">
      <div className="glass-strong h-14 flex items-center gap-3 px-4">
        {hasBack ? (
          <button
            onClick={() => history.back()}
            className="w-9 h-9 -ml-1.5 rounded-xl flex items-center justify-center active:bg-white/20 transition-colors"
            aria-label="Volver"
          >
            <ChevronLeft className="w-5 h-5 text-foreground/70" />
          </button>
        ) : (
          <div className="w-7 h-7 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
            <Droplet className="w-4 h-4 text-primary" fill="currentColor" />
          </div>
        )}

        <span className="flex-1 font-heading font-bold text-base tracking-tight truncate">
          {showBrand
            ? <span className="text-primary">La Llorería</span>
            : title
          }
        </span>

        <NotificationsBell />
      </div>
    </header>
  );
}

/* ─── Mobile pill dock ─── */
function BottomNav() {
  const [location] = useLocation();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 12px)" }}
    >
      <div className="flex justify-center px-4 pt-2 pb-2">
        <div className="glass-strong rounded-[2rem] w-full max-w-sm px-2 py-2 flex items-center">
          {NAV_ITEMS.map(({ href, icon: Icon, label, primary }) => {
            const isActive = location === href || location.startsWith(href + "/");

            if (primary) {
              return (
                <Link key={href} href={href} className="flex-1 flex justify-center">
                  <div className="flex flex-col items-center gap-1 py-0.5">
                    <span className="w-12 h-12 rounded-2xl bg-primary glow-primary flex items-center justify-center shadow-lg transition-transform active:scale-90">
                      <Icon className="w-6 h-6 text-white" strokeWidth={2.5} />
                    </span>
                    <span className="text-[9px] font-bold text-primary leading-none">{label}</span>
                  </div>
                </Link>
              );
            }

            return (
              <Link key={href} href={href} className="flex-1 flex justify-center">
                <div className="flex flex-col items-center gap-1 py-0.5 px-1 min-w-[44px] active:scale-95 transition-transform">
                  <span className={`w-11 h-10 rounded-xl flex items-center justify-center transition-colors ${
                    isActive ? "bg-primary/15" : ""
                  }`}>
                    <Icon
                      className={`w-[22px] h-[22px] transition-colors ${isActive ? "text-primary" : "text-foreground/45"}`}
                      strokeWidth={isActive ? 2.5 : 1.8}
                    />
                  </span>
                  <span className={`text-[9px] font-semibold leading-none transition-colors ${
                    isActive ? "text-primary" : "text-foreground/35"
                  }`}>
                    {label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

/* ─── Desktop glass sidebar ─── */
function Sidebar() {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const sideItems = [
    { href: "/dashboard", icon: Home,     label: "Inicio"       },
    { href: "/add",       icon: Plus,     label: "Nuevo lloro", primary: true },
    { href: "/feed",      icon: Waves,    label: "El Charco"    },
    { href: "/stats",     icon: BarChart2, label: "Mis stats"   },
    { href: "/map",       icon: Map,      label: "Mapa"         },
    { href: "/group",     icon: Users,    label: "El grupo"     },
    { href: "/calm",      icon: Leaf,     label: "Calm Corner"  },
    { href: "/profile",   icon: UserIcon, label: "Perfil"       },
  ];

  return (
    <aside className="hidden md:flex w-64 shrink-0 min-h-[100dvh] p-3 flex-col gap-2 relative z-10">
      <div className="glass-strong rounded-3xl flex-1 flex flex-col gap-2 p-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2 pb-4 border-b border-white/20">
          <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center">
            <Droplet className="w-5 h-5 text-primary" fill="currentColor" />
          </div>
          <span className="font-heading font-bold text-xl tracking-tight text-primary flex-1">La Llorería</span>
          <NotificationsBell />
        </div>

        {/* Nav links */}
        <nav className="flex-1 flex flex-col gap-0.5 mt-1">
          {sideItems.map(({ href, icon: Icon, label, primary }) => {
            const isActive = location === href || location.startsWith(href + "/");
            return (
              <Link key={href} href={href}>
                <span className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-all cursor-pointer ${
                  primary
                    ? "bg-primary text-primary-foreground glow-primary shadow-sm hover:opacity-90"
                    : isActive
                    ? "bg-primary/12 text-primary"
                    : "hover:bg-white/15 text-foreground/70 hover:text-foreground"
                }`}>
                  <Icon className="w-4 h-4 shrink-0" /> {label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Sign out */}
        <div className="pt-2 border-t border-white/20">
          <Button
            variant="ghost"
            className="w-full justify-start text-foreground/50 hover:text-foreground hover:bg-white/10"
            onClick={() => signOut({ redirectUrl: basePath || "/" })}
          >
            <LogOut className="w-4 h-4 mr-2" /> Salir
          </Button>
        </div>
      </div>
    </aside>
  );
}

/* ─── Root layout ─── */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background relative">
      <GlassBackground />

      <Show when="signed-in">
        <MobileHeader />
        <Sidebar />
        <BottomNav />
      </Show>

      <main className="relative z-10 flex-1 px-4 pt-4 pb-24 md:pb-8 md:px-8 md:pt-8 max-w-4xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
