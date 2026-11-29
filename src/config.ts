export type Position = "bottom-right" | "bottom-left";

/**
 * Con qué servidor habla el widget cuando hay `api-url`:
 *   adk  el servidor que trae ADK (`adk api_server`), con los agentes de kiara.
 *   abi  nuestra propuesta de contrato (http.ts), para una API propia futura.
 */
export type ApiType = "adk" | "abi";

export interface WidgetConfig {
  /** URL de la API. Si falta, se usa el backend simulado. */
  apiUrl: string | null;
  apiType: ApiType;
  position: Position;
  /** El chat empieza abierto. */
  open: boolean;
}

/** Lee la configuración de los atributos de <abi-chat>. */
export function readConfig(element: Element): WidgetConfig {
  const apiUrl = element.getAttribute("api-url")?.trim() || null;
  const apiType = element.getAttribute("api-type")?.trim().toLowerCase() === "abi" ? "abi" : "adk";
  const position = element.getAttribute("position") === "bottom-left" ? "bottom-left" : "bottom-right";
  const open = element.hasAttribute("open") && element.getAttribute("open") !== "false";
  return { apiUrl, apiType, position, open };
}
