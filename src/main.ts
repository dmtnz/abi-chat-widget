/**
 * Punto de entrada del widget (dist/abi-chat.js).
 *
 * Uso 1, con el elemento:
 *   <script src="abi-chat.js" defer></script>
 *   <abi-chat api-url="https://…"></abi-chat>
 *
 * Uso 2, solo con el script (crea el elemento al cargar la página):
 *   <script src="abi-chat.js" data-api-url="https://…" defer></script>
 *
 * Atributos del script: data-api-url, data-api-type, data-position, data-open
 * y data-mount="manual" para no crear el elemento automáticamente
 * (útil si la página lo inserta más tarde, por ejemplo en una SPA).
 */
import { AbiChatElement, TAG } from "./element";

// Solo existe mientras se ejecuta un <script> clásico (no en módulos ni en desarrollo).
const script = document.currentScript as HTMLScriptElement | null;

if (!customElements.get(TAG)) customElements.define(TAG, AbiChatElement);

function autoMount(): void {
  if (script?.dataset.mount === "manual" || document.querySelector(TAG)) return;
  const element = document.createElement(TAG);
  const { apiUrl, apiType, position, open } = script?.dataset ?? {};
  if (apiUrl) element.setAttribute("api-url", apiUrl);
  if (apiType) element.setAttribute("api-type", apiType);
  if (position) element.setAttribute("position", position);
  if (open !== undefined) element.setAttribute("open", open);
  document.body.append(element);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", autoMount, { once: true });
} else {
  autoMount();
}

export { AbiChatElement };
