import { describe, expect, it } from "vitest";
import { parseSse, type SseMessage } from "../src/transport/sse";
import { streamOf } from "./helpers";

async function parse(chunks: string[]): Promise<SseMessage[]> {
  const result: SseMessage[] = [];
  for await (const message of parseSse(streamOf(chunks))) result.push(message);
  return result;
}

describe("parseSse", () => {
  it("lee mensajes con tipo de evento", async () => {
    const messages = await parse(['event: text\ndata: {"delta":"Hola"}\n\n', "event: done\ndata: {}\n\n"]);

    expect(messages).toEqual([
      { event: "text", data: '{"delta":"Hola"}' },
      { event: "done", data: "{}" },
    ]);
  });

  it("une mensajes partidos entre trozos, incluso a mitad de \\r\\n", async () => {
    const messages = await parse(["event: te", "xt\r", '\ndata: {"delta":', '"a"}\r\n\r', "\n"]);

    expect(messages).toEqual([{ event: "text", data: '{"delta":"a"}' }]);
  });

  it("une varias líneas data con saltos de línea", async () => {
    const messages = await parse(["data: uno\ndata: dos\n\n"]);

    expect(messages).toEqual([{ event: "message", data: "uno\ndos" }]);
  });

  it("ignora comentarios, campos desconocidos y mensajes sin data", async () => {
    const messages = await parse([": ping\n\nid: 7\nretry: 100\n\nevent: done\ndata:{}\n\n"]);

    expect(messages).toEqual([{ event: "done", data: "{}" }]);
  });

  it("descarta un mensaje incompleto al final del flujo", async () => {
    const messages = await parse(["data: completo\n\ndata: a medias"]);

    expect(messages).toEqual([{ event: "message", data: "completo" }]);
  });

  it("decodifica caracteres UTF-8 partidos entre trozos", async () => {
    const bytes = new TextEncoder().encode("data: ¿Qué tal?\n\n");
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 7)); // corta la «¿» por la mitad
        controller.enqueue(bytes.slice(7));
        controller.close();
      },
    });
    const messages: SseMessage[] = [];
    for await (const message of parseSse(stream)) messages.push(message);

    expect(messages).toEqual([{ event: "message", data: "¿Qué tal?" }]);
  });
});
