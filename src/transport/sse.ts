/**
 * Lector de Server-Sent Events (`text/event-stream`) sobre un ReadableStream.
 *
 * Usamos fetch + ReadableStream en vez de EventSource porque EventSource solo
 * hace peticiones GET y aquí hay que enviar el mensaje en el cuerpo (POST).
 *
 * Sigue el formato del estándar: campos `event:` y `data:`, líneas que
 * empiezan por `:` como comentarios, y una línea en blanco para cerrar cada
 * mensaje. Ignora `id:` y `retry:`, que no necesitamos.
 * https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream
 */

export interface SseMessage {
  event: string;
  data: string;
}

export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let eventType = "";
  let dataLines: string[] = [];
  let finished = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

      let start = 0;
      for (let i = 0; i < buffer.length; i++) {
        const char = buffer[i];
        if (char !== "\n" && char !== "\r") continue;
        // Un \r al final del trozo puede ser la mitad de un \r\n: esperamos al siguiente.
        if (char === "\r" && i === buffer.length - 1 && !done) break;

        const line = buffer.slice(start, i);
        if (char === "\r" && buffer[i + 1] === "\n") i++;
        start = i + 1;

        if (line === "") {
          if (dataLines.length > 0) {
            yield { event: eventType || "message", data: dataLines.join("\n") };
          }
          eventType = "";
          dataLines = [];
          continue;
        }
        if (line.startsWith(":")) continue;

        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        let fieldValue = colon === -1 ? "" : line.slice(colon + 1);
        if (fieldValue.startsWith(" ")) fieldValue = fieldValue.slice(1);

        if (field === "event") eventType = fieldValue;
        else if (field === "data") dataLines.push(fieldValue);
      }
      buffer = buffer.slice(start);

      // Si el flujo acaba a mitad de un mensaje, ese mensaje se descarta (como dice el estándar).
      if (done) {
        finished = true;
        return;
      }
    }
  } finally {
    // Si quien lee deja de iterar antes de tiempo, cerramos la conexión.
    if (!finished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
