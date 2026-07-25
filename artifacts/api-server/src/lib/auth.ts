import type { NextFunction, Request, Response } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

/**
 * La Llorería es un espacio privado: todo lo que toca datos del grupo exige
 * sesión. Este middleware se monta sobre los routers de datos en routes/index.ts.
 */
export function requireSession(req: Request, res: Response, next: NextFunction): void {
  const auth = getAuth(req);
  const clerkUserId = auth?.sessionClaims?.userId || auth?.userId;
  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  (req as any).clerkUserId = clerkUserId;
  next();
}

export async function getDbUserByClerkId(clerkId: string) {
  const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  return users[0] ?? null;
}
