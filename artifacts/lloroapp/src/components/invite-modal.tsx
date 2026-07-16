import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useInviteToGroup } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus, Mail, AtSign, Loader2 } from "lucide-react";

interface InviteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: number;
  groupName: string;
}

export function InviteModal({ open, onOpenChange, groupId, groupName }: InviteModalProps) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"handle" | "email">("handle");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const invite = useInviteToGroup();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const trimmed = value.trim();
    if (!trimmed) { setError("Introduce un valor."); return; }

    try {
      const payload =
        mode === "handle"
          ? { handle: trimmed.startsWith("@") ? trimmed.slice(1) : trimmed }
          : { email: trimmed };
      await invite.mutateAsync({ id: groupId, data: payload });
      qc.invalidateQueries({ queryKey: [`/api/groups/${groupId}/members`] });
      setSuccess(
        mode === "handle"
          ? `Invitación enviada a @${trimmed.replace("@", "")}.`
          : `Invitación enviada a ${trimmed}.`
      );
      setValue("");
    } catch (err: any) {
      setError(err?.response?.data?.error ?? "No se pudo enviar la invitación.");
    }
  }

  function handleClose() {
    setValue("");
    setError("");
    setSuccess("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <UserPlus className="w-5 h-5" /> Invitar a {groupName}
          </DialogTitle>
          <DialogDescription>
            La persona recibirá una notificación la próxima vez que abra la app.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 p-1 bg-muted rounded-xl">
          <button
            type="button"
            onClick={() => setMode("handle")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${mode === "handle" ? "bg-background shadow-sm text-primary" : "text-muted-foreground"}`}
          >
            <AtSign className="w-4 h-4" /> @usuario
          </button>
          <button
            type="button"
            onClick={() => setMode("email")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${mode === "email" ? "bg-background shadow-sm text-primary" : "text-muted-foreground"}`}
          >
            <Mail className="w-4 h-4" /> Correo
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "handle" ? (
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
              <Input
                value={value}
                onChange={e => setValue(e.target.value.replace(/^@/, "").toLowerCase())}
                placeholder="nombre-de-usuario"
                className="rounded-xl pl-7"
              />
            </div>
          ) : (
            <Input
              type="email"
              value={value}
              onChange={e => setValue(e.target.value)}
              placeholder="amiga@ejemplo.com"
              className="rounded-xl"
            />
          )}

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-xl">{error}</p>}
          {success && <p className="text-sm text-green-700 bg-green-50 px-3 py-2 rounded-xl">{success}</p>}

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={handleClose} className="flex-1 rounded-xl">
              Cerrar
            </Button>
            <Button type="submit" className="flex-1 rounded-xl" disabled={invite.isPending}>
              {invite.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Invitar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
