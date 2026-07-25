import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetGroup,
  useListGroupMembers,
  useListGroupMessages,
  getListGroupMessagesQueryKey,
  useSendGroupMessage,
  useRemoveGroupMember,
  useUpdateGroupMemberRole,
  useGetMe,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InviteModal } from "@/components/invite-modal";
import { FeaturedBadgeChips, useFeaturedBadgesMap } from "@/components/gamification";
import { ArrowLeft, Users, MessageCircle, Crown, UserMinus, Send, Settings, UserPlus } from "lucide-react";

type Tab = "chat" | "miembros";

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoy";
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString("es", { day: "numeric", month: "long" });
}

function GroupChat({
  groupId,
  myUserId,
}: {
  groupId: number;
  myUserId: number | null;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const sendMsg = useSendGroupMessage();

  const { data: messages = [] } = useListGroupMessages(groupId, {
    query: {
      queryKey: getListGroupMessagesQueryKey(groupId),
      refetchInterval: 3000,
      refetchIntervalInBackground: false,
    },
  });

  const msgs = messages as any[];
  const badgesByUser = useFeaturedBadgesMap(msgs.map(m => m.userId as number));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    await sendMsg.mutateAsync({ id: groupId, data: { content: trimmed } });
    qc.invalidateQueries({ queryKey: [`/api/groups/${groupId}/messages`] });
  }

  let lastDate = "";
  const grouped: { dateSep?: string; msg: (typeof msgs)[0] }[] = [];
  for (const msg of msgs) {
    const d = formatDate(msg.createdAt);
    if (d !== lastDate) { grouped.push({ dateSep: d, msg }); lastDate = d; }
    else grouped.push({ msg });
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-1 px-1 py-2">
        {msgs.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 gap-2 text-muted-foreground">
            <MessageCircle className="w-8 h-8 opacity-30" />
            <p className="text-sm">Sin mensajes aún. ¡Empieza la conversación!</p>
          </div>
        )}
        {grouped.map((item, i) => {
          const isMe = myUserId !== null && item.msg.userId === myUserId;
          const initials = (item.msg.userName ?? "?").substring(0, 2).toUpperCase();
          return (
            <div key={i}>
              {item.dateSep && (
                <div className="flex items-center gap-3 my-3">
                  <div className="flex-1 border-t border-border/40" />
                  <span className="text-xs text-muted-foreground">{item.dateSep}</span>
                  <div className="flex-1 border-t border-border/40" />
                </div>
              )}
              <div className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
                {!isMe && (
                  <Avatar className="w-7 h-7 flex-shrink-0">
                    <AvatarImage src={item.msg.userImageUrl ?? undefined} className="object-cover" />
                    <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{initials}</AvatarFallback>
                  </Avatar>
                )}
                <div className={`max-w-[72%] ${isMe ? "items-end" : "items-start"} flex flex-col`}>
                  {!isMe && (
                    <span className="text-[10px] text-muted-foreground mb-0.5 ml-1 flex items-center gap-1">
                      {item.msg.userHandle ? `@${item.msg.userHandle}` : item.msg.userName}
                      <FeaturedBadgeChips badges={badgesByUser.get(item.msg.userId) ?? []} />
                    </span>
                  )}
                  <div
                    className={`px-3 py-2 rounded-2xl text-sm break-words ${
                      isMe
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-muted rounded-bl-sm"
                    }`}
                  >
                    {item.msg.content}
                  </div>
                  <span className="text-[10px] text-muted-foreground mt-0.5 mx-1">
                    {formatTime(item.msg.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="border-t border-border/40 pt-3 flex gap-2">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Escribe un mensaje…"
          className="flex-1 bg-muted rounded-2xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          maxLength={1000}
        />
        <Button
          type="submit"
          size="icon"
          className="rounded-xl flex-shrink-0"
          disabled={!text.trim() || sendMsg.isPending}
        >
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}

function MembersTab({
  groupId,
  myUserId,
  myRole,
}: {
  groupId: number;
  myUserId: number | null;
  myRole: string;
}) {
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const [inviteOpen, setInviteOpen] = useState(false);
  const removeMemb = useRemoveGroupMember();
  const updateRole = useUpdateGroupMemberRole();

  const { data: members = [], refetch } = useListGroupMembers(groupId);
  const mems = members as any[];
  const badgesByUser = useFeaturedBadgesMap(mems.map(m => m.userId as number));

  async function handleRemove(userId: number) {
    if (!window.confirm("¿Seguro que quieres eliminar este miembro?")) return;
    await removeMemb.mutateAsync({ id: groupId, userId });
    refetch();
    qc.invalidateQueries({ queryKey: [`/api/groups/${groupId}`] });
  }

  async function handleLeave() {
    if (!myUserId) return;
    if (!window.confirm("¿Seguro que quieres salir del grupo?")) return;
    await removeMemb.mutateAsync({ id: groupId, userId: myUserId });
    qc.invalidateQueries({ queryKey: ["/api/groups"] });
    setLocation("/group");
  }

  async function handlePromote(userId: number, currentRole: string) {
    const newRole = currentRole === "admin" ? "member" : "admin";
    await updateRole.mutateAsync({ id: groupId, userId, data: { role: newRole as "admin" | "member" } });
    refetch();
  }

  const { data: group } = useGetGroup(groupId);
  const groupData = group as any;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{mems.length} miembro{mems.length !== 1 ? "s" : ""}</span>
        {myRole === "admin" && (
          <Button size="sm" variant="outline" className="rounded-xl gap-2 h-8 text-xs" onClick={() => setInviteOpen(true)}>
            <UserPlus className="w-3 h-3" /> Invitar
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {mems.map((m) => {
          const isMe = m.userId === myUserId;
          const memberInitials = (m.userName ?? "?").substring(0, 2).toUpperCase();
          return (
            <div key={m.id} className="bg-card border border-border/40 rounded-2xl p-3 flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarImage src={m.userImageUrl ?? undefined} className="object-cover" />
                <AvatarFallback className="bg-primary/10 text-primary text-sm">{memberInitials}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm truncate">{m.userName}</span>
                  <FeaturedBadgeChips badges={badgesByUser.get(m.userId) ?? []} />
                  {m.role === "admin" && (
                    <span className="flex items-center gap-1 bg-amber-100 text-amber-700 text-[10px] rounded-full px-2 py-0.5">
                      <Crown className="w-2.5 h-2.5" /> Admin
                    </span>
                  )}
                  {isMe && (
                    <span className="bg-primary/10 text-primary text-[10px] rounded-full px-2 py-0.5">Tú</span>
                  )}
                </div>
                {m.userHandle && (
                  <span className="text-xs text-muted-foreground">@{m.userHandle}</span>
                )}
              </div>

              {myRole === "admin" && !isMe && (
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="w-8 h-8 rounded-xl text-muted-foreground hover:text-amber-600"
                    title={m.role === "admin" ? "Quitar admin" : "Hacer admin"}
                    onClick={() => handlePromote(m.userId, m.role)}
                  >
                    <Crown className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="w-8 h-8 rounded-xl text-muted-foreground hover:text-red-500"
                    title="Eliminar miembro"
                    onClick={() => handleRemove(m.userId)}
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2 border-t border-border/40">
        <Button
          variant="ghost"
          size="sm"
          className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl"
          onClick={handleLeave}
        >
          Salir del grupo
        </Button>
      </div>

      {inviteOpen && groupData && (
        <InviteModal
          open={inviteOpen}
          onOpenChange={setInviteOpen}
          groupId={groupId}
          groupName={groupData.name}
        />
      )}
    </div>
  );
}

export function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const groupId = parseInt(params.id ?? "0");
  const [tab, setTab] = useState<Tab>("chat");

  const { data: me } = useGetMe();
  const { data: group, isLoading, error } = useGetGroup(groupId);
  const groupData = group as any;
  const meData = me as any;

  if (isLoading) {
    return (
      <div className="space-y-4 animate-in fade-in duration-300">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !groupData) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-muted-foreground">No tienes acceso a este grupo o no existe.</p>
        <Button variant="outline" className="rounded-xl" onClick={() => setLocation("/group")}>
          Volver a mis grupos
        </Button>
      </div>
    );
  }

  const myUserId: number | null = meData?.id ?? null;
  const myRole: string = groupData.myRole ?? "member";
  const initials = groupData.name.substring(0, 2).toUpperCase();

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "chat", label: "Chat", icon: <MessageCircle className="w-3.5 h-3.5" /> },
    { key: "miembros", label: "Miembros", icon: <Users className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300 -mx-4 -mt-4 md:-mx-6 md:-mt-6">
      <div className="bg-gradient-to-b from-primary/10 to-transparent px-4 pt-4 pb-3 md:px-6 md:pt-6">
        <button
          onClick={() => setLocation("/group")}
          className="flex items-center gap-2 text-sm text-muted-foreground mb-3 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Mis grupos
        </button>

        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0 bg-primary/20 flex items-center justify-center shadow-sm">
            {groupData.imageUrl
              ? <img src={groupData.imageUrl} alt={groupData.name} className="w-full h-full object-cover" />
              : <span className="text-xl font-bold text-primary">{initials}</span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-heading font-bold text-xl truncate">{groupData.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-sm text-muted-foreground">@{groupData.slug}</span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="w-3 h-3" /> {groupData.memberCount}
              </span>
              {myRole === "admin" && (
                <span className="flex items-center gap-1 text-[10px] bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">
                  <Crown className="w-2.5 h-2.5" /> Admin
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-1 mt-4 bg-background/60 rounded-xl p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === t.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`flex-1 px-4 pb-4 md:px-6 md:pb-6 overflow-hidden ${tab === "chat" ? "flex flex-col" : ""}`}>
        {tab === "chat" && (
          <GroupChat groupId={groupId} myUserId={myUserId} />
        )}
        {tab === "miembros" && (
          <div className="mt-4 overflow-y-auto">
            <MembersTab groupId={groupId} myUserId={myUserId} myRole={myRole} />
          </div>
        )}
      </div>
    </div>
  );
}
