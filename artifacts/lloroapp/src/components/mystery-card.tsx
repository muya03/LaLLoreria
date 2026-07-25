import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGuessMystery,
  getGetCryMysteryQueryKey,
  getGetFeedQueryKey,
  getGetGotasQueryKey,
  type MysteryView,
} from "@workspace/api-client-react";
import { Search, Check, X, Loader2, Lightbulb } from "lucide-react";

export function MysteryCard({ mystery, cryId }: { mystery: MysteryView; cryId: number }) {
  const queryClient = useQueryClient();
  const guessMystery = useGuessMystery();
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasGuessed = mystery.myGuessIndex != null;
  const revealed = mystery.isMine || hasGuessed;

  function guess(optionIndex: number) {
    if (mystery.isMine || hasGuessed || guessMystery.isPending) return;
    setError(null);
    setPending(optionIndex);
    guessMystery.mutate(
      { id: mystery.id, data: { optionIndex } },
      {
        onSuccess: () => {
          setPending(null);
          queryClient.invalidateQueries({ queryKey: getGetCryMysteryQueryKey(cryId) });
          queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetGotasQueryKey() });
        },
        onError: (err: unknown) => {
          setPending(null);
          setError((err as { message?: string })?.message ?? "No se pudo enviar la deducción");
        },
      },
    );
  }

  const iWasRight = hasGuessed && mystery.myGuessIndex === mystery.correctIndex;

  return (
    <div className="glass rounded-3xl overflow-hidden border border-primary/25">
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-primary" />
          <p className="text-sm font-semibold text-primary">
            {mystery.isMine ? "Tu misterio" : "Lloro misterioso"}
          </p>
          <span className="ml-auto text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5 font-medium">
            {mystery.totalGuesses} {mystery.totalGuesses === 1 ? "deducción" : "deducciones"}
          </span>
        </div>

        {/* Pistas */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5" /> Las tres pistas
          </p>
          {mystery.clues.map((clue, i) => (
            <div key={i} className="flex items-start gap-2.5 rounded-xl bg-white/25 dark:bg-white/5 border border-border/40 px-3 py-2">
              <span className="text-sm font-black text-primary/60 shrink-0">{i + 1}.</span>
              <p className="text-sm italic">"{clue}"</p>
            </div>
          ))}
        </div>

        {/* Opciones */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {mystery.isMine
              ? "Las opciones (la real está marcada solo para ti)"
              : hasGuessed
              ? "Tu deducción"
              : "¿Cuál es el motivo real?"}
          </p>
          {mystery.options.map(opt => {
            const isReal = revealed && mystery.correctIndex === opt.index;
            const isMyGuess = mystery.myGuessIndex === opt.index;
            const isPendingThis = pending === opt.index && guessMystery.isPending;
            return (
              <button
                key={opt.index}
                type="button"
                disabled={mystery.isMine || hasGuessed || guessMystery.isPending}
                onClick={() => guess(opt.index)}
                className={`w-full flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-sm text-left transition-all ${
                  isReal
                    ? "border-green-500/60 bg-green-500/10 font-semibold"
                    : isMyGuess
                    ? "border-red-400/60 bg-red-400/10"
                    : revealed
                    ? "border-border/40 bg-card opacity-70"
                    : "border-border/50 bg-card hover:border-primary/50 hover:bg-primary/5 active:scale-[0.99] cursor-pointer"
                }`}
              >
                <span className="flex-1">{opt.text}</span>
                {isPendingThis && <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />}
                {isReal && <Check className="w-4 h-4 text-green-600 shrink-0" />}
                {isMyGuess && !isReal && <X className="w-4 h-4 text-red-500 shrink-0" />}
              </button>
            );
          })}
        </div>

        {hasGuessed && (
          <div className={`rounded-xl px-3 py-2.5 text-sm font-medium ${
            iWasRight
              ? "bg-green-50 dark:bg-green-500/10 border border-green-300/50 text-green-700 dark:text-green-400"
              : "bg-amber-50 dark:bg-amber-500/10 border border-amber-300/50 text-amber-700 dark:text-amber-400"
          }`}>
            {iWasRight
              ? "🕵️ ¡Sabueso sentimental! Acertaste el motivo real (+15 gotas)."
              : "Casi… el motivo real era otro (+3 gotas por intentarlo)."}
          </div>
        )}

        {/* Quién ha deducido (visible al dueño o tras adivinar) */}
        {revealed && (mystery.guesses ?? []).length > 0 && (
          <div className="border-t border-border/30 pt-3 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Deducciones del grupo</p>
            {(mystery.guesses ?? []).map(g => (
              <div key={g.userId} className="flex items-center justify-between text-xs">
                <span className="font-medium">{g.userName}</span>
                <span className={g.isCorrect ? "text-green-600 dark:text-green-400 font-semibold" : "text-muted-foreground"}>
                  {g.isCorrect ? "Acertó ✓" : "Falló ✗"}
                </span>
              </div>
            ))}
          </div>
        )}

        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    </div>
  );
}
