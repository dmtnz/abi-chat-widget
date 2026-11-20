import { parseSse } from "./sse";
import {
  ChatError,
  type ChatEvent,
  type ChatRequest,
  type ChatTransport,
  type HandoffStatus,
} from "./types";

/**
 * Transporte contra la API real.
 *
 * PROVISIONAL: sigue el contrato que proponemos a Kyrylo, todavía sin
 * acordar. Si la API final cambia, solo hay que tocar este archivo.
 *
 *   POST {apiUrl}   { "session_id": "…", "message": "…" }
 *   → 200 text/event-stream
 *       event: text      data: {"delta": "…"}
 *       event: incident  data: {"id": "INC-000123"}
 *       event: handoff   data: {"status": "queued" | "connected"}
 *       event: error     data: {"code": "quota" | "server"}
 *       event: done      data: {}
 *   → 429 si se ha agotado la cuota antes de empezar
 */
export class HttpTransport implements ChatTransport {
  constructor(
    private readonly apiUrl: string,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args),
  ) {}

  async *send({ sessionId, text }: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatEvent> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ session_id: sessionId, message: text }),
        signal,
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ChatError("network", "No se ha podido conectar con el servidor");
    }

    if (response.status === 429) throw new ChatError("quota", "Cuota agotada (429)");
    if (!response.ok || !response.body) {
      throw new ChatError("server", `Respuesta inesperada del servidor (${response.status})`);
    }

    try {
      for await (const message of parseSse(response.body)) {
        const event = toChatEvent(message.event, message.data);
        if (event === null) continue;
        yield event;
        if (event.type === "done") return;
      }
    } catch (error) {
      if (signal.aborted || error instanceof ChatError) throw error;
      throw new ChatError("network", "Se ha cortado la conexión con el servidor");
    }
    // Si el servidor cierra sin enviar "done", damos la respuesta por terminada.
  }
}

/** Traduce un mensaje SSE a un ChatEvent. Devuelve null si hay que ignorarlo. */
function toChatEvent(event: string, data: string): ChatEvent | null {
  switch (event) {
    case "text": {
      const { delta } = parseJson(data);
      return typeof delta === "string" ? { type: "text", delta } : null;
    }
    case "incident": {
      const { id } = parseJson(data);
      return typeof id === "string" ? { type: "incident", id } : null;
    }
    case "handoff": {
      const { status } = parseJson(data);
      return status === "queued" || status === "connected"
        ? { type: "handoff", status: status as HandoffStatus }
        : null;
    }
    case "error": {
      const { code } = parseJson(data);
      throw new ChatError(code === "quota" ? "quota" : "server", `Error del servidor: ${String(code)}`);
    }
    case "done":
      return { type: "done" };
    default:
      // Eventos desconocidos: se ignoran para que el backend pueda añadir otros.
      return null;
  }
}

function parseJson(data: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(data);
    if (value && typeof value === "object") return value as Record<string, unknown>;
  } catch {
    // Se trata abajo.
  }
  throw new ChatError("server", "El servidor ha enviado datos mal formados");
}
