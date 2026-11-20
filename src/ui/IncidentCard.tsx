import { useEffect, useState } from "preact/hooks";
import { Icon } from "./Icon";

/** Número de incidencia destacado, con botón para copiarlo (RF-03). */
export function IncidentCard({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  // El portapapeles solo está disponible en páginas https o localhost.
  const canCopy = typeof navigator !== "undefined" && !!navigator.clipboard;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
    } catch {
      // Si el navegador no deja copiar, el número sigue visible para copiarlo a mano.
    }
  };

  return (
    <div class="incident">
      <div class="incident-body">
        <span class="incident-label">Número de incidencia</span>
        <span class="incident-id">{id}</span>
      </div>
      {canCopy && (
        <button type="button" class="incident-copy" onClick={copy} aria-label={`Copiar el número ${id}`}>
          <Icon name={copied ? "check" : "copy"} />
          <span aria-live="polite">{copied ? "Copiado" : "Copiar"}</span>
        </button>
      )}
    </div>
  );
}
