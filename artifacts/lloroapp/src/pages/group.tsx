import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useListGroups,
  useListInvitations,
  useAcceptInvitation,
  useDeclineInvitation,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateGroupModal } from "@/components/create-group-modal";
import { Plus, Users, MessageCircle, Bell } from "lucide-react";

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  return `hace ${Math.floor(h / 24)}d`;
}

function GroupCard({ group }: { group: any }) {
  const initials = group.name.substring(0, 2).toUpperCase();
  return (
    <Link href={`/group/${group.id}`}>
      <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm hover:border-primary/50 hover:shadow-md transition-all cursor-pointer group">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-primary/10 flex items-center justify-center">
            {group.imageUrl
              ? <img src={group.imageUrl} alt={group.name} className="w-full h-full object-cover" />
              : <span className="text-sm font-bold text-primary">{initials}</span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold group-hover:text-primary transition-colors truncate">{group.name}</h3>
              {group.lastMessageAt && (
                <span className="text-xs text-muted-foreground flex-shrink-0">{timeAgo(group.lastMessageAt)}</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mb-1">@{group.slug}</p>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="w-3 h-3" /> {group.memberCount}
              </span>
              {group.lastMessage && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <MessageCircle className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">{group.lastMessage}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

function InvitationCard({ invite, onAction }: { invite: any; onAction: () => void }) {
  const qc = useQueryClient();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();

  async function handleAccept() {
    await accept.mutateAsync({ token: invite.token });
    qc.invalidateQueries({ queryKey: ["/api/groups"] });
    qc.invalidateQueries({ queryKey: ["/api/invitations"] });
    onAction();
  }

  async function handleDecline() {
    await decline.mutateAsync({ token: invite.token });
    qc.invalidateQueries({ queryKey: ["/api/invitations"] });
    onAction();
  }

  const inviterDisplay = invite.invitedByHandle ? `@${invite.invitedByHandle}` : invite.invitedByName;

  return (
    <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-primary/10 flex items-center justify-center">
        {invite.groupImageUrl
          ? <img src={invite.groupImageUrl} alt={invite.groupName} className="w-full h-full object-cover" />
          : <span className="text-sm font-bold text-primary">{invite.groupName.substring(0, 2).toUpperCase()}</span>
        }
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate">{invite.groupName}</p>
        <p className="text-xs text-muted-foreground">{inviterDisplay} te invita</p>
      </div>
      <div className="flex gap-2 flex-shrink-0">
        <Button
          size="sm" variant="outline" className="rounded-xl text-xs h-8"
          onClick={handleDecline} disabled={decline.isPending || accept.isPending}
        >No</Button>
        <Button
          size="sm" className="rounded-xl text-xs h-8"
          onClick={handleAccept} disabled={accept.isPending || decline.isPending}
        >Entrar</Button>
      </div>
    </div>
  );
}

export function GroupPage() {
  const [, setLocation] = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const { data: groups, isLoading: loadingGroups } = useListGroups();
  const { data: invitations, isLoading: loadingInvites, refetch: refetchInvites } = useListInvitations();
  const pendingInvites = (invitations ?? []) as any[];

  function handleCreated(groupId: number) {
    setLocation(`/group/${groupId}`);
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-bold text-primary">Mis grupos</h1>
          <p className="text-muted-foreground text-sm">Solo tus grupos. Invisibles para el resto.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} size="sm" className="rounded-xl gap-2">
          <Plus className="w-4 h-4" /> Crear
        </Button>
      </div>

      {!loadingInvites && pendingInvites.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <h2 className="font-heading font-semibold text-sm">Invitaciones pendientes</h2>
            <span className="bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">{pendingInvites.length}</span>
          </div>
          {pendingInvites.map((inv) => (
            <InvitationCard key={inv.id} invite={inv} onAction={() => refetchInvites()} />
          ))}
        </div>
      )}

      {loadingGroups ? (
        <div className="grid grid-cols-1 gap-3">
          {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : groups && groups.length > 0 ? (
        <div className="grid grid-cols-1 gap-3">
          {(groups as any[]).map((g) => <GroupCard key={g.id} group={g} />)}
        </div>
      ) : (
        <Card className="rounded-3xl border-dashed border-2 border-border/60">
          <CardContent className="py-12 flex flex-col items-center gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="w-8 h-8 text-primary/60" />
            </div>
            <div>
              <p className="font-heading font-bold text-lg">Aún no tienes grupos</p>
              <p className="text-muted-foreground text-sm mt-1">
                Crea uno e invita a tus amigos para compartir lloros.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)} className="rounded-xl gap-2">
              <Plus className="w-4 h-4" /> Crear mi primer grupo
            </Button>
          </CardContent>
        </Card>
      )}

      <CreateGroupModal open={createOpen} onOpenChange={setCreateOpen} onCreated={handleCreated} />
    </div>
  );
}
