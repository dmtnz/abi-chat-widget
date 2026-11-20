import type { ChatErrorCode } from "../transport";
import { Icon } from "./Icon";

/** Aviso del sistema dentro de la conversación, por ejemplo la derivación (RF-04). */
export function HandoffNotice({ text }: { text: string }) {
  return (
    <div class="notice notice-handoff">
      <Icon name="person" />
      <p>{text}</p>
    </div>
  );
}

const ERROR_TEXT: Record<ChatErrorCode, string> = {
  quota:
    "Kiara está recibiendo muchas consultas en este momento y no puede responderte. Inténtalo de nuevo en unos minutos.",
  network: "No se ha podido conectar con Kiara. Revisa tu conexión e inténtalo de nuevo.",
  server: "Algo ha fallado al preparar la respuesta. Inténtalo de nuevo.",
};

/** Error de la última respuesta (RNF-01). El campo de texto sigue disponible. */
export function ErrorNotice({ code, onRetry }: { code: ChatErrorCode; onRetry: () => void }) {
  return (
    <div class="notice notice-error" role="alert">
      <Icon name="alert" />
      <div>
        <p>{ERROR_TEXT[code]}</p>
        <button type="button" class="retry-button" onClick={onRetry}>
          Reintentar
        </button>
      </div>
    </div>
  );
}
