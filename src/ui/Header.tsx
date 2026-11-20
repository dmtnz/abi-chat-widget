import type { HandoffStatus } from "../transport";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

const STATUS_TEXT: Record<HandoffStatus | "none", string> = {
  none: "Asistente virtual",
  queued: "Esperando a un operador",
  connected: "Operador conectado",
};

interface HeaderProps {
  handoff: HandoffStatus | null;
  titleId: string;
  onMinimize: () => void;
}

export function Header({ handoff, titleId, onMinimize }: HeaderProps) {
  return (
    <header class="chat-header">
      <Avatar />
      <div class="agent-info">
        <strong id={titleId}>Kiara</strong>
        <span class={handoff ? "status-handoff" : undefined}>{STATUS_TEXT[handoff ?? "none"]}</span>
      </div>
      <div class="secure-label">
        <span class="secure-check" aria-hidden="true">
          ✓
        </span>
        <span class="secure-text">Conexión segura</span>
      </div>
      <button type="button" class="icon-button" aria-label="Minimizar el chat" onClick={onMinimize}>
        <Icon name="chevronDown" />
      </button>
    </header>
  );
}
