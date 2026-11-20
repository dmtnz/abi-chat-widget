/**
 * Avatar de Kiara (robot con punto verde de «en línea»), portado del prototipo.
 * Es decorativo: el nombre ya aparece en texto o en la etiqueta del botón.
 */
export function Avatar({ size = "small" }: { size?: "small" | "large" }) {
  return (
    <div class={`avatar avatar-${size}`} aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="32" fill="#E2ECFF" />
        <circle cx="32" cy="11" r="3" fill="#4D79D8" />
        <path d="M32 14v5" stroke="#4D79D8" stroke-width="2.5" stroke-linecap="round" />
        <rect x="13" y="18" width="38" height="34" rx="13" fill="#F9FBFF" stroke="#7196E5" stroke-width="2.5" />
        <rect x="19" y="25" width="26" height="17" rx="8.5" fill="#D7E5FF" />
        <circle cx="26" cy="33.5" r="2.5" fill="#355FB5" />
        <circle cx="38" cy="33.5" r="2.5" fill="#355FB5" />
        <path d="M27 46h10" stroke="#7196E5" stroke-width="2.2" stroke-linecap="round" />
        <path d="M11 31h3M50 31h3" stroke="#4D79D8" stroke-width="3" stroke-linecap="round" />
        <circle cx="50" cy="16" r="4" fill="#A9C4FA" />
        <path d="M50 13.8v4.4M47.8 16h4.4" stroke="#355FB5" stroke-width="1.2" stroke-linecap="round" />
      </svg>
      <span class="online-dot" />
    </div>
  );
}
