import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { generatePoem, type PoemResponse } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

const BREATHE_MS = 8000;

/** Último recurso si ni siquiera se puede hablar con el servidor. */
const OFFLINE_POEM: PoemResponse = {
  poem: "Las lágrimas riegan la tierra\ndonde mañana crecerán las flores.\nRespira profundo,\ntodo pasa.",
  breathingGuide: "Inhala profundo... exhala lentamente. Tu cuerpo sabe cómo calmarse.",
  supportMessage: "Ya pasó. Lo has hecho muy bien.",
};

interface LastCry {
  intensity?: number;
  cryType?: string | null;
  trigger?: string | null;
}

function readLastCry(): LastCry {
  try {
    const raw = sessionStorage.getItem("lastCry");
    return raw ? JSON.parse(raw) as LastCry : {};
  } catch {
    return {};
  }
}

export function CalmPage() {
  const [phase, setPhase] = useState<"breathe" | "poem">("breathe");
  const [result, setResult] = useState<PoemResponse | null>(null);
  const requested = useRef(false);

  // El poema se pide mientras dura la respiración, así no hay espera añadida.
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    const lastCry = readLastCry();
    const intensity = typeof lastCry.intensity === "number" ? lastCry.intensity : 5;

    generatePoem({
      intensity,
      cryType: lastCry.cryType ?? null,
      trigger: lastCry.trigger ?? null,
    })
      .then(setResult)
      .catch(() => setResult(OFFLINE_POEM));

    const timer = setTimeout(() => setPhase("poem"), BREATHE_MS);
    return () => clearTimeout(timer);
  }, []);

  // Si la petición aún no ha vuelto cuando acaba la respiración, se espera al
  // vuelo mostrando el poema de reserva en cuanto haya algo que enseñar.
  const shown = result ?? OFFLINE_POEM;

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-indigo-100 via-purple-50 to-blue-100 dark:from-indigo-950 dark:via-purple-900/50 dark:to-blue-950 flex flex-col items-center justify-center p-6 overflow-hidden z-50">

      {/* Decorative blurred blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse" style={{ animationDelay: "2s" }}></div>

      <AnimatePresence mode="wait">
        {phase === "breathe" ? (
          <motion.div
            key="breathe"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 1 } }}
            className="flex flex-col items-center justify-center relative z-10"
          >
            <motion.div
              className="w-48 h-48 rounded-full border-4 border-primary/30 flex items-center justify-center bg-white/10 backdrop-blur-sm"
              animate={{
                scale: [1, 1.5, 1],
                borderColor: ["rgba(168, 85, 247, 0.3)", "rgba(168, 85, 247, 0.8)", "rgba(168, 85, 247, 0.3)"]
              }}
              transition={{
                duration: 8,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <p className="text-xl font-heading text-primary font-medium tracking-widest uppercase">
                Respira
              </p>
            </motion.div>

            {shown.breathingGuide && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.5, duration: 1.5 }}
                className="mt-10 max-w-sm text-center text-sm text-muted-foreground px-4"
              >
                {shown.breathingGuide}
              </motion.p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="poem"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.5 }}
            className="text-center relative z-10 max-w-lg mx-auto"
          >
            <div className="bg-white/40 dark:bg-black/20 backdrop-blur-md p-10 rounded-[3rem] shadow-xl border border-white/50 dark:border-white/10">
              <h2 className="font-heading text-2xl mb-8 text-primary/80 italic">Para ti:</h2>
              <div className="font-heading text-xl md:text-2xl leading-relaxed text-foreground whitespace-pre-line mb-10">
                {shown.poem}
              </div>
              <p className="text-muted-foreground text-sm font-medium">
                {shown.supportMessage ?? "Ya pasó. Lo has hecho muy bien."}
              </p>

              <div className="mt-10">
                <Link href="/dashboard">
                  <Button variant="outline" className="rounded-full px-8 bg-white/50 dark:bg-black/50 border-white/60 hover:bg-white/80">
                    <Home className="w-4 h-4 mr-2" /> Volver al inicio
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
