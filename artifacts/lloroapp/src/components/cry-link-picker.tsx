import { useState } from "react";
import { Link2, X, ChevronDown, ChevronUp } from "lucide-react";
import { useListCries } from "@workspace/api-client-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const EMOJI = (v: number) =>
  v <= 2 ? "🥲" : v <= 4 ? "😢" : v <= 6 ? "😭" : v <= 8 ? "🌧️" : "🌊";

interface Props {
  value: number | null | undefined;
  onChange: (id: number | null) => void;
  userId: number;
  excludeId?: number;
}

export function CryLinkPicker({ value, onChange, userId, excludeId }: Props) {
  const [open, setOpen] = useState(!!value);
  const { data: cries = [] } = useListCries({ userId: String(userId), limit: 100 });
  const available = cries.filter((c) => c.id !== excludeId);
  const selected = available.find((c) => c.id === value);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
      >
        <Link2 className="w-4 h-4" />
        {value
          ? "🔗 Vinculado a otro lloro"
          : "Vincular a otro lloro (opcional)"}
        {open
          ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground ml-1" />
          : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground ml-1" />}
      </button>

      {open && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200 space-y-2">
          {selected && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-primary/5 border border-primary/20 text-sm">
              <span className="text-xl">{EMOJI(selected.intensity)}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">
                  {selected.reason || `Intensidad ${selected.intensity}/10`}
                </div>
                <div className="text-xs text-muted-foreground">
                  {format(new Date(selected.occurredAt), "d MMM yyyy", { locale: es })}
                  {selected.cryType && ` · ${selected.cryType}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="shrink-0 p-1 rounded-full hover:bg-muted transition-colors text-muted-foreground"
                title="Desvincular"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="max-h-52 overflow-y-auto rounded-xl border border-border divide-y divide-border">
            {available.length === 0 && (
              <div className="p-3 text-sm text-muted-foreground text-center">
                No hay lloros previos
              </div>
            )}
            {available.map((cry) => (
              <button
                key={cry.id}
                type="button"
                onClick={() => onChange(cry.id === value ? null : cry.id)}
                className={`w-full flex items-center gap-3 p-3 text-left hover:bg-muted/50 transition-colors ${
                  cry.id === value ? "bg-primary/5" : ""
                }`}
              >
                <span className="text-lg shrink-0">{EMOJI(cry.intensity)}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {cry.reason || `Intensidad ${cry.intensity}/10`}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {format(new Date(cry.occurredAt), "d MMM yyyy · HH:mm", { locale: es })}
                    {cry.cryType && ` · ${cry.cryType}`}
                  </div>
                </div>
                {cry.id === value && (
                  <span className="text-xs text-primary font-medium shrink-0">✓</span>
                )}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Útil cuando este lloro comparte detonante o causa con otro anterior.
          </p>
        </div>
      )}
    </div>
  );
}
