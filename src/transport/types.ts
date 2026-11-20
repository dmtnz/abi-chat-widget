/**
 * Contrato entre la interfaz y el backend.
 *
 * La interfaz solo conoce estos tipos. Cada implementación (simulada o HTTP)
 * traduce su formato a `ChatEvent`, así se puede cambiar una por otra sin
 * tocar la UI.
 */

export type HandoffStatus = "queued" | "connected";

export type ChatEvent =
  /** Fragmento de la respuesta que se está generando (RNF-02). */
  | { type: "text"; delta: string }
  /** Se ha registrado una incidencia (RF-03). */
  | { type: "incident"; id: string }
  /** La conversación pasa a un operador humano (RF-04). */
  | { type: "handoff"; status: HandoffStatus }
  /** La respuesta ha terminado. */
  | { type: "done" };

export interface ChatRequest {
  /** Identificador de sesión: el backend guarda el contexto (RF-05). */
  sessionId: string;
  text: string;
}

export interface ChatTransport {
  /**
   * Envía un mensaje y devuelve la respuesta como una secuencia de eventos.
   * Si algo falla, lanza un `ChatError`. Si se aborta `signal`, se detiene.
   */
  send(request: ChatRequest, signal: AbortSignal): AsyncIterable<ChatEvent>;
}

export type ChatErrorCode =
  /** Límite de uso de Gemini agotado (RNF-01). */
  | "quota"
  /** No hay conexión con el servidor o se ha cortado. */
  | "network"
  /** El servidor ha fallado o ha respondido algo inesperado. */
  | "server";

export class ChatError extends Error {
  readonly code: ChatErrorCode;

  constructor(code: ChatErrorCode, message: string = code) {
    super(message);
    this.name = "ChatError";
    this.code = code;
  }
}
