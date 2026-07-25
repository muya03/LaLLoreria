import Anthropic from "@anthropic-ai/sdk";

/**
 * Cliente de Anthropic con inicialización perezosa.
 *
 * A propósito NO se valida la configuración al importar el módulo: si lo
 * hiciera, cualquier ruta que importe este paquete impediría arrancar el
 * servidor entero cuando falta la integración. Quien lo use debe comprobar
 * antes `isAnthropicConfigured()` y ofrecer una alternativa.
 */

let cached: Anthropic | null = null;

export function isAnthropicConfigured(): boolean {
  return !!process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY
    && !!process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL;
}

export class AnthropicNotConfiguredError extends Error {
  constructor() {
    super(
      "AI_INTEGRATIONS_ANTHROPIC_BASE_URL y AI_INTEGRATIONS_ANTHROPIC_API_KEY deben estar definidas. " +
      "¿Olvidaste provisionar la integración de Anthropic AI?",
    );
    this.name = "AnthropicNotConfiguredError";
    Object.setPrototypeOf(this, AnthropicNotConfiguredError.prototype);
  }
}

/** Devuelve el cliente, o lanza `AnthropicNotConfiguredError` si falta configuración. */
export function getAnthropicClient(): Anthropic {
  if (!isAnthropicConfigured()) throw new AnthropicNotConfiguredError();
  if (!cached) {
    cached = new Anthropic({
      apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
      baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
    });
  }
  return cached;
}
