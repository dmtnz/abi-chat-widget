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
  quota: "Kiara is getting a lot of requests right now and can't reply. Please try again in a few minutes.",
  network: "Couldn't connect to Kiara. Check your connection and try again.",
  server: "Something went wrong while preparing the reply. Please try again.",
};

/** Error de la última respuesta (RNF-01). El campo de texto sigue disponible. */
export function ErrorNotice({ code, onRetry }: { code: ChatErrorCode; onRetry: () => void }) {
  return (
    <div class="notice notice-error" role="alert">
      <Icon name="alert" />
      <div>
        <p>{ERROR_TEXT[code]}</p>
        <button type="button" class="retry-button" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}
