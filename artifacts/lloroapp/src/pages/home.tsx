import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Heart, Shield, Sparkles } from "lucide-react";
import { useGetStatsOverview } from "@workspace/api-client-react";

export function HomePage() {
  const { data: stats } = useGetStatsOverview();

  return (
    <div className="flex flex-col items-center justify-center min-h-[100dvh] text-center px-6 py-10 max-w-lg mx-auto">

      {/* Logo + headline */}
      <div className="mb-8 space-y-5">
        {/* Floating logo orb */}
        <div className="relative mx-auto w-20 h-20 overflow-visible">
          <div className="absolute inset-[-8px] rounded-full bg-primary/15 blur-2xl animate-pulse pointer-events-none" style={{ animationDuration: "4s" }} />
          <div className="relative w-20 h-20 glass rounded-2xl flex items-center justify-center">
            <img src="/logo.png" alt="La Llorería" className="w-12 h-12 object-contain drop-shadow-md" />
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl md:text-5xl font-heading font-black leading-[1.1] tracking-tight">
            <span className="shimmer-text">Un espacio seguro</span>
            <br />
            <span className="text-foreground">para tus lágrimas</span>
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-sm mx-auto">
            La Llorería es un diario íntimo para ti y tus amigos. Registra tus emociones, descubre patrones y encuentra apoyo.
          </p>
        </div>
      </div>

      {/* CTAs */}
      <div className="flex flex-col gap-3 w-full max-w-xs mb-8">
        <Link href="/sign-up" className="w-full">
          <Button
            size="lg"
            className="w-full h-14 text-base rounded-2xl font-bold glow-primary transition-all active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4 mr-2 opacity-80" />
            Crear cuenta
          </Button>
        </Link>
        <Link href="/sign-in" className="w-full">
          <Button
            size="lg"
            variant="outline"
            className="w-full h-14 text-base rounded-2xl font-semibold border-border/60 bg-transparent hover:bg-white/20 hover:border-primary/40"
          >
            Ya tengo cuenta
          </Button>
        </Link>
      </div>

      {/* Feature cards */}
      <div className="flex flex-col gap-3 w-full text-left">
        <div className="glass rounded-3xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="font-bold mb-1">Completamente natural</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">Llorar es sano. Visualiza tus tendencias y entiende qué detona tus emociones.</p>
          </div>
        </div>

        <div className="glass rounded-3xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-accent/40 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-accent-foreground" />
          </div>
          <div>
            <h3 className="font-bold mb-1">Entre amigos</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">Un grupo de confianza donde nadie juzga. Pide ayuda cuando la intensidad es alta.</p>
          </div>
        </div>
      </div>

      {stats && stats.totalCries > 0 && (
        <p className="text-xs text-muted-foreground/60 mt-8">
          Ya hemos compartido <span className="font-semibold text-primary/70">{stats.totalCries}</span> lloros juntos.
        </p>
      )}
    </div>
  );
}
