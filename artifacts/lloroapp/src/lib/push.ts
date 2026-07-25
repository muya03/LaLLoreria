/** Registro del service worker y gestión de la suscripción Web Push. */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function pushSupported(): boolean {
  return typeof window !== "undefined"
    && "serviceWorker" in navigator
    && "PushManager" in window
    && "Notification" in window;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` });
  } catch {
    return null;
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export async function getExistingSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

export type SubscribeResult =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "denied" | "not-configured" | "error"; message: string };

export async function subscribeToPush(): Promise<SubscribeResult> {
  if (!pushSupported()) {
    return { ok: false, reason: "unsupported", message: "Tu navegador no soporta notificaciones push. En iPhone, primero añade la app a la pantalla de inicio." };
  }

  try {
    const keyRes = await fetch("/api/push/public-key", { credentials: "include" });
    const { publicKey } = await keyRes.json() as { publicKey: string | null };
    if (!publicKey) {
      return { ok: false, reason: "not-configured", message: "El servidor aún no tiene configuradas las claves de notificaciones." };
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, reason: "denied", message: "Has bloqueado las notificaciones. Actívalas en los ajustes del navegador." };
    }

    const reg = (await navigator.serviceWorker.getRegistration(`${BASE}/`)) ?? (await registerServiceWorker());
    if (!reg) return { ok: false, reason: "error", message: "No se pudo preparar el servicio de notificaciones." };
    await navigator.serviceWorker.ready;

    const existing = await reg.pushManager.getSubscription();
    const sub = existing ?? await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(sub.toJSON()),
    });
    if (!res.ok) return { ok: false, reason: "error", message: "No se pudo guardar la suscripción." };

    return { ok: true };
  } catch (err) {
    return { ok: false, reason: "error", message: (err as Error)?.message ?? "Error al activar las notificaciones." };
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  try {
    const sub = await getExistingSubscription();
    if (!sub) return true;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ endpoint }),
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestPush(): Promise<boolean> {
  try {
    const res = await fetch("/api/push/test", { method: "POST", credentials: "include" });
    return res.ok;
  } catch {
    return false;
  }
}
