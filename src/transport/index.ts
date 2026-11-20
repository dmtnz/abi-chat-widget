import { HttpTransport } from "./http";
import { MockTransport } from "./mock";
import type { ChatTransport } from "./types";

export * from "./types";

/** Con `api-url` habla con la API real; sin ella, usa el backend simulado. */
export function createTransport(apiUrl: string | null): ChatTransport {
  return apiUrl ? new HttpTransport(apiUrl) : new MockTransport();
}
