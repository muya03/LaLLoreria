import { Router, type IRouter, type Request, type Response } from "express";
import { Readable } from "stream";
import { getAuth } from "@clerk/express";
import {
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from "@workspace/api-zod";
import { createUploadTarget, streamObjectTo, ObjectMissingError, storageKind } from "../lib/storage";

const router: IRouter = Router();

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  next();
}

/**
 * POST /storage/uploads/request-url
 *
 * Devuelve una URL prefirmada para subir un archivo. El cliente envía solo los
 * metadatos (nombre, tamaño, tipo) y luego hace el PUT directamente a la URL.
 */
router.post("/storage/uploads/request-url", requireAuth, async (req: Request, res: Response) => {
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  const { name, size, contentType } = parsed.data;

  if (size > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: `La imagen no puede pesar más de ${MAX_UPLOAD_BYTES / 1024 / 1024} MB` });
    return;
  }
  if (contentType && !ALLOWED_TYPES.includes(contentType.toLowerCase())) {
    res.status(400).json({ error: "Solo se admiten imágenes (JPG, PNG, WebP, GIF, HEIC)" });
    return;
  }

  try {
    const { uploadURL, objectPath } = await createUploadTarget(contentType);
    res.json(
      RequestUploadUrlResponse.parse({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      }),
    );
  } catch (error) {
    req.log.error({ err: error, backend: storageKind() }, "Error generating upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
});

/**
 * GET /storage/public-objects/*
 *
 * Sirve archivos públicos desde PUBLIC_OBJECT_SEARCH_PATHS (solo Replit).
 */
router.get("/storage/public-objects/*filePath", async (req: Request, res: Response) => {
  if (storageKind() === "s3") {
    res.status(404).json({ error: "Public objects are only served by the Replit backend" });
    return;
  }
  try {
    const raw = req.params.filePath;
    const filePath = Array.isArray(raw) ? raw.join("/") : raw;

    const { ObjectStorageService } = await import("../lib/objectStorage");
    const objectStorageService = new ObjectStorageService();
    const file = await objectStorageService.searchPublicObject(filePath);
    if (!file) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    const response = await objectStorageService.downloadObject(file);
    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      Readable.fromWeb(response.body as import("stream/web").ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    req.log.error({ err: error }, "Error serving public object");
    res.status(500).json({ error: "Failed to serve public object" });
  }
});

/**
 * GET /storage/objects/*
 *
 * Sirve las fotos subidas. Requiere sesión: son fotos personales del grupo.
 */
router.get("/storage/objects/*path", requireAuth, async (req: Request, res: Response) => {
  try {
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join("/") : raw;
    await streamObjectTo(`/objects/${wildcardPath}`, res);
  } catch (error) {
    if (error instanceof ObjectMissingError) {
      req.log.warn({ err: error }, "Object not found");
      if (!res.headersSent) res.status(404).json({ error: "Object not found" });
      return;
    }
    req.log.error({ err: error, backend: storageKind() }, "Error serving object");
    if (!res.headersSent) res.status(500).json({ error: "Failed to serve object" });
  }
});

export default router;
