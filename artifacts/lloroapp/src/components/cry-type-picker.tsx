import { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import {
  useListCryTypes,
  useCreateCryType,
  useDeleteCryType,
  getListCryTypesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const BUILTIN_TYPES = [
  "Tristeza", "Estrés", "Felicidad", "Nostalgia",
  "Frustración", "Película/Arte", "Cortando cebolla",
];

interface Props {
  value: string | undefined;
  onChange: (type: string | undefined) => void;
}

export function CryTypePicker({ value, onChange }: Props) {
  const queryClient = useQueryClient();
  const { data: customTypes = [] } = useListCryTypes();
  const createType = useCreateCryType();
  const deleteType = useDeleteCryType();

  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  function handleAdd() {
    const trimmed = newName.trim();
    if (!trimmed) return;
    createType.mutate(
      { data: { name: trimmed } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCryTypesQueryKey() });
          onChange(trimmed);
          setNewName("");
          setAdding(false);
        },
      },
    );
  }

  function handleDelete(id: number, name: string) {
    deleteType.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCryTypesQueryKey() }),
    });
    if (value === name) onChange(undefined);
  }

  return (
    <div className="flex flex-wrap gap-2 pt-1">
      {BUILTIN_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(value === type ? undefined : type)}
          className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
            value === type
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          {type}
        </button>
      ))}

      {customTypes.map((t) => (
        <div
          key={t.id}
          className={`flex items-center rounded-full text-sm font-medium transition-colors ${
            value === t.name
              ? "bg-primary text-primary-foreground"
              : "bg-secondary/70 text-secondary-foreground"
          }`}
        >
          <button
            type="button"
            onClick={() => onChange(value === t.name ? undefined : t.name)}
            className="pl-3 pr-1.5 py-1.5"
          >
            {t.name}
          </button>
          <button
            type="button"
            onClick={() => handleDelete(t.id, t.name)}
            className="pr-2 py-1.5 opacity-60 hover:opacity-100 transition-opacity"
            title="Eliminar tipo"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      ))}

      {adding ? (
        <div className="flex items-center gap-1">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); handleAdd(); }
              if (e.key === "Escape") { setAdding(false); setNewName(""); }
            }}
            maxLength={50}
            placeholder="Nombre del tipo…"
            autoFocus
            className="px-3 py-1.5 rounded-full text-sm border border-primary/40 bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 w-36"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={createType.isPending}
            className="p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            {createType.isPending
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Plus className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => { setAdding(false); setNewName(""); }}
            className="p-1.5 rounded-full text-muted-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium bg-muted/50 text-muted-foreground hover:bg-muted border border-dashed border-border transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Crear tipo
        </button>
      )}
    </div>
  );
}
