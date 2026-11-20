import { formatTime } from "../format";
import { splitIncidentIds } from "../incidents";
import type { ChatMessage } from "../state/chat-store";
import { Avatar } from "./Avatar";
import { IncidentCard } from "./IncidentCard";

/**
 * Burbuja de un mensaje de Kiara o del usuario.
 * El texto se pinta como texto (nunca como HTML) para evitar inyección de código.
 */
export function Message({ message }: { message: ChatMessage }) {
  const isAgent = message.role === "agent";
  const waiting = message.status === "streaming" && message.text === "";

  return (
    <div class={`message-row ${isAgent ? "from-agent" : "from-user"}`}>
      {isAgent && <Avatar />}
      <div class={`bubble ${message.role}`}>
        {waiting ? (
          <span class="typing" role="status" aria-label="Kiara está escribiendo">
            <span />
            <span />
            <span />
          </span>
        ) : (
          <p>
            {splitIncidentIds(message.text).map((part, i) =>
              part.isIncident ? (
                <strong key={i} class="incident-ref">
                  {part.text}
                </strong>
              ) : (
                part.text
              ),
            )}
          </p>
        )}
        {message.incidents.map((id) => (
          <IncidentCard key={id} id={id} />
        ))}
        {message.status === "interrupted" && <span class="interrupted-note">Respuesta interrumpida</span>}
        {!waiting && <time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>}
      </div>
    </div>
  );
}
