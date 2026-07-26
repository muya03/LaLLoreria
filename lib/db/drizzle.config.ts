import { defineConfig } from "drizzle-kit";
import fs from "fs";
import path from "path";

/**
 * Carga el `.env` de la raíz del repo si DATABASE_URL no viene ya del entorno.
 *
 * `pnpm run db:push` se ejecuta como un proceso aparte que no hereda el .env,
 * así que sin esto había que acordarse de hacer `source .env` antes. Lo que ya
 * esté definido en el entorno tiene prioridad (producción, CI, Replit…).
 */
function loadRootEnv(): void {
  if (process.env.DATABASE_URL) return;

  const envPath = path.resolve(__dirname, "..", "..", ".env");
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;

    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = value;
  }
}

loadRootEnv();

if (!process.env.DATABASE_URL) {
  throw new Error(
    "Falta DATABASE_URL.\n" +
    "  • En local: copia .env.example a .env (cp .env.example .env) y arranca la base de datos (docker compose up -d).\n" +
    "  • En un servidor: define DATABASE_URL en el entorno o en el .env de la raíz del proyecto.",
  );
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});
