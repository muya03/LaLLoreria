import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeTearMl,
  levelForMl,
  computeStreaks,
  madridDayKey,
  LEVELS,
  DEFAULT_CRY_MINUTES,
  MAX_CRY_MINUTES,
} from "./tears";

/** Fecha UTC que cae en el día indicado en Europe/Madrid (mediodía, sin ambigüedad). */
function day(iso: string): Date {
  return new Date(`${iso}T10:00:00Z`);
}

describe("computeTearMl", () => {
  it("crece con la intensidad a igual duración", () => {
    const suave = computeTearMl(1, 30);
    const fuerte = computeTearMl(10, 30);
    assert.ok(fuerte > suave, `${fuerte} debería superar a ${suave}`);
  });

  it("crece con la duración a igual intensidad", () => {
    assert.ok(computeTearMl(5, 60) > computeTearMl(5, 10));
  });

  it("asume la duración por defecto cuando no se indica", () => {
    assert.equal(computeTearMl(5, null), computeTearMl(5, DEFAULT_CRY_MINUTES));
    assert.equal(computeTearMl(5, undefined), computeTearMl(5, DEFAULT_CRY_MINUTES));
  });

  it("aplica la fórmula documentada", () => {
    // (0.6 + 0.14×5) × 20 + 1.5×5 = 1.3 × 20 + 7.5 = 33.5
    assert.equal(computeTearMl(5, 20), 33.5);
  });

  it("recorta duraciones absurdas al máximo", () => {
    assert.equal(computeTearMl(7, 10_000), computeTearMl(7, MAX_CRY_MINUTES));
  });

  it("trata las duraciones no positivas como un minuto", () => {
    assert.equal(computeTearMl(4, 0), computeTearMl(4, 1));
    assert.equal(computeTearMl(4, -30), computeTearMl(4, 1));
  });

  it("devuelve como mucho un decimal", () => {
    for (let i = 1; i <= 10; i++) {
      const ml = computeTearMl(i, 37);
      assert.equal(Math.round(ml * 10) / 10, ml);
    }
  });

  it("mantiene el ritmo de progresión previsto (un lloro típico no dispara el nivel)", () => {
    // Intensidad 5, 15 minutos: ha de ser un aporte modesto frente al primer nivel
    const tipico = computeTearMl(5, 15);
    assert.ok(tipico > 10 && tipico < 40, `un lloro típico dio ${tipico} ml`);
  });
});

describe("levelForMl", () => {
  it("empieza en Llorica Amateur", () => {
    assert.equal(levelForMl(0).name, "Llorica Amateur");
    assert.equal(levelForMl(0).index, 0);
  });

  it("termina en Diluvio Universal y ahí se queda", () => {
    const top = LEVELS[LEVELS.length - 1];
    assert.equal(levelForMl(top.minMl).name, "Diluvio Universal");
    assert.equal(levelForMl(top.minMl * 10).name, "Diluvio Universal");
    assert.equal(levelForMl(top.minMl).nextName, null);
    assert.equal(levelForMl(top.minMl).progress, 1);
  });

  it("sube justo al alcanzar el umbral, no antes", () => {
    for (const level of LEVELS.slice(1)) {
      assert.equal(levelForMl(level.minMl).name, level.name, `${level.minMl} ml`);
      assert.notEqual(levelForMl(level.minMl - 0.1).name, level.name, `${level.minMl - 0.1} ml`);
    }
  });

  it("reporta un progreso entre 0 y 1 hacia el siguiente nivel", () => {
    for (const ml of [0, 60, 119, 350, 1234, 9000, 24_999]) {
      const { progress } = levelForMl(ml);
      assert.ok(progress >= 0 && progress <= 1, `progreso ${progress} para ${ml} ml`);
    }
    // Justo a mitad de camino entre 0 y 120
    assert.equal(levelForMl(60).progress, 0.5);
  });

  it("los umbrales son estrictamente crecientes", () => {
    for (let i = 1; i < LEVELS.length; i++) {
      assert.ok(LEVELS[i].minMl > LEVELS[i - 1].minMl);
    }
  });
});

describe("computeStreaks", () => {
  const created = day("2026-01-01");

  it("cuenta como sequía los días desde el registro si nunca ha llorado", () => {
    const s = computeStreaks([], created, day("2026-01-11"));
    assert.equal(s.dryCurrent, 10);
    assert.equal(s.monsoonCurrent, 0);
    assert.equal(s.monsoonBest, 0);
  });

  it("cuenta el monzón de días consecutivos llorando", () => {
    const s = computeStreaks(
      [day("2026-01-05"), day("2026-01-06"), day("2026-01-07")],
      created,
      day("2026-01-07"),
    );
    assert.equal(s.monsoonCurrent, 3);
    assert.equal(s.monsoonBest, 3);
    assert.equal(s.dryCurrent, 0);
  });

  it("no cuenta dos veces varios lloros del mismo día", () => {
    const s = computeStreaks(
      [new Date("2026-01-05T09:00:00Z"), new Date("2026-01-05T21:00:00Z")],
      created,
      day("2026-01-05"),
    );
    assert.equal(s.monsoonCurrent, 1);
    assert.equal(s.monsoonBest, 1);
  });

  it("mantiene viva la racha si lloró ayer pero hoy aún no", () => {
    const s = computeStreaks(
      [day("2026-01-05"), day("2026-01-06")],
      created,
      day("2026-01-07"),
    );
    assert.equal(s.monsoonCurrent, 2);
  });

  it("rompe el monzón cuando pasan dos días sin llorar", () => {
    const s = computeStreaks([day("2026-01-05")], created, day("2026-01-08"));
    assert.equal(s.monsoonCurrent, 0);
    assert.equal(s.dryCurrent, 2); // 6 y 7 completos; el 8 aún va
  });

  it("recuerda el mejor monzón aunque ya no esté activo", () => {
    const s = computeStreaks(
      [day("2026-02-01"), day("2026-02-02"), day("2026-02-03"), day("2026-03-01")],
      created,
      day("2026-03-01"),
    );
    assert.equal(s.monsoonBest, 3);
    assert.equal(s.monsoonCurrent, 1);
  });

  it("recuerda la sequía más larga entre lloros", () => {
    const s = computeStreaks(
      [day("2026-01-02"), day("2026-01-20")],
      created,
      day("2026-01-20"),
    );
    assert.equal(s.dryBest, 17);
    assert.equal(s.dryCurrent, 0);
  });

  it("nunca devuelve rachas negativas", () => {
    const s = computeStreaks([day("2026-01-05")], day("2026-01-05"), day("2026-01-05"));
    for (const [k, v] of Object.entries(s)) {
      assert.ok(v >= 0, `${k} salió ${v}`);
    }
  });
});

describe("madridDayKey", () => {
  it("devuelve el día en formato YYYY-MM-DD", () => {
    assert.match(madridDayKey(new Date("2026-06-15T12:00:00Z")), /^\d{4}-\d{2}-\d{2}$/);
  });

  it("usa la hora española, no la UTC", () => {
    // 23:30 UTC en verano ya es el día siguiente en Madrid (UTC+2)
    assert.equal(madridDayKey(new Date("2026-06-15T23:30:00Z")), "2026-06-16");
    // En invierno (UTC+1) también
    assert.equal(madridDayKey(new Date("2026-01-15T23:30:00Z")), "2026-01-16");
    // Pero a media tarde coinciden
    assert.equal(madridDayKey(new Date("2026-06-15T14:00:00Z")), "2026-06-15");
  });
});
