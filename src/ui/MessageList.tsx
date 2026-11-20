import { useLayoutEffect, useRef } from "preact/hooks";
import { formatDay } from "../format";
import type { ChatState } from "../state/chat-store";
import { Message } from "./Message";
import { ErrorNotice, HandoffNotice } from "./Notice";
import { Suggestions } from "./Suggestions";

interface MessageListProps {
  state: ChatState;
  onSend: (text: string) => void;
  onRetry: () => void;
}

/** Distancia al final (px) por debajo de la cual seguimos el texto que va llegando. */
const STICK_THRESHOLD = 80;

export function MessageList({ state, onSend, onRetry }: MessageListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  // Si el usuario ha subido para leer, no le movemos el scroll.
  const stickToBottom = useRef(true);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_THRESHOLD;
  };

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [state.messages, state.error, state.pending]);

  const first = state.messages[0];

  return (
    <div class="messages" ref={listRef} onScroll={onScroll}>
      {first && (
        <div class="date-divider">
          <span>{formatDay(first.createdAt)}</span>
        </div>
      )}
      {state.messages.map((message) =>
        message.role === "system" ? (
          <HandoffNotice key={message.id} text={message.text} />
        ) : (
          <Message key={message.id} message={message} />
        ),
      )}
      {state.error && <ErrorNotice code={state.error.code} onRetry={onRetry} />}
      {!state.pending && !state.error && !state.handoff && <Suggestions onPick={onSend} />}
    </div>
  );
}
