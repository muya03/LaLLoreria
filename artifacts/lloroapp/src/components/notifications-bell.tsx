import { useState } from "react";
import { useLocation } from "wouter";
import { Bell, Camera } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListNotifications,
  useMarkNotificationsRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const MESSAGES: Record<string, (actor: string) => string> = {
  cry_photo_added: (actor) => `${actor} ha añadido una foto a vuestro lloro compartido`,
  collaborator_photo_added: (actor) => `${actor} ha añadido su foto a vuestro lloro compartido`,
};

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: notifications } = useListNotifications({
    query: { queryKey: getListNotificationsQueryKey(), refetchInterval: 30_000 },
  });
  const markRead = useMarkNotificationsRead();

  const unreadCount = notifications?.filter(n => n.readAt == null).length ?? 0;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && unreadCount > 0) {
      markRead.mutate(undefined, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
      });
    }
  };

  const handleClickNotification = (cryId: number | null | undefined) => {
    setOpen(false);
    if (cryId != null) setLocation(`/cry/${cryId}`);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative w-9 h-9 rounded-xl flex items-center justify-center active:bg-white/20 hover:bg-white/15 transition-colors"
          aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} sin leer` : "Notificaciones"}
        >
          <Bell className="w-5 h-5 text-foreground/70" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center leading-none">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-80 p-0 rounded-2xl glass-strong border-border/40 overflow-hidden">
        <div className="px-4 py-3 border-b border-border/30">
          <p className="text-sm font-heading font-bold">Notificaciones</p>
        </div>
        {!notifications || notifications.length === 0 ? (
          <div className="py-10 flex flex-col items-center gap-2 text-center px-4">
            <Bell className="w-6 h-6 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Nada por aquí todavía.</p>
            <p className="text-xs text-muted-foreground/60">Te avisaremos cuando alguien comparta una foto contigo.</p>
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-border/20">
            {notifications.map(n => {
              const message = MESSAGES[n.type]?.(n.actorName ?? "Alguien")
                ?? `${n.actorName ?? "Alguien"} tiene novedades en un lloro compartido`;
              const isUnread = n.readAt == null;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClickNotification(n.cryId)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-white/15 transition-colors ${isUnread ? "bg-primary/5" : ""}`}
                >
                  {n.actorImageUrl ? (
                    <img src={n.actorImageUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                      <Camera className="w-4 h-4 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-snug ${isUnread ? "font-semibold" : "text-muted-foreground"}`}>
                      📷 {message}
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: es })}
                    </p>
                  </div>
                  {isUnread && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                </button>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
