/** Formato de número de incidencia acordado en el acta: INC-000123. */
const INCIDENT_PATTERN = /\bINC-\d{6}\b/g;

/** Busca números de incidencia en un texto, sin repetir. */
export function findIncidentIds(text: string): string[] {
  return [...new Set(text.match(INCIDENT_PATTERN) ?? [])];
}

/** Separa un texto en trozos de texto normal y números de incidencia. */
export function splitIncidentIds(text: string): { text: string; isIncident: boolean }[] {
  return text
    .split(/(\bINC-\d{6}\b)/)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, isIncident: /^INC-\d{6}$/.test(part) }));
}

export function formatIncidentId(n: number): string {
  return `INC-${String(n).padStart(6, "0")}`;
}
