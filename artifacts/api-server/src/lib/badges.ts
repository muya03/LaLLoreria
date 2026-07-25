import {
  db, criesTable, usersTable, userBadgesTable, reactionsTable, dropsTable,
  gotaTransactionsTable, userUnlocksTable, cryMysteriesTable, mysteryGuessesTable,
} from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { computeStreaks, safeNotify } from "./gamification";

/* ══════════════════════════════════════════════════════════════
   El Arte de Llorar — catálogo de 100 insignias literarias
   ══════════════════════════════════════════════════════════════ */

export interface BadgeStats {
  total: number;
  totalMl: number;
  totalMinutes: number;
  maxDuration: number;
  minDuration: number | null;
  count10: number;
  countLow: number; // intensidad <= 2
  avgIntensity: number;
  distinctIntensities: number;
  intense8Madrugada: number;
  byType: Record<string, number>;
  typesUsed: number;
  madrugada: number;   // 0-5h
  altaMadrugada: number; // 3-5h
  alba: number;        // 5-7h
  manana: number;      // 6-11h
  tarde: number;       // 12-19h
  noche: number;       // 20-23h
  horaCero: number;    // exactamente las 0h
  madrugadaSolo: number; // madrugada + estando solo/a
  monday: number;
  friday: number;
  sunday: number;
  weekend: number;
  valentine: number;
  christmas: number;
  newYearEve: number;
  photos: number;
  collabsCreated: number;
  collabsResponded: number;
  withGeo: number;
  distinctLocations: number;
  linked: number;
  alone: number;
  accompanied: number;
  dryBest: number;
  monsoonBest: number;
  reactionsGiven: Record<string, number>;
  reactionsGivenTotal: number;
  reactionsReceivedTotal: number;
  maxReactionsOnOneCry: number;
  premiumSent: number;
  premiumReceived: number;
  drops: number;
  mysteriesCreated: number;
  guessesMade: number;
  correctGuesses: number;
  fooledMystery: boolean; // un misterio propio con ≥3 intentos y 0 aciertos
  gotasEarned: number;
  gotasSpent: number;
  unlocks: number;
}

const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "numeric", hour12: false });
const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
});

function madridInfo(d: Date): { hour: number; month: number; day: number; weekday: string } {
  const hour = parseInt(hourFmt.format(d), 10) % 24;
  const parts = partsFmt.formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "";
  return { hour, month: parseInt(get("month"), 10), day: parseInt(get("day"), 10), weekday: get("weekday") };
}

export async function buildBadgeStats(userId: number): Promise<BadgeStats> {
  const cries = await db.select().from(criesTable).where(eq(criesTable.userId, userId));
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  const collabsRespondedRows = await db.select({ id: criesTable.id }).from(criesTable)
    .where(and(eq(criesTable.collaboratorUserId, userId), sql`${criesTable.collaboratorRespondedAt} is not null`));

  const given = await db.select({ kind: reactionsTable.kind, n: sql<number>`count(*)` })
    .from(reactionsTable).where(eq(reactionsTable.userId, userId)).groupBy(reactionsTable.kind);

  const myCryIds = cries.map(c => c.id);
  let receivedTotal = 0, premiumReceived = 0, maxOnOne = 0;
  if (myCryIds.length > 0) {
    const received = await db.select({ targetId: reactionsTable.targetId, kind: reactionsTable.kind, n: sql<number>`count(*)` })
      .from(reactionsTable)
      .where(and(eq(reactionsTable.targetType, "cry"), inArray(reactionsTable.targetId, myCryIds)))
      .groupBy(reactionsTable.targetId, reactionsTable.kind);
    const perCry = new Map<number, number>();
    for (const r of received) {
      const n = Number(r.n);
      receivedTotal += n;
      if (r.kind === "panuelo_seda" || r.kind === "panuelo_oro") premiumReceived += n;
      perCry.set(r.targetId, (perCry.get(r.targetId) ?? 0) + n);
    }
    for (const n of perCry.values()) if (n > maxOnOne) maxOnOne = n;
  }

  const [dropsRow] = await db.select({ n: sql<number>`count(*)` }).from(dropsTable).where(eq(dropsTable.userId, userId));
  const myMysteries = await db.select({ id: cryMysteriesTable.id }).from(cryMysteriesTable).where(eq(cryMysteriesTable.userId, userId));
  const myGuesses = await db.select({ isCorrect: mysteryGuessesTable.isCorrect }).from(mysteryGuessesTable).where(eq(mysteryGuessesTable.userId, userId));

  let fooledMystery = false;
  if (myMysteries.length > 0) {
    const tallies = await db.select({
      mysteryId: mysteryGuessesTable.mysteryId,
      n: sql<number>`count(*)`,
      correct: sql<number>`count(*) filter (where ${mysteryGuessesTable.isCorrect})`,
    }).from(mysteryGuessesTable)
      .where(inArray(mysteryGuessesTable.mysteryId, myMysteries.map(m => m.id)))
      .groupBy(mysteryGuessesTable.mysteryId);
    fooledMystery = tallies.some(t => Number(t.n) >= 3 && Number(t.correct) === 0);
  }

  const [earnedRow] = await db.select({ n: sql<number>`coalesce(sum(${gotaTransactionsTable.amount}) filter (where ${gotaTransactionsTable.amount} > 0), 0)` })
    .from(gotaTransactionsTable).where(eq(gotaTransactionsTable.userId, userId));
  const [spentRow] = await db.select({ n: sql<number>`coalesce(sum(-${gotaTransactionsTable.amount}) filter (where ${gotaTransactionsTable.amount} < 0), 0)` })
    .from(gotaTransactionsTable).where(eq(gotaTransactionsTable.userId, userId));
  const [unlocksRow] = await db.select({ n: sql<number>`count(*)` }).from(userUnlocksTable).where(eq(userUnlocksTable.userId, userId));

  const [yoTambienRow] = myCryIds.length > 0
    ? await db.select({ n: sql<number>`count(*)` }).from(reactionsTable)
        .where(and(eq(reactionsTable.targetType, "cry"), inArray(reactionsTable.targetId, myCryIds), eq(reactionsTable.kind, "yotambien")))
    : [{ n: 0 }];

  const byType: Record<string, number> = {};
  const intensities = new Set<number>();
  const locations = new Set<string>();
  let totalMl = 0, totalMinutes = 0, maxDuration = 0;
  let minDuration: number | null = null;
  let count10 = 0, countLow = 0, sumIntensity = 0, intense8Madrugada = 0;
  let madrugada = 0, altaMadrugada = 0, alba = 0, manana = 0, tarde = 0, noche = 0, horaCero = 0, madrugadaSolo = 0;
  let monday = 0, friday = 0, sunday = 0, weekend = 0, valentine = 0, christmas = 0, newYearEve = 0;
  let photos = 0, collabsCreated = 0, withGeo = 0, linked = 0, alone = 0, accompanied = 0;

  for (const c of cries) {
    const info = madridInfo(c.occurredAt);
    totalMl += c.tearMl ?? 0;
    if (c.durationMinutes != null) {
      totalMinutes += c.durationMinutes;
      if (c.durationMinutes > maxDuration) maxDuration = c.durationMinutes;
      if (minDuration == null || c.durationMinutes < minDuration) minDuration = c.durationMinutes;
    }
    sumIntensity += c.intensity;
    intensities.add(c.intensity);
    if (c.intensity === 10) count10++;
    if (c.intensity <= 2) countLow++;
    if (c.cryType) byType[c.cryType] = (byType[c.cryType] ?? 0) + 1;
    if (info.hour <= 5) madrugada++;
    if (info.hour >= 3 && info.hour <= 5) altaMadrugada++;
    if (info.hour >= 5 && info.hour <= 7) alba++;
    if (info.hour >= 6 && info.hour <= 11) manana++;
    if (info.hour >= 12 && info.hour <= 19) tarde++;
    if (info.hour >= 20) noche++;
    if (info.hour === 0) horaCero++;
    if (info.hour <= 5 && c.wasAlone === true) madrugadaSolo++;
    if (info.hour <= 5 && c.intensity >= 8) intense8Madrugada++;
    if (info.weekday === "Mon") monday++;
    if (info.weekday === "Fri") friday++;
    if (info.weekday === "Sun") sunday++;
    if (info.weekday === "Sat" || info.weekday === "Sun") weekend++;
    if (info.month === 2 && info.day === 14) valentine++;
    if (info.month === 12 && (info.day === 24 || info.day === 25)) christmas++;
    if ((info.month === 12 && info.day === 31) || (info.month === 1 && info.day === 1)) newYearEve++;
    if (c.photoPath) photos++;
    if (c.collaboratorUserId) collabsCreated++;
    if (c.lat != null && c.lng != null) withGeo++;
    if (c.location?.trim()) locations.add(c.location.trim().toLowerCase());
    if (c.relatedCryId != null) linked++;
    if (c.wasAlone === true) alone++;
    if (c.wasAlone === false) accompanied++;
  }
  totalMl += Number(yoTambienRow?.n ?? 0) * 5;

  const streaks = computeStreaks(cries.map(c => c.occurredAt), user?.createdAt ?? new Date());

  const reactionsGiven: Record<string, number> = {};
  let reactionsGivenTotal = 0, premiumSent = 0;
  for (const g of given) {
    const n = Number(g.n);
    reactionsGiven[g.kind] = n;
    reactionsGivenTotal += n;
    if (g.kind === "panuelo_seda" || g.kind === "panuelo_oro") premiumSent += n;
  }

  return {
    total: cries.length,
    totalMl: Math.round(totalMl * 10) / 10,
    totalMinutes,
    maxDuration,
    minDuration,
    count10,
    countLow,
    avgIntensity: cries.length ? sumIntensity / cries.length : 0,
    distinctIntensities: intensities.size,
    intense8Madrugada,
    byType,
    typesUsed: Object.keys(byType).length,
    madrugada, altaMadrugada, alba, manana, tarde, noche, horaCero, madrugadaSolo,
    monday, friday, sunday, weekend, valentine, christmas, newYearEve,
    photos, collabsCreated,
    collabsResponded: collabsRespondedRows.length,
    withGeo,
    distinctLocations: locations.size,
    linked, alone, accompanied,
    dryBest: streaks.dryBest,
    monsoonBest: streaks.monsoonBest,
    reactionsGiven, reactionsGivenTotal,
    reactionsReceivedTotal: receivedTotal,
    maxReactionsOnOneCry: maxOnOne,
    premiumSent, premiumReceived,
    drops: Number(dropsRow?.n ?? 0),
    mysteriesCreated: myMysteries.length,
    guessesMade: myGuesses.length,
    correctGuesses: myGuesses.filter(g => g.isCorrect).length,
    fooledMystery,
    gotasEarned: Number(earnedRow?.n ?? 0),
    gotasSpent: Number(spentRow?.n ?? 0),
    unlocks: Number(unlocksRow?.n ?? 0),
  };
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  emoji: string;
  category: string;
  check: (s: BadgeStats) => boolean;
}

const B = (id: string, name: string, emoji: string, category: string, description: string, check: (s: BadgeStats) => boolean): BadgeDef =>
  ({ id, name, emoji, category, description, check });

export const BADGES: BadgeDef[] = [
  /* ── Volumen (lloros totales) ── */
  B("primera-lagrima", "Primera Lágrima", "🌱", "volumen", "Registra tu primer lloro. Todo mar empieza en una gota.", s => s.total >= 1),
  B("aprendiz-del-panuelo", "Aprendiz del Pañuelo", "🤧", "volumen", "Registra 5 lloros.", s => s.total >= 5),
  B("lagrimas-de-andar-por-casa", "Lágrimas de Andar por Casa", "🏠", "volumen", "Registra 10 lloros.", s => s.total >= 10),
  B("romance-del-llanto-sereno", "Romance del Llanto Sereno", "📜", "volumen", "Registra 25 lloros.", s => s.total >= 25),
  B("cuaderno-de-penas", "Cuaderno de Penas", "📓", "volumen", "Registra 50 lloros.", s => s.total >= 50),
  B("archivo-general-de-suspiros", "Archivo General de Suspiros", "🗄️", "volumen", "Registra 100 lloros.", s => s.total >= 100),
  B("biblioteca-del-desconsuelo", "Biblioteca del Desconsuelo", "📚", "volumen", "Registra 250 lloros.", s => s.total >= 250),
  B("cronista-del-diluvio", "Cronista del Diluvio", "🖋️", "volumen", "Registra 500 lloros. Lorca estaría orgulloso.", s => s.total >= 500),

  /* ── Mililitros ── */
  B("dedal-de-lagrimas", "Dedal de Lágrimas", "🪡", "mililitros", "Acumula 50 ml de lágrimas.", s => s.totalMl >= 50),
  B("chupito-de-pena", "Chupito de Pena", "🥃", "mililitros", "Acumula 120 ml de lágrimas.", s => s.totalMl >= 120),
  B("vaso-de-agua-salada", "Vaso de Agua Salada", "🥛", "mililitros", "Acumula 350 ml de lágrimas.", s => s.totalMl >= 350),
  B("botella-de-mar-adentro", "Botella de Mar Adentro", "🍾", "mililitros", "Acumula 800 ml de lágrimas.", s => s.totalMl >= 800),
  B("cantaro-roto", "Cántaro Roto", "🏺", "mililitros", "Acumula 1.600 ml de lágrimas.", s => s.totalMl >= 1600),
  B("acequia-del-alma", "Acequia del Alma", "🚿", "mililitros", "Acumula 3.000 ml de lágrimas.", s => s.totalMl >= 3000),
  B("pantano-de-la-melancolia", "Pantano de la Melancolía", "🐸", "mililitros", "Acumula 5.500 ml de lágrimas.", s => s.totalMl >= 5500),
  B("rio-que-no-cesa", "Río que No Cesa", "🏞️", "mililitros", "Acumula 9.000 ml de lágrimas.", s => s.totalMl >= 9000),
  B("marea-viva", "Marea Viva", "🌊", "mililitros", "Acumula 15.000 ml de lágrimas.", s => s.totalMl >= 15000),
  B("oceano-interior", "Océano Interior", "🐋", "mililitros", "Acumula 25.000 ml. Ya eres Diluvio Universal.", s => s.totalMl >= 25000),

  /* ── Intensidad ── */
  B("tsunami-de-los-sentidos", "Tsunami de los Sentidos", "🌪️", "intensidad", "Registra tu primer lloro de intensidad 10.", s => s.count10 >= 1),
  B("romance-de-la-pena-negra", "Romance de la Pena Negra", "🌑", "intensidad", "Un lloro de intensidad 8 o más en plena madrugada.", s => s.intense8Madrugada >= 1),
  B("grito-al-cielo", "Grito al Cielo", "⚡", "intensidad", "Registra 10 lloros de intensidad 10.", s => s.count10 >= 10),
  B("sismografo-roto", "Sismógrafo Roto", "📉", "intensidad", "Media de intensidad ≥ 7 con al menos 10 lloros.", s => s.total >= 10 && s.avgIntensity >= 7),
  B("lagrimita-zen", "Lagrimita Zen", "🍃", "intensidad", "5 lloros suaves (intensidad 1-2). Llorar bajito también cuenta.", s => s.countLow >= 5),
  B("equilibrista-emocional", "Equilibrista Emocional", "🎭", "intensidad", "Usa las 10 intensidades al menos una vez.", s => s.distinctIntensities >= 10),

  /* ── Horario ── */
  B("confesiones-al-cielo", "Confesiones al Cielo", "🌌", "horario", "Llora de madrugada, a solas, mirando a la nada.", s => s.madrugadaSolo >= 1),
  B("serenata-de-madrugada", "Serenata de Madrugada", "🌙", "horario", "Tu primer lloro entre las 0 y las 6.", s => s.madrugada >= 1),
  B("buho-de-cristal", "Búho de Cristal", "🦉", "horario", "10 lloros de madrugada.", s => s.madrugada >= 10),
  B("alba-amarga", "Alba Amarga", "🌅", "horario", "Llora al amanecer (5-7 de la mañana).", s => s.alba >= 1),
  B("lagrimas-con-cafe", "Lágrimas con Café", "☕", "horario", "10 lloros en horario de mañana.", s => s.manana >= 10),
  B("siesta-rota", "Siesta Rota", "🛋️", "horario", "10 lloros en horario de tarde.", s => s.tarde >= 10),
  B("nocturno-en-si-menor", "Nocturno en Si Menor", "🎹", "horario", "10 lloros nocturnos (a partir de las 20).", s => s.noche >= 10),
  B("medianoche-en-vela", "Medianoche en Vela", "🕛", "horario", "3 lloros justo a las 12 de la noche.", s => s.horaCero >= 3),
  B("reloj-de-arena-salada", "Reloj de Arena Salada", "⏳", "horario", "Llora de madrugada, de mañana, de tarde y de noche.", s => s.madrugada >= 1 && s.manana >= 1 && s.tarde >= 1 && s.noche >= 1),

  /* ── Tipos de lloro ── */
  B("balada-gris", "Balada Gris", "🌫️", "tipos", "5 lloros de Tristeza.", s => (s.byType["Tristeza"] ?? 0) >= 5),
  B("elegia-perpetua", "Elegía Perpetua", "🥀", "tipos", "25 lloros de Tristeza.", s => (s.byType["Tristeza"] ?? 0) >= 25),
  B("nudo-en-la-garganta", "Nudo en la Garganta", "🪢", "tipos", "5 lloros de Estrés.", s => (s.byType["Estrés"] ?? 0) >= 5),
  B("olla-a-presion", "Olla a Presión", "🍲", "tipos", "25 lloros de Estrés.", s => (s.byType["Estrés"] ?? 0) >= 25),
  B("lagrimas-de-azucar", "Lágrimas de Azúcar", "🍬", "tipos", "5 lloros de Felicidad.", s => (s.byType["Felicidad"] ?? 0) >= 5),
  B("alegria-desbordada", "Alegría Desbordada", "🎉", "tipos", "25 lloros de Felicidad.", s => (s.byType["Felicidad"] ?? 0) >= 25),
  B("lagrimas-de-luna", "Lágrimas de Luna", "🌕", "tipos", "5 lloros de Nostalgia. Por mal de amores y recuerdos.", s => (s.byType["Nostalgia"] ?? 0) >= 5),
  B("cartas-amarillentas", "Cartas Amarillentas", "💌", "tipos", "25 lloros de Nostalgia.", s => (s.byType["Nostalgia"] ?? 0) >= 25),
  B("punetazo-de-algodon", "Puñetazo de Algodón", "🥊", "tipos", "5 lloros de Frustración.", s => (s.byType["Frustración"] ?? 0) >= 5),
  B("molino-contra-gigantes", "Molino contra Gigantes", "🌀", "tipos", "25 lloros de Frustración.", s => (s.byType["Frustración"] ?? 0) >= 25),
  B("butaca-empapada", "Butaca Empapada", "🎬", "tipos", "5 lloros por Película/Arte.", s => (s.byType["Película/Arte"] ?? 0) >= 5),
  B("critico-sentimental", "Crítico Sentimental", "🍿", "tipos", "25 lloros por Película/Arte.", s => (s.byType["Película/Arte"] ?? 0) >= 25),
  B("sofrito-sentimental", "Sofrito Sentimental", "🧅", "tipos", "5 lloros Cortando cebolla.", s => (s.byType["Cortando cebolla"] ?? 0) >= 5),
  B("chef-lacrimogeno", "Chef Lacrimógeno", "👨‍🍳", "tipos", "25 lloros Cortando cebolla.", s => (s.byType["Cortando cebolla"] ?? 0) >= 25),
  B("catador-de-penas", "Catador de Penas", "🍷", "tipos", "Prueba los 7 tipos de lloro.", s => s.typesUsed >= 7),

  /* ── Duración ── */
  B("aguacero-express", "Aguacero Exprés", "🌦️", "duracion", "Un lloro de 2 minutos o menos. Corto pero intenso.", s => s.minDuration != null && s.minDuration <= 2),
  B("media-parte-llorando", "Media Parte Llorando", "⚽", "duracion", "Un lloro de 45 minutos o más.", s => s.maxDuration >= 45),
  B("maraton-de-lagrimas", "Maratón de Lágrimas", "🏃", "duracion", "Un lloro de más de una hora.", s => s.maxDuration >= 60),
  B("horas-contadas", "Horas Contadas", "⏱️", "duracion", "Acumula 5 horas de llanto.", s => s.totalMinutes >= 300),
  B("jornada-completa", "Jornada Completa", "🗓️", "duracion", "Acumula 24 horas de llanto en total.", s => s.totalMinutes >= 1440),

  /* ── Rachas ── */
  B("tres-dias-de-tormenta", "Tres Días de Tormenta", "🌧️", "rachas", "Llora 3 días seguidos.", s => s.monsoonBest >= 3),
  B("semana-pasada-por-agua", "Semana Pasada por Agua", "☔", "rachas", "Llora 7 días seguidos.", s => s.monsoonBest >= 7),
  B("temporada-de-monzones", "Temporada de Monzones", "🌀", "rachas", "Llora 14 días seguidos. Desahogarse también es de valientes.", s => s.monsoonBest >= 14),
  B("brotes-verdes", "Brotes Verdes", "🌱", "rachas", "3 días seguidos sin llorar.", s => s.dryBest >= 3),
  B("semana-de-secano", "Semana de Secano", "🌾", "rachas", "7 días seguidos sin llorar.", s => s.dryBest >= 7),
  B("la-sequia", "La Sequía", "🌵", "rachas", "14 días seguidos sin llorar.", s => s.dryBest >= 14),
  B("desierto-florido", "Desierto Florido", "🏜️", "rachas", "30 días seguidos sin llorar. Superación pura.", s => s.dryBest >= 30),

  /* ── Social ── */
  B("duo-de-lagrimas", "Dúo de Lágrimas", "👥", "social", "Crea tu primer lloro colaborativo.", s => s.collabsCreated >= 1),
  B("coro-de-planideras", "Coro de Plañideras", "🎶", "social", "Crea 5 lloros colaborativos.", s => s.collabsCreated >= 5),
  B("hombro-prestado", "Hombro Prestado", "🫱", "social", "Responde a tu primer lloro compartido.", s => s.collabsResponded >= 1),
  B("pano-de-lagrimas-oficial", "Paño de Lágrimas Oficial", "🧣", "social", "Responde a 5 lloros compartidos.", s => s.collabsResponded >= 5),
  B("postal-del-desastre", "Postal del Desastre", "📮", "social", "Añade tu primera foto a un lloro.", s => s.photos >= 1),
  B("fotografo-de-tormentas", "Fotógrafo de Tormentas", "📸", "social", "25 lloros con foto.", s => s.photos >= 25),
  B("primera-gota-en-el-charco", "Primera Gota en el Charco", "🫧", "social", "Publica tu primera gota en El Rincón del Charco.", s => s.drops >= 1),
  B("tertuliano-del-charco", "Tertuliano del Charco", "🪑", "social", "Publica 10 gotas.", s => s.drops >= 10),
  B("panuelo-al-viento", "Pañuelo al Viento", "🏳️", "social", "Envía tu primera reacción.", s => s.reactionsGivenTotal >= 1),
  B("repartidor-de-panuelos", "Repartidor de Pañuelos", "🚚", "social", "Envía 25 pañuelos.", s => (s.reactionsGiven["panuelo"] ?? 0) >= 25),
  B("abrazador-profesional", "Abrazador Profesional", "🫂", "social", "Envía 25 abrazos.", s => (s.reactionsGiven["abrazo"] ?? 0) >= 25),
  B("a-mi-tambien-me-paso", "A Mí También Me Pasó", "🤝", "social", "Di «yo también» 10 veces.", s => (s.reactionsGiven["yotambien"] ?? 0) >= 10),
  B("consolador-incansable", "Consolador Incansable", "💪", "social", "Envía 100 reacciones en total.", s => s.reactionsGivenTotal >= 100),
  B("iman-de-panuelos", "Imán de Pañuelos", "🧲", "social", "Recibe 25 reacciones.", s => s.reactionsReceivedTotal >= 25),
  B("llanto-viral", "Llanto Viral", "📢", "social", "Un lloro tuyo con 5 o más reacciones.", s => s.maxReactionsOnOneCry >= 5),
  B("seda-y-oro", "Seda y Oro", "🎀", "social", "Envía tu primer pañuelo premium.", s => s.premiumSent >= 1),
  B("mecenas-del-moco", "Mecenas del Moco", "🤴", "social", "Envía 5 pañuelos premium.", s => s.premiumSent >= 5),
  B("lagrimas-condecoradas", "Lágrimas Condecoradas", "🎖️", "social", "Recibe un pañuelo premium.", s => s.premiumReceived >= 1),

  /* ── Misterio ── */
  B("esfinge-lacrimosa", "Esfinge Lacrimosa", "🗿", "misterio", "Crea tu primer lloro misterioso.", s => s.mysteriesCreated >= 1),
  B("novelista-del-enigma", "Novelista del Enigma", "🕯️", "misterio", "Crea 5 lloros misteriosos.", s => s.mysteriesCreated >= 5),
  B("detective-de-charco", "Detective de Charco", "🕵️", "misterio", "Haz tu primera deducción en un misterio.", s => s.guessesMade >= 1),
  B("sabueso-sentimental", "Sabueso Sentimental", "🐕", "misterio", "Acierta 5 misterios.", s => s.correctGuesses >= 5),
  B("orquestador-de-despistes", "Orquestador de Despistes", "🎩", "misterio", "Un misterio tuyo con 3+ intentos y ningún acierto.", s => s.fooledMystery),

  /* ── Gotas / economía ── */
  B("primera-paga-en-gotas", "Primera Paga en Gotas", "🪙", "gotas", "Gana tus primeras 50 gotas.", s => s.gotasEarned >= 50),
  B("hucha-de-cristal", "Hucha de Cristal", "🏦", "gotas", "Gana 250 gotas acumuladas.", s => s.gotasEarned >= 250),
  B("tesorero-de-la-pena", "Tesorero de la Pena", "💰", "gotas", "Gana 1.000 gotas acumuladas.", s => s.gotasEarned >= 1000),
  B("derrochador-sentimental", "Derrochador Sentimental", "🛍️", "gotas", "Gasta gotas por primera vez.", s => s.gotasSpent >= 1),
  B("coleccionista-de-acuarelas", "Coleccionista de Acuarelas", "🎨", "gotas", "Desbloquea tu primer tema premium.", s => s.unlocks >= 1),
  B("arcoiris-completo", "Arcoíris Completo", "🌈", "gotas", "Desbloquea los 3 temas premium.", s => s.unlocks >= 3),

  /* ── Especiales: fechas y lugares ── */
  B("lagrimas-de-san-valentin", "Lágrimas de San Valentín", "💘", "especial", "Llora un 14 de febrero.", s => s.valentine >= 1),
  B("villancico-empapado", "Villancico Empapado", "🎄", "especial", "Llora en Nochebuena o Navidad.", s => s.christmas >= 1),
  B("uvas-amargas", "Uvas Amargas", "🍇", "especial", "Llora en Nochevieja o Año Nuevo.", s => s.newYearEve >= 1),
  B("lunes-al-sol", "Lunes al Sol", "🌤️", "especial", "5 lloros en lunes.", s => s.monday >= 5),
  B("viernes-de-dolores", "Viernes de Dolores", "🕯️", "especial", "5 lloros en viernes.", s => s.friday >= 5),
  B("domingo-de-bajona", "Domingo de Bajona", "🛏️", "especial", "10 lloros en domingo.", s => s.sunday >= 10),
  B("trotamundos-del-sollozo", "Trotamundos del Sollozo", "🧳", "especial", "Llora en 5 lugares distintos.", s => s.distinctLocations >= 5),
  B("cartografo-de-lagrimas", "Cartógrafo de Lágrimas", "🗺️", "especial", "10 lloros con ubicación en el mapa.", s => s.withGeo >= 10),
  B("hilo-rojo-del-llanto", "Hilo Rojo del Llanto", "🧵", "especial", "Vincula 5 lloros entre sí.", s => s.linked >= 5),
  B("soledad-sonora", "Soledad Sonora", "🕊️", "especial", "10 lloros estando a solas.", s => s.alone >= 10),
  B("llorar-en-buena-compania", "Llorar en Buena Compañía", "👫", "especial", "10 lloros acompañado/a.", s => s.accompanied >= 10),
];

// Garantías en tiempo de carga: ids únicos y exactamente 100 insignias
const seen = new Set<string>();
for (const b of BADGES) {
  if (seen.has(b.id)) throw new Error(`Duplicate badge id: ${b.id}`);
  seen.add(b.id);
}
if (BADGES.length !== 100) throw new Error(`Expected 100 badges, got ${BADGES.length}`);

export const BADGES_BY_ID = new Map(BADGES.map(b => [b.id, b]));

/* ══════════════════════════════════════════════════════════════
   Evaluación y concesión
   ══════════════════════════════════════════════════════════════ */

export async function awardBadges(userId: number, log?: { error: (obj: unknown, msg?: string) => void }): Promise<string[]> {
  try {
    const unlockedRows = await db.select({ badgeId: userBadgesTable.badgeId })
      .from(userBadgesTable).where(eq(userBadgesTable.userId, userId));
    const unlocked = new Set(unlockedRows.map(r => r.badgeId));
    if (unlocked.size >= BADGES.length) return [];

    const stats = await buildBadgeStats(userId);
    const fresh: string[] = [];
    for (const badge of BADGES) {
      if (unlocked.has(badge.id)) continue;
      let ok = false;
      try { ok = badge.check(stats); } catch { ok = false; }
      if (ok) fresh.push(badge.id);
    }
    if (fresh.length === 0) return [];

    await db.insert(userBadgesTable)
      .values(fresh.map(badgeId => ({ userId, badgeId })))
      .onConflictDoNothing();

    for (const badgeId of fresh) {
      const def = BADGES_BY_ID.get(badgeId)!;
      await safeNotify({
        userId,
        type: "badge_unlocked",
        meta: { badgeId, badgeName: def.name, badgeEmoji: def.emoji },
        log,
      });
    }
    return fresh;
  } catch (err) {
    log?.error({ err }, "awardBadges failed");
    return [];
  }
}
