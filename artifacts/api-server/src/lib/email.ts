/**
 * Envío de correo transaccional.
 *
 * Usa la API HTTP de Resend (https://resend.com) si está configurada. Todo el
 * módulo es tolerante a la falta de configuración: si no hay clave, las
 * llamadas registran un aviso y devuelven `false` en lugar de romper la
 * operación que las invocó (invitar a alguien nunca debe fallar por el correo).
 *
 * Variables de entorno:
 *   RESEND_API_KEY   Clave de API (obligatoria para enviar)
 *   EMAIL_FROM       Remitente, p. ej. "La Llorería <hola@tudominio.com>"
 *   APP_BASE_URL     URL pública de la app, para los enlaces del correo
 */

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  log?: { error: (obj: unknown, msg?: string) => void; warn: (obj: unknown, msg?: string) => void };
}

export function isEmailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export function appBaseUrl(): string {
  return (process.env.APP_BASE_URL ?? "").replace(/\/$/, "");
}

export async function sendEmail(opts: SendEmailOptions): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "La Llorería <onboarding@resend.dev>";

  if (!apiKey) {
    opts.log?.warn({ to: opts.to, subject: opts.subject }, "Email not sent: RESEND_API_KEY is not set");
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        ...(opts.text ? { text: opts.text } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      opts.log?.error({ status: res.status, body, to: opts.to }, "Email provider rejected the message");
      return false;
    }
    return true;
  } catch (err) {
    opts.log?.error({ err, to: opts.to }, "Failed to send email");
    return false;
  }
}

/* ══════════════════════════════════════════════════════════════
   Plantillas
   ══════════════════════════════════════════════════════════════ */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout(title: string, bodyHtml: string, ctaLabel?: string, ctaUrl?: string): string {
  const cta = ctaLabel && ctaUrl
    ? `<p style="margin:28px 0 8px"><a href="${ctaUrl}" style="display:inline-block;background:#7c5cbf;color:#fff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:14px">${escapeHtml(ctaLabel)}</a></p>`
    : "";
  return `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#faf5ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#2e2733">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:24px;padding:32px;box-shadow:0 8px 32px rgba(124,92,191,.12)">
    <p style="font-size:28px;margin:0 0 4px">💧</p>
    <h1 style="font-size:22px;margin:0 0 16px;color:#7c5cbf">${escapeHtml(title)}</h1>
    ${bodyHtml}
    ${cta}
    <p style="margin-top:28px;padding-top:16px;border-top:1px solid #eee;font-size:12px;color:#8a8291">
      La Llorería — un espacio seguro para tus lágrimas.
    </p>
  </div>
</body></html>`;
}

export function groupInviteEmail(opts: { groupName: string; inviterName: string; token: string }) {
  const base = appBaseUrl();
  const url = base ? `${base}/group?invite=${encodeURIComponent(opts.token)}` : "";
  const body = `
    <p style="font-size:15px;line-height:1.6;margin:0">
      <strong>${escapeHtml(opts.inviterName)}</strong> te ha invitado a unirte al grupo
      <strong>${escapeHtml(opts.groupName)}</strong> en La Llorería.
    </p>
    <p style="font-size:15px;line-height:1.6;color:#6b6472">
      Es un espacio para registrar vuestros lloros, compartir perspectivas y apoyaros
      cuando toca desahogarse. Crea tu cuenta con este mismo correo y la invitación
      te estará esperando.
    </p>`;
  return {
    subject: `${opts.inviterName} te invita a ${opts.groupName} en La Llorería 💧`,
    html: layout("Te han invitado a un grupo", body, url ? "Aceptar invitación" : undefined, url || undefined),
    text: `${opts.inviterName} te ha invitado al grupo "${opts.groupName}" en La Llorería.${url ? ` Acepta aquí: ${url}` : ""}`,
  };
}

