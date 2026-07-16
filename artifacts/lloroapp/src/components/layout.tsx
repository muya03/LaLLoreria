import { Link, useLocation } from "wouter";
import { Show, useClerk } from "@clerk/react";
import {
  Droplet,
  Home,
  Users,
  BarChart2,
  PlusCircle,
  User as UserIcon,
  LogOut,
  Leaf,
  Map,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", icon: Home,       label: "Inicio"  },
  { href: "/stats",     icon: BarChart2,  label: "Stats"   },
  { href: "/add",       icon: PlusCircle, label: "Añadir", primary: true },
  { href: "/group",     icon: Users,      label: "Grupo"   },
  { href: "/profile",   icon: UserIcon,   label: "Perfil"  },
];

/* ─── Floating glass orbs behind every page ─── */
function GlassBackground() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden>
      <div
        className="absolute rounded-full blur-[100px] opacity-60"
        style={{
          width: "65vw", height: "65vw",
          top: "-25%", left: "-15%",
          background: "hsl(var(--primary) / 0.16)",
          animation: "orb-drift-a 20s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full blur-[80px] opacity-50"
        style={{
          width: "55vw", height: "55vw",
          bottom: "-20%", right: "-12%",
          background: "hsl(var(--accent) / 0.14)",
          animation: "orb-drift-b 26s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full blur-[70px] opacity-40"
        style={{
          width: "35vw", height: "35vw",
          top: "42%", right: "25%",
          background: "hsl(var(--secondary) / 0.12)",
          animation: "orb-drift-c 18s ease-in-out infinite",
        }}
      />
    </div>
  );
}

/* ─── Mobile pill dock ─── */
function BottomNav() {
  const [location] = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden flex justify-center pb-[env(safe-area-inset-bottom,16px)] px-4 pt-3">
      <div className="glass-strong rounded-[2rem] px-2 py-2 flex items-end gap-1 w-full max-w-sm">
        {NAV_ITEMS.map(({ href, icon: Icon, label, primary }) => {
          const isActive = location === href || location.startsWith(href + "/");

          if (primary) {
            return (
              <Link key={href} href={href} className="flex-1 flex justify-center">
                <button className="flex flex-col items-center gap-0.5 -mt-6 px-2">
                  <span className="w-14 h-14 rounded-2xl bg-primary glow-primary flex items-center justify-center shadow-lg transition-transform active:scale-95">
                    <Icon className="w-6 h-6 text-primary-foreground" strokeWidth={2.5} />
                  </span>
                  <span className="text-[10px] font-semibold text-primary mt-1">{label}</span>
                </button>
              </Link>
            );
          }

          return (
            <Link key={href} href={href} className="flex-1 flex justify-center">
              <button className="flex flex-col items-center gap-1 px-2 py-1 min-w-[44px] relative">
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  isActive ? "bg-primary/15" : "hover:bg-white/20"
                }`}>
                  <Icon
                    className={`w-5 h-5 transition-colors ${isActive ? "text-primary" : "text-foreground/50"}`}
                    strokeWidth={isActive ? 2.5 : 1.8}
                  />
                </span>
                <span className={`text-[9px] font-semibold transition-colors ${
                  isActive ? "text-primary" : "text-foreground/40"
                }`}>
                  {label}
                </span>
                {isActive && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                )}
              </button>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ─── Mobile top bar ─── */
function MobileHeader() {
  return (
    <header className="md:hidden sticky top-0 z-40">
      <div className="glass-strong border-b-0 px-5 h-14 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-xl bg-primary/15 flex items-center justify-center">
          <Droplet className="w-4 h-4 text-primary" fill="currentColor" />
        </div>
        <span className="font-heading font-bold text-lg tracking-tight text-primary">La Llorería</span>
      </div>
    </header>
  );
}

/* ─── Desktop glass sidebar ─── */
function Sidebar() {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const sideItems = [
    { href: "/dashboard", icon: Home,       label: "Inicio"        },
    { href: "/add",       icon: PlusCircle, label: "Nuevo lloro",  primary: true },
    { href: "/stats",     icon: BarChart2,  label: "Mis stats"     },
    { href: "/map",       icon: Map,        label: "Mapa"          },
    { href: "/group",     icon: Users,      label: "El grupo"      },
    { href: "/calm",      icon: Leaf,       label: "Calm Corner"   },
    { href: "/profile",   icon: UserIcon,   label: "Perfil"        },
  ];

  return (
    <aside className="hidden md:flex w-64 shrink-0 min-h-[100dvh] p-3 flex-col gap-2 relative z-10">
      <div className="glass-strong rounded-3xl flex-1 flex flex-col gap-2 p-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2 pb-4 border-b border-white/20">
          <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center">
            <Droplet className="w-5 h-5 text-primary" fill="currentColor" />
          </div>
          <span className="font-heading font-bold text-xl tracking-tight text-primary">La Llorería</span>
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

      <main className="relative z-10 flex-1 px-4 pt-4 pb-32 md:pb-8 md:px-8 md:pt-8 max-w-4xl mx-auto w-full min-h-[100dvh]">
        {children}
      </main>
    </div>
  );
}
