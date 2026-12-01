import { parseSse } from "./sse";
import { ChatError, type ChatEvent, type ChatRequest, type ChatTransport } from "./types";

/**
 * Transporte contra el servidor que trae ADK (`adk api_server`), con los
 * agentes del repo `kiara`.
 *
 *   POST {apiUrl}/run_sse
 *   { "appName": "kiara", "userId": "widget", "sessionId": "…",
 *     "newMessage": { "role": "user", "parts": [{ "text": "…" }] },
 *     "streaming": true }
 *   → 200 text/event-stream, con una línea `data: {evento de ADK}` por evento
 *
 * El servidor tiene que crear las sesiones automáticamente (el widget no
 * crea la sesión antes de hablar) y permitir el origen de la página (CORS).
 * Así lo hace `kiara.server`, y también `adk api_server` con
 * `--auto_create_session` y `--allow_origins`. Comprobado con ADK 2.15.
 *
 * La derivación a una persona (RF-04) se detecta cuando el agente de
 * derivación usa la herramienta `request_handoff` y esta responde «queued».
 */

/** Nombre de la app de ADK: la carpeta `src/kiara` del repo de Kyrylo. */
const APP_NAME = "kiara";
/** El widget no tiene cuentas de usuario: todas las sesiones son del mismo usuario. */
const USER_ID = "widget";

/**
 * Errores de cuota de Gemini (RNF-01). ADK los manda como `_ResourceExhaustedError`
 * con el texto de Google («429 RESOURCE_EXHAUSTED… You exceeded your current quota»).
 */
const QUOTA_ERROR = /\b429\b|RESOURCE_?EXHAUSTED|quota/i;

/** Herramienta del agente de derivación que mete la conversación en la cola de operadores. */
const HANDOFF_TOOL = "request_handoff";

export class AdkTransport implements ChatTransport {
  private readonly endpoint: string;

  constructor(
    apiUrl: string,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args),
  ) {
    this.endpoint = `${apiUrl.replace(/\/+$/, "")}/run_sse`;
  }

  async *send({ sessionId, text }: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatEvent> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          appName: APP_NAME,
          userId: USER_ID,
          sessionId,
          newMessage: { role: "user", parts: [{ text }] },
          streaming: true,
        }),
        signal,
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ChatError("network", "No se ha podido conectar con el servidor de ADK");
    }

    if (response.status === 429) throw new ChatError("quota", "Cuota agotada (429)");
    if (!response.ok || !response.body) {
      throw new ChatError("server", `Respuesta inesperada del servidor de ADK (${response.status})`);
    }

    const assembler = new TextAssembler();
    try {
      for await (const message of parseSse(response.body)) {
        const event = parseEvent(message.data);
        const delta = assembler.read(event);
        if (delta) yield { type: "text", delta };
        if (isQueuedHandoff(event)) yield { type: "handoff", status: "queued" };
      }
    } catch (error) {
      if (signal.aborted || error instanceof ChatError) throw error;
      throw new ChatError("network", "Se ha cortado la conexión con el servidor de ADK");
    }
    // ADK no manda un evento de fin: la respuesta termina cuando cierra el stream.
    yield { type: "done" };
  }
}

/** Lo que nos interesa de un evento de ADK. Todo es opcional: se comprueba al leerlo. */
interface AdkEvent {
  author?: unknown;
  partial?: unknown;
  content?: { parts?: unknown } | null;
  errorCode?: unknown;
  errorMessage?: unknown;
  /** Error final que añade el servidor cuando falla la ejecución. */
  error?: unknown;
}

/**
 * Convierte los eventos de ADK en el texto que se va mostrando.
 *
 * Con streaming, cada agente manda primero su respuesta a trozos
 * (`partial: true`) y después un evento con el texto completo. El completo ya
 * se ha mostrado, así que se ignora. Solo se usa si no hubo trozos (por
 * ejemplo, si el modelo no hace streaming).
 *
 * Los eventos sin texto (transferencias entre agentes, llamadas a
 * herramientas) y los «pensamientos» del modelo no se muestran.
 */
class TextAssembler {
  /** Ya han llegado trozos del mensaje en curso. */
  private streamed = false;
  private lastAuthor: unknown = undefined;
  private lastChar = "";

  read(event: AdkEvent): string {
    if (typeof event.error === "string") throw toChatError(event.error);
    if (event.errorCode != null || event.errorMessage != null) {
      throw toChatError(`${String(event.errorCode ?? "")} ${String(event.errorMessage ?? "")}`);
    }

    const text = visibleText(event);
    if (event.partial === true) {
      if (!text) return "";
      this.streamed = true;
      return this.append(text, event.author);
    }

    const alreadyShown = this.streamed;
    this.streamed = false;
    return text && !alreadyShown ? this.append(text, event.author) : "";
  }

  /** Si responden dos agentes seguidos, separa sus textos con una línea en blanco. */
  private append(text: string, author: unknown): string {
    const separator = this.lastChar && author !== this.lastAuthor && !/\s/.test(this.lastChar) ? "\n\n" : "";
    this.lastAuthor = author;
    this.lastChar = text.slice(-1);
    return separator + text;
  }
}

function visibleText(event: AdkEvent): string {
  const parts = event.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((part): part is { text: string } => typeof part?.text === "string" && part.thought !== true)
    .map((part) => part.text)
    .join("");
}

/** El agente de derivación ha metido la conversación en la cola de operadores. */
function isQueuedHandoff(event: AdkEvent): boolean {
  const parts = event.content?.parts;
  if (!Array.isArray(parts)) return false;
  return parts.some(
    (part) => part?.functionResponse?.name === HANDOFF_TOOL && part.functionResponse.response?.status === "queued",
  );
}

function toChatError(detail: string): ChatError {
  return new ChatError(QUOTA_ERROR.test(detail) ? "quota" : "server", `Error de ADK: ${detail.trim()}`);
}

function parseEvent(data: string): AdkEvent {
  try {
    const value: unknown = JSON.parse(data);
    if (value && typeof value === "object") return value as AdkEvent;
  } catch {
    // Se trata abajo.
  }
  throw new ChatError("server", "El servidor de ADK ha enviado datos mal formados");
}
