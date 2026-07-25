import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, cryMysteriesTable, mysteryGuessesTable, type CryMystery } from "@workspace/db";
import { eq } from "drizzle-orm";
import { addGotasOnce, safeNotify, GOTA_REWARDS } from "../lib/gamification";
import { awardBadges } from "../lib/badges";

const router: IRouter = Router();

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  req.clerkUserId = userId;
  next();
}

async function getDbUser(clerkId: string) {
  const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  return users[0] ?? null;
}

export interface MysteryOption { text: string; isReal: boolean }

export function parseOptions(mystery: CryMystery): MysteryOption[] {
  try {
    const arr = JSON.parse(mystery.options);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

/**
 * Construye la vista del misterio para un espectador.
 * La opción real solo se revela al dueño o a quien ya ha adivinado.
 */
export async function buildMysteryView(mystery: CryMystery, viewerId: number) {
  const options = parseOptions(mystery);
  const guessRows = await db.select({
    userId: mysteryGuessesTable.userId,
    userName: usersTable.name,
    optionIndex: mysteryGuessesTable.optionIndex,
    isCorrect: mysteryGuessesTable.isCorrect,
  }).from(mysteryGuessesTable)
    .innerJoin(usersTable, eq(mysteryGuessesTable.userId, usersTable.id))
    .where(eq(mysteryGuessesTable.mysteryId, mystery.id));

  const isMine = mystery.userId === viewerId;
  const myGuess = guessRows.find(g => g.userId === viewerId) ?? null;
  const revealed = isMine || myGuess != null;

  return {
    id: mystery.id,
    cryId: mystery.cryId,
    isMine,
    clues: [mystery.clue1, mystery.clue2, mystery.clue3],
    options: options.map((o, index) => ({ index, text: o.text })),
    myGuessIndex: myGuess?.optionIndex ?? null,
    correctIndex: revealed ? options.findIndex(o => o.isReal) : null,
    totalGuesses: guessRows.length,
    correctGuesses: guessRows.filter(g => g.isCorrect).length,
    guesses: revealed
      ? guessRows.map(g => ({ userId: g.userId, userName: g.userName, isCorrect: g.isCorrect }))
      : [],
  };
}

// POST /api/mysteries/:id/guess
router.post("/:id/guess", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const [mystery] = await db.select().from(cryMysteriesTable).where(eq(cryMysteriesTable.id, id)).limit(1);
    if (!mystery) { res.status(404).json({ error: "Misterio no encontrado" }); return; }
    if (mystery.userId === me.id) { res.status(400).json({ error: "No puedes resolver tu propio misterio" }); return; }

    const options = parseOptions(mystery);
    const optionIndex = parseInt(String(req.body?.optionIndex));
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= options.length) {
      res.status(400).json({ error: "Opción inválida" }); return;
    }

    const already = await db.select().from(mysteryGuessesTable)
      .where(eq(mysteryGuessesTable.mysteryId, id));
    if (already.some(g => g.userId === me.id)) {
      res.status(400).json({ error: "Ya has hecho tu deducción en este misterio" }); return;
    }

    const isCorrect = options[optionIndex]?.isReal === true;
    await db.insert(mysteryGuessesTable).values({ mysteryId: id, userId: me.id, optionIndex, isCorrect }).onConflictDoNothing();

    await addGotasOnce(
      me.id,
      isCorrect ? GOTA_REWARDS.MYSTERY_GUESS_CORRECT : GOTA_REWARDS.MYSTERY_GUESS_WRONG,
      `misterio-deduccion:${id}`,
    );
    await addGotasOnce(mystery.userId, GOTA_REWARDS.MYSTERY_OWNER_PER_GUESS, `misterio-participante:${id}:${me.id}`);
    await safeNotify({
      userId: mystery.userId,
      actorUserId: me.id,
      type: "mystery_guessed",
      cryId: mystery.cryId,
      meta: { correct: isCorrect },
      log: req.log,
    });

    await awardBadges(me.id, req.log);
    await awardBadges(mystery.userId, req.log);

    res.json(await buildMysteryView(mystery, me.id));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
