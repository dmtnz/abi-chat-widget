/** Hora en formato 10:24. */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

/** Texto del separador de día: «Today», «Yesterday» o la fecha (p. ej. «18 November»). */
export function formatDay(timestamp: number, now: number = Date.now()): string {
  const day = startOfDay(timestamp);
  const today = startOfDay(now);
  if (day === today) return "Today";
  if (day === startOfDay(today - 1)) return "Yesterday";
  return new Date(timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
