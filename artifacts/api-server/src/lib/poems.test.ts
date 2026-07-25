import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fallbackPoem } from "./poems";

const CRY_TYPES = [
  "Tristeza", "Estrés", "Felicidad", "Nostalgia",
  "Frustración", "Película/Arte", "Cortando cebolla",
];

describe("fallbackPoem", () => {
  it("siempre devuelve un poema con varios versos", () => {
    for (let intensity = 1; intensity <= 10; intensity++) {
      const poem = fallbackPoem({ intensity, seed: intensity });
      assert.ok(poem.trim().length > 0, `intensidad ${intensity} devolvió vacío`);
      assert.ok(poem.includes("\n"), `intensidad ${intensity} no tiene versos`);
    }
  });

  it("funciona con cualquier tipo de lloro, conocido o no", () => {
    for (const cryType of [...CRY_TYPES, "Un tipo inventado", null, undefined]) {
      const poem = fallbackPoem({ intensity: 5, cryType, seed: 0 });
      assert.ok(poem.trim().length > 0, `falló con cryType=${String(cryType)}`);
    }
  });

  it("cierra con un mensaje acorde a la intensidad", () => {
    assert.ok(fallbackPoem({ intensity: 10, seed: 0 }).includes("valiente"));
    assert.ok(fallbackPoem({ intensity: 6, seed: 0 }).includes("Respira hondo"));
    assert.ok(fallbackPoem({ intensity: 1, seed: 0 }).includes("Descansa"));
  });

  it("es determinista: la misma semilla da el mismo poema", () => {
    const a = fallbackPoem({ intensity: 5, cryType: "Tristeza", seed: 42 });
    const b = fallbackPoem({ intensity: 5, cryType: "Tristeza", seed: 42 });
    assert.equal(a, b);
  });

  it("varía el poema al cambiar la semilla", () => {
    const variantes = new Set(
      Array.from({ length: 20 }, (_, i) => fallbackPoem({ intensity: 5, seed: i })),
    );
    assert.ok(variantes.size > 1, "el repertorio general no rota");
  });

  it("usa el repertorio propio de cada tipo de lloro", () => {
    // El poema de cebolla debería mencionar la cebolla o la cocina
    const cebolla = Array.from({ length: 10 }, (_, i) =>
      fallbackPoem({ intensity: 3, cryType: "Cortando cebolla", seed: i }));
    assert.ok(
      cebolla.every(p => /cebolla|cocina/i.test(p)),
      "el repertorio de cebolla no es específico",
    );
  });

  it("no deja marcadores de plantilla sin sustituir", () => {
    for (const cryType of CRY_TYPES) {
      for (let seed = 0; seed < 5; seed++) {
        const poem = fallbackPoem({ intensity: 7, cryType, seed });
        assert.ok(!poem.includes("${"), `plantilla sin resolver en ${cryType}`);
        assert.ok(!poem.includes("undefined"), `"undefined" colado en ${cryType}`);
      }
    }
  });
});
