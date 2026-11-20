export type Position = "bottom-right" | "bottom-left";

export interface WidgetConfig {
  /** URL de la API. Si falta, se usa el backend simulado. */
  apiUrl: string | null;
  position: Position;
  /** El chat empieza abierto. */
  open: boolean;
}

/** Lee la configuración de los atributos de <abi-chat>. */
export function readConfig(element: Element): WidgetConfig {
  const apiUrl = element.getAttribute("api-url")?.trim() || null;
  const position = element.getAttribute("position") === "bottom-left" ? "bottom-left" : "bottom-right";
  const open = element.hasAttribute("open") && element.getAttribute("open") !== "false";
  return { apiUrl, position, open };
}
