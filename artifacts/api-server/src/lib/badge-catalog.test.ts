import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BADGES, BADGES_BY_ID, type BadgeStats } from "./badge-catalog";

/** Un usuario recién llegado: todo a cero. */
function emptyStats(): BadgeStats {
  return {
    total: 0, totalMl: 0, totalMinutes: 0, maxDuration: 0, minDuration: null,
    count10: 0, countLow: 0, avgIntensity: 0, distinctIntensities: 0, intense8Madrugada: 0,
    byType: {}, typesUsed: 0,
    madrugada: 0, altaMadrugada: 0, alba: 0, manana: 0, tarde: 0, noche: 0, horaCero: 0, madrugadaSolo: 0,
    monday: 0, friday: 0, sunday: 0, weekend: 0, valentine: 0, christmas: 0, newYearEve: 0,
    photos: 0, collabsCreated: 0, collabsResponded: 0, withGeo: 0, distinctLocations: 0,
    linked: 0, alone: 0, accompanied: 0, dryBest: 0, monsoonBest: 0,
    reactionsGiven: {}, reactionsGivenTotal: 0, reactionsReceivedTotal: 0, maxReactionsOnOneCry: 0,
    premiumSent: 0, premiumReceived: 0, drops: 0,
    mysteriesCreated: 0, guessesMade: 0, correctGuesses: 0, fooledMystery: false,
    gotasEarned: 0, gotasSpent: 0, unlocks: 0,
  };
}

/** Un usuario veterano al que le ha pasado de todo. */
function maxedStats(): BadgeStats {
  return {
    total: 1000, totalMl: 100_000, totalMinutes: 10_000, maxDuration: 300, minDuration: 1,
    count10: 50, countLow: 50, avgIntensity: 8, distinctIntensities: 10, intense8Madrugada: 10,
    byType: {
      "Tristeza": 100, "Estrés": 100, "Felicidad": 100, "Nostalgia": 100,
      "Frustración": 100, "Película/Arte": 100, "Cortando cebolla": 100,
    },
    typesUsed: 7,
    madrugada: 100, altaMadrugada: 50, alba: 20, manana: 100, tarde: 100, noche: 100, horaCero: 20, madrugadaSolo: 20,
    monday: 50, friday: 50, sunday: 50, weekend: 100, valentine: 5, christmas: 5, newYearEve: 5,
    photos: 100, collabsCreated: 50, collabsResponded: 50, withGeo: 50, distinctLocations: 20,
    linked: 20, alone: 100, accompanied: 100, dryBest: 60, monsoonBest: 30,
    reactionsGiven: { panuelo: 100, abrazo: 100, yotambien: 100, panuelo_seda: 10, panuelo_oro: 10 },
    reactionsGivenTotal: 320, reactionsReceivedTotal: 200, maxReactionsOnOneCry: 20,
    premiumSent: 20, premiumReceived: 20, drops: 100,
    mysteriesCreated: 20, guessesMade: 50, correctGuesses: 30, fooledMystery: true,
    gotasEarned: 10_000, gotasSpent: 5_000, unlocks: 3,
  };
}

describe("catálogo de insignias", () => {
  it("tiene exactamente 100 insignias", () => {
    assert.equal(BADGES.length, 100);
  });

  it("no repite identificadores", () => {
    assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length);
  });

  it("no repite nombres visibles", () => {
    assert.equal(new Set(BADGES.map(b => b.name)).size, BADGES.length);
  });

  it("todas tienen nombre, descripción, emoji y categoría", () => {
    for (const b of BADGES) {
      assert.ok(b.name.trim(), `${b.id} sin nombre`);
      assert.ok(b.description.trim(), `${b.id} sin descripción`);
      assert.ok(b.emoji.trim(), `${b.id} sin emoji`);
      assert.ok(b.category.trim(), `${b.id} sin categoría`);
    }
  });

  it("usa identificadores en kebab-case, aptos para URL", () => {
    for (const b of BADGES) {
      assert.match(b.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `id inválido: ${b.id}`);
    }
  });

  it("el índice por id cubre todo el catálogo", () => {
    assert.equal(BADGES_BY_ID.size, BADGES.length);
    for (const b of BADGES) assert.equal(BADGES_BY_ID.get(b.id), b);
  });
});

describe("condiciones de desbloqueo", () => {
  it("ninguna se regala a un usuario recién registrado", () => {
    const stats = emptyStats();
    const regaladas = BADGES.filter(b => b.check(stats)).map(b => b.id);
    assert.deepEqual(regaladas, [], `se desbloquean sin hacer nada: ${regaladas.join(", ")}`);
  });

  it("todas son alcanzables por un usuario veterano", () => {
    const stats = maxedStats();
    const inalcanzables = BADGES.filter(b => !b.check(stats)).map(b => b.id);
    assert.deepEqual(inalcanzables, [], `imposibles de conseguir: ${inalcanzables.join(", ")}`);
  });

  it("ninguna condición revienta con datos incompletos", () => {
    const stats = emptyStats();
    for (const b of BADGES) {
      assert.doesNotThrow(() => b.check(stats), `${b.id} lanzó una excepción`);
    }
  });

  it("el primer lloro desbloquea «Primera Lágrima» y nada más de volumen", () => {
    const stats = { ...emptyStats(), total: 1, totalMl: 20, avgIntensity: 5, distinctIntensities: 1 };
    const desbloqueadas = BADGES.filter(b => b.check(stats)).map(b => b.id);
    assert.ok(desbloqueadas.includes("primera-lagrima"));
    assert.ok(!desbloqueadas.includes("aprendiz-del-panuelo"), "5 lloros no deberían darse con 1");
  });
});
