import { useState } from "react";
import { useLocation } from "wouter";
import { Bell } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListNotifications,
  useMarkNotificationsRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const REACTION_LABELS: Record<string, string> = {
  panuelo: "te ha mandado un pañuelo 🤧",
  abrazo: "te ha mandado un abrazo 🫂",
  yotambien: "ha dicho «yo también» a tu lloro 💧 (+5 ml)",
  panuelo_seda: "te ha enviado un pañuelo de seda 🎀",
  panuelo_oro: "te ha enviado un pañuelo de oro 👑",
};

function parseMeta(meta: string | null | undefined): Record<string, unknown> {
  if (!meta) return {};
  try { return JSON.parse(meta) as Record<string, unknown>; } catch { return {}; }
}

function notificationText(type: string, actor: string, meta: Record<string, unknown>): { icon: string; text: string } {
  switch (type) {
    case "cry_photo_added":
      return { icon: "📷", text: `${actor} ha añadido una foto a vuestro lloro compartido` };
    case "collaborator_photo_added":
      return { icon: "📷", text: `${actor} ha añadido su foto a vuestro lloro compartido` };
    case "collab_invited":
      return { icon: "👥", text: `${actor} te ha invitado a un lloro colaborativo${meta.hasPhoto ? " (con foto)" : ""} — añade tu perspectiva` };
    case "collab_responded":
      return { icon: "💜", text: `${actor} ha respondido a tu lloro compartido${meta.hasPhoto ? " y ha añadido su foto" : ""}` };
    case "group_invite":
      return { icon: "💌", text: `${actor} te ha invitado al grupo «${String(meta.groupName ?? "un grupo")}»` };
    case "badge_unlocked":
      return {
        icon: String(meta.badgeEmoji ?? "🏅"),
        text: `Has desbloqueado la insignia «${String(meta.badgeName ?? "nueva insignia")}»`,
      };
    case "reaction_received":
      return { icon: "💞", text: `${actor} ${REACTION_LABELS[String(meta.kind)] ?? "ha reaccionado a tu publicación"}` };
    case "mystery_guessed":
      return {
        icon: "🕵️",
        text: meta.correct
          ? `${actor} ha resuelto tu misterio… ¡acertó el motivo!`
          : `${actor} lo intentó en tu misterio y falló`,
      };
    default:
      return { icon: "🔔", text: `${actor} tiene novedades para ti` };
  }
}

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

  const handleClickNotification = (n: { type: string; cryId?: number | null }) => {
    setOpen(false);
    if (n.type === "group_invite") { setLocation("/group"); return; }
    if (n.cryId != null) setLocation(`/cry/${n.cryId}`);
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
      <PopoverContent align="end" sideOffset={8} className="w-[min(20rem,calc(100vw-1.5rem))] p-0 rounded-2xl glass-strong border-border/40 overflow-hidden">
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
              const meta = parseMeta((n as any).meta);
              const { icon, text } = notificationText(n.type, n.actorName ?? "Alguien", meta);
              const isUnread = n.readAt == null;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClickNotification(n)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-white/15 transition-colors ${isUnread ? "bg-primary/5" : ""}`}
                >
                  {n.actorImageUrl ? (
                    <img src={n.actorImageUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0 mt-0.5 text-base">
                      {icon}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-snug ${isUnread ? "font-semibold" : "text-muted-foreground"}`}>
                      {icon} {text}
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
