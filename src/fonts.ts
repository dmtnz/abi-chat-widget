const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Manrope:wght@600;700&display=swap";
const LINK_ID = "abi-chat-fonts";

/**
 * Carga las fuentes del diseño (DM Sans y Manrope).
 *
 * Las reglas @font-face no funcionan de forma fiable dentro de un Shadow DOM,
 * así que se declaran en el <head> de la página. Solo añaden las fuentes: no
 * cambian ningún estilo de la página. Si no cargan, se usa system-ui.
 */
export function injectFonts(doc: Document): void {
  if (doc.getElementById(LINK_ID)) return;
  const link = doc.createElement("link");
  link.id = LINK_ID;
  link.rel = "stylesheet";
  link.href = FONTS_URL;
  doc.head.append(link);
}
