import { Link } from "wouter";
import { Show, useClerk } from "@clerk/react";
import { Droplet, Home, Users, BarChart2, PlusCircle, User as UserIcon, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <Show when="signed-in">
        <aside className="w-full md:w-64 border-r md:min-h-[100dvh] p-4 flex flex-col gap-4 bg-card/50">
          <div className="flex items-center gap-2 px-2 pb-4 border-b">
            <Droplet className="w-6 h-6 text-primary" fill="currentColor" />
            <span className="font-serif font-bold text-xl tracking-tight text-primary">LloroLog</span>
          </div>
          <nav className="flex-1 flex flex-col gap-2">
            <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted text-sm font-medium transition-colors">
              <Home className="w-4 h-4" /> Inicio
            </Link>
            <Link href="/add" className="flex items-center gap-3 px-3 py-2 rounded-xl bg-primary text-primary-foreground shadow-sm hover:opacity-90 text-sm font-medium transition-opacity">
              <PlusCircle className="w-4 h-4" /> Nuevo lloro
            </Link>
            <Link href="/stats" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted text-sm font-medium transition-colors">
              <BarChart2 className="w-4 h-4" /> Mis stats
            </Link>
            <Link href="/group" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted text-sm font-medium transition-colors">
              <Users className="w-4 h-4" /> El grupo
            </Link>
            <Link href="/profile" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted text-sm font-medium transition-colors">
              <UserIcon className="w-4 h-4" /> Perfil
            </Link>
          </nav>
          <div className="pt-4 border-t">
            <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground" onClick={() => signOut({ redirectUrl: basePath || "/" })}>
              <LogOut className="w-4 h-4 mr-2" /> Salir
            </Button>
          </div>
        </aside>
      </Show>
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}