import type { ApiType } from "../config";
import { AdkTransport } from "./adk";
import { HttpTransport } from "./http";
import { MockTransport } from "./mock";
import type { ChatTransport } from "./types";

export * from "./types";

/**
 * Sin `api-url`, el backend simulado. Con ella, el servidor de ADK (por
 * defecto) o nuestra propuesta de contrato si `api-type="abi"`.
 */
export function createTransport(apiUrl: string | null, apiType: ApiType = "adk"): ChatTransport {
  if (!apiUrl) return new MockTransport();
  return apiType === "abi" ? new HttpTransport(apiUrl) : new AdkTransport(apiUrl);
}
