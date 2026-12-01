import { useEffect, useRef, useState } from "preact/hooks";
import type { Position } from "../config";
import type { ChatState, ChatStore } from "../state/chat-store";
import { useChatState } from "../state/use-chat-state";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { Header } from "./Header";
import { MessageList } from "./MessageList";

interface WidgetProps {
  store: ChatStore;
  position: Position;
  initiallyOpen: boolean;
}

const TITLE_ID = "abi-chat-title";

/** Botón flotante y ventanilla de chat. */
export function Widget({ store, position, initiallyOpen }: WidgetProps) {
  const state = useChatState(store);
  const [open, setOpen] = useState(initiallyOpen);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Solo movemos el foco si el usuario ha abierto o cerrado el chat, no al cargar la página.
  const toggledByUser = useRef(false);

  useEffect(() => {
    if (!toggledByUser.current) return;
    (open ? inputRef : launcherRef).current?.focus();
  }, [open]);

  const toggle = (next: boolean) => {
    toggledByUser.current = true;
    setOpen(next);
  };

  const send = (text: string) => void store.send(text);

  return (
    <div class="root" lang="en" data-position={position}>
      {open ? (
        <section
          class="panel"
          role="dialog"
          aria-labelledby={TITLE_ID}
          onKeyDown={(event) => {
            if (event.key === "Escape") toggle(false);
          }}
        >
          <Header handoff={state.handoff} titleId={TITLE_ID} onMinimize={() => toggle(false)} />
          <MessageList state={state} onSend={send} onRetry={() => void store.retry()} />
          <Composer pending={state.pending} onSend={send} inputRef={inputRef} />
        </section>
      ) : (
        <button type="button" class="launcher" ref={launcherRef} aria-label="Open chat with Kiara" onClick={() => toggle(true)}>
          <Avatar size="large" />
        </button>
      )}
      {/* Anuncia cada respuesta cuando termina, no fragmento a fragmento. */}
      <div class="sr-only" aria-live="polite">
        {lastAnnouncement(state)}
      </div>
    </div>
  );
}

function lastAnnouncement(state: ChatState): string {
  const last = state.messages[state.messages.length - 1];
  if (!last || last.role === "user" || last.status !== "complete") return "";
  return last.role === "agent" ? `Kiara: ${last.text}` : last.text;
}
