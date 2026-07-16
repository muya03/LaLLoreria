import { useState } from "react";
import { useListGroups, useListGroupMembers } from "@workspace/api-client-react";
import { AtSign, Users, X, ChevronRight, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Props {
  value: string | null;
  displayName: string | null;
  onChange: (handle: string | null, name: string | null) => void;
}

function MembersList({ groupId, onSelect }: {
  groupId: number;
  onSelect: (handle: string, name: string) => void;
}) {
  const { data: members, isLoading } = useListGroupMembers(groupId);

  if (isLoading) return <p className="text-xs text-muted-foreground p-3">Cargando miembros…</p>;
  const withHandle = members?.filter(m => m.userHandle) ?? [];
  if (withHandle.length === 0) {
    return <p className="text-xs text-muted-foreground p-3">Ningún miembro de este grupo tiene @handle todavía.</p>;
  }

  return (
    <div className="divide-y divide-border/50">
      {withHandle.map(m => (
        <button key={m.userId} type="button"
          onClick={() => onSelect(m.userHandle!, m.userName)}
          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-primary/5 transition-colors text-left">
          {m.userImageUrl
            ? <img src={m.userImageUrl} alt={m.userName} className="w-8 h-8 rounded-full object-cover shrink-0" />
            : <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                {m.userName[0]?.toUpperCase()}
              </div>}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{m.userName}</p>
            <p className="text-xs text-muted-foreground">@{m.userHandle}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />
        </button>
      ))}
    </div>
  );
}

export function CollaboratorPicker({ value, displayName, onChange }: Props) {
  const [tab, setTab] = useState<"groups" | "handle">("groups");
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [handleInput, setHandleInput] = useState("");

  const { data: groups } = useListGroups();

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5">
        <div>
          <p className="text-xs text-muted-foreground mb-0.5">Colabora en este lloro</p>
          <p className="text-sm font-semibold text-primary">{displayName}</p>
          <p className="text-xs text-muted-foreground">@{value}</p>
        </div>
        <button type="button" onClick={() => { onChange(null, null); setHandleInput(""); }}
          className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/50 overflow-hidden">
      {/* Tab bar */}
      <div className="flex border-b border-border/50">
        <button type="button"
          onClick={() => setTab("groups")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${tab === "groups" ? "bg-primary/5 text-primary border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <Users className="w-3.5 h-3.5" /> Mis grupos
        </button>
        <button type="button"
          onClick={() => setTab("handle")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${tab === "handle" ? "bg-primary/5 text-primary border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <AtSign className="w-3.5 h-3.5" /> Por @handle
        </button>
      </div>

      {tab === "groups" && (
        <div>
          {!selectedGroupId ? (
            <div>
              {!groups?.length
                ? <p className="text-xs text-muted-foreground p-3">No perteneces a ningún grupo todavía.</p>
                : groups.map(g => (
                  <button key={g.id} type="button"
                    onClick={() => setSelectedGroupId(g.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-primary/5 transition-colors text-left border-b border-border/30 last:border-0">
                    {g.imageUrl
                      ? <img src={g.imageUrl} alt={g.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
                      : <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-bold shrink-0">
                          {g.name[0]}
                        </div>}
                    <span className="text-sm font-medium flex-1 truncate">{g.name}</span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                  </button>
                ))
              }
            </div>
          ) : (
            <div>
              <button type="button" onClick={() => setSelectedGroupId(null)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground px-3 py-2 hover:text-foreground transition-colors border-b border-border/30">
                ← Volver a grupos
              </button>
              <MembersList groupId={selectedGroupId}
                onSelect={(handle, name) => { onChange(handle, name); setSelectedGroupId(null); }} />
            </div>
          )}
        </div>
      )}

      {tab === "handle" && (
        <div className="p-3 space-y-2">
          <p className="text-xs text-muted-foreground">Escribe el @handle del colaborador</p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">@</span>
              <Input
                placeholder="sunombre"
                value={handleInput}
                onChange={e => setHandleInput(e.target.value.replace(/^@/, "").toLowerCase().replace(/\s/g, ""))}
                className="pl-7 rounded-xl"
              />
            </div>
            <Button type="button" size="sm" className="rounded-xl shrink-0"
              disabled={!handleInput.trim()}
              onClick={() => { if (handleInput.trim()) { onChange(handleInput.trim(), null); } }}>
              <Check className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
