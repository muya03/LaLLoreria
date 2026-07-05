import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Droplet, Heart, Shield } from "lucide-react";
import { useGetStatsOverview } from "@workspace/api-client-react";

export function HomePage() {
  const { data: stats } = useGetStatsOverview();

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] text-center max-w-2xl mx-auto space-y-12">
      <div className="space-y-6">
        <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 text-primary shadow-sm">
          <Droplet className="w-12 h-12" fill="currentColor" />
        </div>
        <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary tracking-tight">
          Un espacio seguro para tus lágrimas
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
          LloroLog es un diario íntimo para ti y tus amigos. Registra tus emociones, descubre patrones y encuentra apoyo cuando lo necesitas.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
        <Link href="/sign-up" className="w-full">
          <Button size="lg" className="w-full text-lg rounded-xl h-14 shadow-md bg-primary hover:bg-primary/90 text-primary-foreground">
            Crear cuenta
          </Button>
        </Link>
        <Link href="/sign-in" className="w-full">
          <Button size="lg" variant="outline" className="w-full text-lg rounded-xl h-14 bg-background">
            Ya tengo cuenta
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left mt-12 w-full">
        <div className="bg-card p-6 rounded-3xl shadow-sm border border-border/50">
          <div className="w-12 h-12 bg-secondary rounded-2xl flex items-center justify-center mb-4 text-secondary-foreground">
            <Heart className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold mb-2">Completamente natural</h3>
          <p className="text-muted-foreground">Llorar es sano. Visualiza tus tendencias y entiende qué detona tus emociones con gráficas amables.</p>
        </div>
        <div className="bg-card p-6 rounded-3xl shadow-sm border border-border/50">
          <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center mb-4 text-accent-foreground">
            <Shield className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold mb-2">Entre amigos</h3>
          <p className="text-muted-foreground">Un grupo de confianza donde nadie juzga. Pide ayuda cuando la intensidad es alta.</p>
        </div>
      </div>

      {stats && stats.totalCries > 0 && (
        <p className="text-sm text-muted-foreground pt-8">
          Ya hemos compartido {stats.totalCries} lloros juntos. Únete a nosotros.
        </p>
      )}
    </div>
  );
}