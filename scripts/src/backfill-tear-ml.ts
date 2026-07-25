/**
 * Rellena `cries.tear_ml` en los lloros antiguos.
 *
 * La columna se introdujo con la gamificación, así que los lloros registrados
 * antes no cuentan para el nivel de deshidratación hasta que se editan. Este
 * script los calcula todos de golpe con la misma fórmula que usa el servidor.
 *
 *   pnpm --filter @workspace/scripts run backfill:tear-ml            # aplica
 *   pnpm --filter @workspace/scripts run backfill:tear-ml -- --dry   # simula
 *   pnpm --filter @workspace/scripts run backfill:tear-ml -- --all   # recalcula todos
 */
import { db, criesTable, pool } from "@workspace/db";
import { isNull, eq } from "drizzle-orm";

const DEFAULT_CRY_MINUTES = 10;
const MAX_CRY_MINUTES = 240;

/** Misma fórmula que `artifacts/api-server/src/lib/tears.ts`. */
function computeTearMl(intensity: number, durationMinutes: number | null): number {
  const mins = Math.min(Math.max(durationMinutes ?? DEFAULT_CRY_MINUTES, 1), MAX_CRY_MINUTES);
  return Math.round(((0.6 + 0.14 * intensity) * mins + 1.5 * intensity) * 10) / 10;
}

async function main() {
  const dryRun = process.argv.includes("--dry");
  const recalcAll = process.argv.includes("--all");

  const rows = recalcAll
    ? await db.select({
        id: criesTable.id, intensity: criesTable.intensity,
        durationMinutes: criesTable.durationMinutes, tearMl: criesTable.tearMl,
      }).from(criesTable)
    : await db.select({
        id: criesTable.id, intensity: criesTable.intensity,
        durationMinutes: criesTable.durationMinutes, tearMl: criesTable.tearMl,
      }).from(criesTable).where(isNull(criesTable.tearMl));

  if (rows.length === 0) {
    console.log("✅ Nada que rellenar: todos los lloros ya tienen mililitros.");
    return;
  }

  console.log(`${dryRun ? "🔍 Simulando" : "💧 Rellenando"} ${rows.length} lloro(s)…`);

  let changed = 0;
  let totalMl = 0;
  for (const row of rows) {
    const ml = computeTearMl(row.intensity, row.durationMinutes);
    totalMl += ml;
    if (row.tearMl === ml) continue;
    changed++;
    if (!dryRun) {
      await db.update(criesTable).set({ tearMl: ml }).where(eq(criesTable.id, row.id));
    }
  }

  console.log(
    dryRun
      ? `🔍 Se actualizarían ${changed} lloro(s) — ${totalMl.toFixed(1)} ml en total. Ejecuta sin --dry para aplicarlo.`
      : `✅ Listo: ${changed} lloro(s) actualizados — ${totalMl.toFixed(1)} ml repartidos.`,
  );
}

main()
  .catch((err) => {
    console.error("❌ El backfill ha fallado:", err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
