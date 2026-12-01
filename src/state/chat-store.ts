import { newId } from "../ids";
import { findIncidentIds } from "../incidents";
import { ChatError, type ChatErrorCode, type ChatTransport, type HandoffStatus } from "../transport";

/**
 * Estado de la conversación, independiente de la interfaz.
 *
 * La UI se suscribe con `subscribe` y llama a `send`/`retry`. Toda la lógica
 * del streaming está aquí para poder probarla sin navegador.
 */

export type MessageRole = "agent" | "user" | "system";

export type MessageStatus =
  /** Kiara está escribiendo esta respuesta. */
  | "streaming"
  | "complete"
  /** La respuesta se cortó a medias (error o cancelación). */
  | "interrupted";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  /** Marca de tiempo en ms. */
  createdAt: number;
  status: MessageStatus;
  /** Números de incidencia asociados a este mensaje (RF-03). */
  incidents: string[];
}

export interface ChatState {
  messages: ChatMessage[];
  /** Hay una respuesta en curso: no se puede enviar otro mensaje. */
  pending: boolean;
  /** Estado de la derivación a un operador (RF-04). */
  handoff: HandoffStatus | null;
  /** Último error, si la última respuesta falló (RNF-01). */
  error: { code: ChatErrorCode } | null;
}

export interface ChatStore {
  getState(): ChatState;
  subscribe(listener: () => void): () => void;
  send(text: string): Promise<void>;
  /** Vuelve a pedir la respuesta al último mensaje del usuario. */
  retry(): Promise<void>;
  /** Corta la respuesta en curso, si la hay. */
  cancel(): void;
}

export interface ChatStoreOptions {
  transport: ChatTransport;
  sessionId: string;
  initialMessages?: ChatMessage[];
  initialHandoff?: HandoffStatus | null;
  now?: () => number;
}

export const HANDOFF_NOTICES: Record<HandoffStatus, string> = {
  queued: "We're transferring you to a member of the BABI team. They'll be with you as soon as they're available.",
  connected: "A member of our team has joined the conversation.",
};

export function createChatStore(options: ChatStoreOptions): ChatStore {
  const { transport, sessionId, now = Date.now } = options;
  const listeners = new Set<() => void>();
  let controller: AbortController | null = null;
  let state: ChatState = {
    messages: options.initialMessages ?? [],
    pending: false,
    handoff: options.initialHandoff ?? null,
    error: null,
  };

  function setState(patch: Partial<ChatState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  function updateMessage(id: string, update: (message: ChatMessage) => ChatMessage) {
    setState({ messages: state.messages.map((m) => (m.id === id ? update(m) : m)) });
  }

  function createMessage(role: MessageRole, text: string, status: MessageStatus): ChatMessage {
    return { id: newId(), role, text, createdAt: now(), status, incidents: [] };
  }

  async function requestReply(text: string) {
    const ctrl = new AbortController();
    controller = ctrl;
    const reply = createMessage("agent", "", "streaming");
    setState({ messages: [...state.messages, reply], pending: true, error: null });

    try {
      for await (const event of transport.send({ sessionId, text }, ctrl.signal)) {
        switch (event.type) {
          case "text":
            updateMessage(reply.id, (m) => ({ ...m, text: m.text + event.delta }));
            break;
          case "incident":
            updateMessage(reply.id, (m) => ({ ...m, incidents: unique([...m.incidents, event.id]) }));
            break;
          case "handoff":
            if (state.handoff !== event.status) {
              setState({
                handoff: event.status,
                messages: [...state.messages, createMessage("system", HANDOFF_NOTICES[event.status], "complete")],
              });
            }
            break;
          case "done":
            break;
        }
      }
      // Por si el backend solo manda el número dentro del texto.
      updateMessage(reply.id, (m) => ({
        ...m,
        status: "complete",
        incidents: unique([...m.incidents, ...findIncidentIds(m.text)]),
      }));
      setState({ pending: false });
    } catch (error) {
      // Si la respuesta falla sin haber escrito nada, quitamos la burbuja vacía.
      const partial = state.messages.find((m) => m.id === reply.id);
      setState({
        messages: partial?.text
          ? state.messages.map((m) => (m.id === reply.id ? { ...m, status: "interrupted" } : m))
          : state.messages.filter((m) => m.id !== reply.id),
        pending: false,
        error: ctrl.signal.aborted ? null : { code: error instanceof ChatError ? error.code : "server" },
      });
    } finally {
      if (controller === ctrl) controller = null;
    }
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async send(rawText) {
      const text = rawText.trim();
      if (!text || state.pending) return;
      setState({ messages: [...state.messages, createMessage("user", text, "complete")] });
      await requestReply(text);
    },

    async retry() {
      if (state.pending) return;
      const lastUser = [...state.messages].reverse().find((m) => m.role === "user");
      if (lastUser) await requestReply(lastUser.text);
    },

    cancel() {
      controller?.abort();
    },
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
