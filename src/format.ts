/** Hora en formato 10:24. */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

/** Texto del separador de día: «Hoy», «Ayer» o la fecha (p. ej. «18 de noviembre»). */
export function formatDay(timestamp: number, now: number = Date.now()): string {
  const day = startOfDay(timestamp);
  const today = startOfDay(now);
  if (day === today) return "Hoy";
  if (day === startOfDay(today - 1)) return "Ayer";
  return new Date(timestamp).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
