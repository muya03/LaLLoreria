/**
 * Web Push (notificaciones del sistema, incluso con la app cerrada).
 *
 * Requiere un par de claves VAPID. Para generarlas una sola vez:
 *   npx web-push generate-vapid-keys
 *
 * Variables de entorno:
 *   VAPID_PUBLIC_KEY   Clave pública (también la usa el frontend)
 *   VAPID_PRIVATE_KEY  Clave privada
 *   VAPID_SUBJECT      mailto: o URL de contacto (por defecto mailto:hola@lalloreria.app)
 *
 * Sin claves configuradas, todo el módulo queda inactivo: la campanita in-app
 * sigue funcionando y los envíos de push simplemente no ocurren.
 */
import webpush from "web-push";
import { db, pushSubscriptionsTable, usersTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";

let configured: boolean | null = null;

export function isPushConfigured(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT ?? "mailto:hola@lalloreria.app",
      publicKey,
      privateKey,
    );
    configured = true;
  } catch {
    configured = false;
  }
  return configured;
}

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/**
 * Envía una notificación a todos los dispositivos de un usuario.
 * Las suscripciones caducadas (404/410) se eliminan automáticamente.
 */
export async function sendPushToUser(
  userId: number,
  payload: PushPayload,
  log?: { error: (obj: unknown, msg?: string) => void },
): Promise<number> {
  if (!isPushConfigured()) return 0;

  try {
    const subs = await db.select().from(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.userId, userId));
    if (subs.length === 0) return 0;

    const body = JSON.stringify(payload);
    const stale: number[] = [];
    let sent = 0;

    await Promise.all(subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
          { TTL: 86_400 },
        );
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) stale.push(sub.id);
        else log?.error({ err, userId }, "Web push delivery failed");
      }
    }));

    if (stale.length > 0) {
      await db.delete(pushSubscriptionsTable).where(inArray(pushSubscriptionsTable.id, stale));
    }
    return sent;
  } catch (err) {
    log?.error({ err, userId }, "sendPushToUser failed");
    return 0;
  }
}

/* ══════════════════════════════════════════════════════════════
   Texto de cada tipo de notificación (espejo del frontend)
   ══════════════════════════════════════════════════════════════ */

const REACTION_LABELS: Record<string, string> = {
  panuelo: "te ha mandado un pañuelo 🤧",
  abrazo: "te ha mandado un abrazo 🫂",
  yotambien: "ha dicho «yo también» a tu lloro 💧",
  panuelo_seda: "te ha enviado un pañuelo de seda 🎀",
  panuelo_oro: "te ha enviado un pañuelo de oro 👑",
};

export function pushPayloadFor(
  type: string,
  actorName: string,
  meta: Record<string, unknown>,
  cryId: number | null,
): PushPayload | null {
  const cryUrl = cryId != null ? `/cry/${cryId}` : undefined;
  switch (type) {
    case "cry_photo_added":
      return { title: "📷 Nueva foto", body: `${actorName} ha añadido una foto a vuestro lloro compartido`, url: cryUrl, tag: `cry-${cryId}` };
    case "collaborator_photo_added":
      return { title: "📷 Nueva foto", body: `${actorName} ha añadido su foto a vuestro lloro compartido`, url: cryUrl, tag: `cry-${cryId}` };
    case "collab_invited":
      return { title: "👥 Lloro compartido", body: `${actorName} te ha invitado a un lloro colaborativo — añade tu perspectiva`, url: cryUrl, tag: `cry-${cryId}` };
    case "collab_responded":
      return { title: "💜 Han respondido", body: `${actorName} ha respondido a tu lloro compartido`, url: cryUrl, tag: `cry-${cryId}` };
    case "badge_unlocked":
      return { title: `${String(meta.badgeEmoji ?? "🏅")} Insignia desbloqueada`, body: `Has desbloqueado «${String(meta.badgeName ?? "una nueva insignia")}»`, url: "/profile", tag: "badge" };
    case "reaction_received":
      return { title: "💞 Alguien te apoya", body: `${actorName} ${REACTION_LABELS[String(meta.kind)] ?? "ha reaccionado a tu publicación"}`, url: cryUrl ?? "/feed", tag: `reaction-${cryId ?? "drop"}` };
    case "mystery_guessed":
      return { title: "🕵️ Deducción en tu misterio", body: meta.correct ? `${actorName} ha acertado el motivo real` : `${actorName} lo ha intentado y ha fallado`, url: cryUrl, tag: `mystery-${cryId}` };
    case "group_invite":
      return { title: "💌 Invitación a un grupo", body: `${actorName} te ha invitado a «${String(meta.groupName ?? "un grupo")}»`, url: "/group", tag: "group-invite" };
    default:
      return null;
  }
}

/** Traduce una notificación recién creada a un push y la envía. */
export async function pushForNotification(opts: {
  userId: number;
  actorUserId?: number | null;
  type: string;
  cryId?: number | null;
  meta?: Record<string, unknown>;
  log?: { error: (obj: unknown, msg?: string) => void };
}): Promise<void> {
  if (!isPushConfigured()) return;
  try {
    let actorName = "Alguien";
    if (opts.actorUserId != null) {
      const [actor] = await db.select({ name: usersTable.name })
        .from(usersTable).where(eq(usersTable.id, opts.actorUserId)).limit(1);
      if (actor?.name) actorName = actor.name;
    }
    const payload = pushPayloadFor(opts.type, actorName, opts.meta ?? {}, opts.cryId ?? null);
    if (payload) await sendPushToUser(opts.userId, payload, opts.log);
  } catch (err) {
    opts.log?.error({ err }, "pushForNotification failed");
  }
}
