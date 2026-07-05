import { useUser, useClerk } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut } from "lucide-react";

export function ProfilePage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();

  if (!isLoaded) return <div>Cargando perfil...</div>;

  return (
    <div className="space-y-8 max-w-2xl mx-auto animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary">Tu Perfil</h1>
        <p className="text-muted-foreground">Ajustes y cuenta.</p>
      </div>

      <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
        <CardContent className="p-8">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Avatar className="h-24 w-24 border-4 border-primary/20 shadow-md">
              <AvatarImage src={user?.imageUrl} />
              <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                {user?.firstName?.substring(0, 2).toUpperCase() || "ME"}
              </AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left space-y-1">
              <h2 className="text-2xl font-bold">{user?.fullName}</h2>
              <p className="text-muted-foreground">{user?.primaryEmailAddress?.emailAddress}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden border-danger/20">
        <CardHeader>
          <CardTitle className="text-danger">Ajustes de cuenta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Para gestionar la privacidad, cambio de contraseña u otros detalles, por favor contacta al administrador del grupo (es una app pequeña, ya sabes cómo funciona).
          </p>
          <Button variant="outline" className="w-full text-danger border-danger/30 hover:bg-danger/10" onClick={() => signOut()}>
            <LogOut className="w-4 h-4 mr-2" /> Cerrar sesión
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}