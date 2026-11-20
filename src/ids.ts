/**
 * Genera un identificador único. `crypto.randomUUID` solo existe en contextos
 * seguros (https o localhost), así que hay alternativa para el resto.
 */
export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
