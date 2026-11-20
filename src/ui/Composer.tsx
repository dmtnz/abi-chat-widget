import type { RefObject } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "./Icon";

interface ComposerProps {
  pending: boolean;
  onSend: (text: string) => void;
  inputRef: RefObject<HTMLInputElement>;
}

/** Campo de texto y botón de enviar. Se puede escribir mientras Kiara responde. */
export function Composer({ pending, onSend, inputRef }: ComposerProps) {
  const [draft, setDraft] = useState("");
  const canSend = !pending && draft.trim() !== "";

  const submit = (event: Event) => {
    event.preventDefault();
    if (!canSend) return;
    onSend(draft);
    setDraft("");
  };

  return (
    <div class="composer-wrap">
      <form class="composer" onSubmit={submit}>
        <input
          ref={inputRef}
          value={draft}
          onInput={(event) => setDraft(event.currentTarget.value)}
          placeholder="Escribe tu mensaje…"
          aria-label="Mensaje para Kiara"
          autocomplete="off"
          maxLength={1000}
        />
        <button class="send-button" type="submit" aria-label="Enviar mensaje" disabled={!canSend}>
          <Icon name="send" />
        </button>
      </form>
      <p class="disclaimer">Kiara puede cometer errores. Verifica la información importante.</p>
    </div>
  );
}
