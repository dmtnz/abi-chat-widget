import type { HandoffStatus } from "../transport";
import type { ChatMessage } from "./chat-store";

/**
 * Guarda la conversación en sessionStorage: una conversación por pestaña,
 * que sobrevive a las recargas. El contexto lo guarda el backend (RF-05);
 * aquí solo guardamos lo necesario para volver a pintar el chat.
 */

export interface SavedSession {
  sessionId: string;
  messages: ChatMessage[];
  handoff: HandoffStatus | null;
}

const VERSION = 1;

/** Separa la conversación simulada de la real para no mezclarlas. */
export function storageKey(apiUrl: string | null): string {
  return `abi-chat:v${VERSION}:${apiUrl ?? "mock"}`;
}

/** sessionStorage puede no existir o lanzar excepciones (iframes, modo privado…). */
export function getStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadSession(storage: Storage | null, key: string): SavedSession | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedSession;
    if (typeof saved.sessionId !== "string" || !Array.isArray(saved.messages)) return null;
    return {
      sessionId: saved.sessionId,
      handoff: saved.handoff ?? null,
      // Una respuesta que se estaba escribiendo al recargar quedó cortada.
      messages: saved.messages
        .filter((m) => m.status !== "streaming" || m.text !== "")
        .map((m) => (m.status === "streaming" ? { ...m, status: "interrupted" } : m)),
    };
  } catch {
    return null;
  }
}

export function saveSession(storage: Storage | null, key: string, session: SavedSession): void {
  try {
    storage?.setItem(key, JSON.stringify(session));
  } catch {
    // Sin espacio o sin permiso: el chat sigue funcionando sin guardar.
  }
}
