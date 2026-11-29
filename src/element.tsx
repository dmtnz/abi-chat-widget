import { render } from "preact";
import { readConfig } from "./config";
import { injectFonts } from "./fonts";
import { newId } from "./ids";
import { createChatStore, type ChatMessage } from "./state/chat-store";
import { getStorage, loadSession, saveSession, storageKey } from "./state/session";
import { createTransport } from "./transport";
import styles from "./ui/styles.css?inline";
import { Widget } from "./ui/Widget";

export const TAG = "abi-chat";

const GREETING =
  "Hola, soy Kiara, la asistente virtual de BABI. Puedo resolver tus dudas, registrar una incidencia o ponerte en contacto con una persona del equipo. ¿En qué puedo ayudarte?";

/**
 * <abi-chat>: el widget como Web Component.
 *
 * Todo se pinta dentro de un Shadow DOM para que los estilos de la página y
 * los del widget no se mezclen. Atributos (se leen al insertarlo en la página):
 *   api-url   URL de la API. Sin ella se usa el backend simulado.
 *   api-type  adk (por defecto, servidor de ADK) o abi (nuestro contrato).
 *   position  bottom-right (por defecto) o bottom-left.
 *   open      el chat empieza abierto.
 */
export class AbiChatElement extends HTMLElement {
  private teardown: (() => void) | null = null;

  connectedCallback(): void {
    if (this.teardown) return;
    injectFonts(document);

    // "open" para poder inspeccionarlo y probarlo; "closed" no aporta seguridad real.
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = styles;
    const mountPoint = document.createElement("div");
    shadow.replaceChildren(style, mountPoint);

    const config = readConfig(this);
    const storage = getStorage();
    const key = storageKey(config.apiUrl);
    const saved = loadSession(storage, key);
    const sessionId = saved?.sessionId ?? newId();

    const store = createChatStore({
      transport: createTransport(config.apiUrl, config.apiType),
      sessionId,
      initialMessages: saved?.messages.length ? saved.messages : [greeting()],
      initialHandoff: saved?.handoff ?? null,
    });

    // Guardamos al terminar cada respuesta, no en cada fragmento.
    const unsubscribe = store.subscribe(() => {
      const state = store.getState();
      if (!state.pending) saveSession(storage, key, { sessionId, messages: state.messages, handoff: state.handoff });
    });

    render(<Widget store={store} position={config.position} initiallyOpen={config.open} />, mountPoint);

    this.teardown = () => {
      unsubscribe();
      store.cancel();
      render(null, mountPoint);
      shadow.replaceChildren();
    };
  }

  disconnectedCallback(): void {
    this.teardown?.();
    this.teardown = null;
  }
}

function greeting(): ChatMessage {
  return { id: newId(), role: "agent", text: GREETING, createdAt: Date.now(), status: "complete", incidents: [] };
}
