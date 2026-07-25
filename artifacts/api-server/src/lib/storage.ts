/**
 * Capa de almacenamiento de objetos con dos backends intercambiables:
 *
 *  1. S3 compatible (AWS S3, Cloudflare R2, MinIO, IONOS Object Storage…)
 *     Se activa en cuanto existe S3_BUCKET. Es el camino recomendado en
 *     producción fuera de Replit.
 *
 *  2. Replit Object Storage (sidecar interno), el que ya se usaba. Es el
 *     respaldo automático cuando no hay configuración de S3.
 *
 * Ambos comparten el mismo contrato de rutas — `/objects/<clave>` — así que
 * las fotos ya guardadas siguen resolviéndose sin migrar nada.
 *
 * Variables de entorno para S3:
 *   S3_BUCKET             Nombre del bucket (obligatorio para activar S3)
 *   S3_REGION             Región (por defecto "auto", que va bien para R2)
 *   S3_ENDPOINT           Endpoint personalizado (R2/MinIO/IONOS)
 *   S3_ACCESS_KEY_ID      Credenciales; si se omiten se usa la cadena estándar de AWS
 *   S3_SECRET_ACCESS_KEY
 *   S3_PREFIX             Prefijo opcional dentro del bucket (por defecto "uploads")
 *   S3_FORCE_PATH_STYLE   "true" para MinIO y algunos proveedores compatibles
 */
import { randomUUID } from "crypto";
import { Readable } from "stream";
import type { Response as ExpressResponse } from "express";

export type StorageKind = "s3" | "replit";

export function storageKind(): StorageKind {
  return process.env.S3_BUCKET ? "s3" : "replit";
}

export class ObjectMissingError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectMissingError";
    Object.setPrototypeOf(this, ObjectMissingError.prototype);
  }
}

/* ══════════════════════════════════════════════════════════════
   Backend S3
   ══════════════════════════════════════════════════════════════ */

type S3Module = typeof import("@aws-sdk/client-s3");
let s3ClientPromise: Promise<{ client: InstanceType<S3Module["S3Client"]>; mod: S3Module }> | null = null;

async function getS3() {
  if (!s3ClientPromise) {
    s3ClientPromise = (async () => {
      const mod = await import("@aws-sdk/client-s3");
      const client = new mod.S3Client({
        region: process.env.S3_REGION || "auto",
        ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
        ...(process.env.S3_FORCE_PATH_STYLE === "true" ? { forcePathStyle: true } : {}),
        ...(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? {
              credentials: {
                accessKeyId: process.env.S3_ACCESS_KEY_ID,
                secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
              },
            }
          : {}),
      });
      return { client, mod };
    })();
  }
  return s3ClientPromise;
}

function s3Prefix(): string {
  return (process.env.S3_PREFIX || "uploads").replace(/^\/+|\/+$/g, "");
}

/** Convierte `/objects/<clave>` en la clave real del bucket. */
function keyFromObjectPath(objectPath: string): string {
  const rel = objectPath.replace(/^\/objects\//, "").replace(/^\/+/, "");
  if (!rel || rel.includes("..")) throw new ObjectMissingError();
  return rel;
}

/* ══════════════════════════════════════════════════════════════
   API pública
   ══════════════════════════════════════════════════════════════ */

export interface UploadTarget {
  uploadURL: string;
  objectPath: string;
}

/** Devuelve una URL prefirmada para subir y la ruta con la que guardarlo en la BD. */
export async function createUploadTarget(contentType?: string): Promise<UploadTarget> {
  if (storageKind() === "s3") {
    const { client, mod } = await getS3();
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
    const key = `${s3Prefix()}/${randomUUID()}`;

    const uploadURL = await getSignedUrl(
      client,
      new mod.PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: key,
        ...(contentType ? { ContentType: contentType } : {}),
      }),
      { expiresIn: 900 },
    );

    return { uploadURL, objectPath: `/objects/${key}` };
  }

  const { ObjectStorageService } = await import("./objectStorage");
  const svc = new ObjectStorageService();
  const uploadURL = await svc.getObjectEntityUploadURL();
  return { uploadURL, objectPath: svc.normalizeObjectEntityPath(uploadURL) };
}

/** Escribe el objeto en la respuesta HTTP (streaming, sin cargarlo en memoria). */
export async function streamObjectTo(objectPath: string, res: ExpressResponse, cacheTtlSec = 3600): Promise<void> {
  if (storageKind() === "s3") {
    const { client, mod } = await getS3();
    const key = keyFromObjectPath(objectPath);

    let out;
    try {
      out = await client.send(new mod.GetObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "NoSuchKey" || name === "NotFound") throw new ObjectMissingError();
      throw err;
    }

    res.setHeader("Content-Type", out.ContentType ?? "application/octet-stream");
    res.setHeader("Cache-Control", `private, max-age=${cacheTtlSec}`);
    if (out.ContentLength != null) res.setHeader("Content-Length", String(out.ContentLength));

    const body = out.Body as Readable | undefined;
    if (!body) { res.end(); return; }
    await new Promise<void>((resolve, reject) => {
      body.on("error", reject);
      res.on("finish", () => resolve());
      body.pipe(res);
    });
    return;
  }

  const { ObjectStorageService, ObjectNotFoundError } = await import("./objectStorage");
  const svc = new ObjectStorageService();
  let file;
  try {
    file = await svc.getObjectEntityFile(objectPath);
  } catch (err) {
    if (err instanceof ObjectNotFoundError) throw new ObjectMissingError();
    throw err;
  }
  const response = await svc.downloadObject(file, cacheTtlSec);
  res.status(response.status);
  response.headers.forEach((value, key) => res.setHeader(key, value));
  if (response.body) {
    Readable.fromWeb(response.body as import("stream/web").ReadableStream<Uint8Array>).pipe(res);
  } else {
    res.end();
  }
}
