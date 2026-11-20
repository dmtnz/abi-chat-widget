import { describe, expect, it, vi } from "vitest";
import { ChatError } from "../src/transport";
import { HttpTransport } from "../src/transport/http";
import { collect, streamOf } from "./helpers";

const request = { sessionId: "s1", text: "He perdido mi tarjeta" };

function sseResponse(chunks: string[], status = 200): Response {
  return new Response(streamOf(chunks), {
    status,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("HttpTransport", () => {
  it("envía el mensaje y traduce los eventos SSE", async () => {
    const fetchMock = vi.fn(async () =>
      sseResponse([
        'event: text\ndata: {"delta":"Incidencia "}\n\n',
        'event: text\ndata: {"delta":"INC-000123"}\n\n',
        'event: incident\ndata: {"id":"INC-000123"}\n\n',
        'event: handoff\ndata: {"status":"queued"}\n\n',
        "event: futuro\ndata: {}\n\n",
        "event: done\ndata: {}\n\n",
      ]),
    );
    const transport = new HttpTransport("https://api.test/chat", fetchMock);

    const events = await collect(transport.send(request, new AbortController().signal));

    expect(events).toEqual([
      { type: "text", delta: "Incidencia " },
      { type: "text", delta: "INC-000123" },
      { type: "incident", id: "INC-000123" },
      { type: "handoff", status: "queued" },
      { type: "done" },
    ]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.test/chat");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ session_id: "s1", message: request.text });
  });

  it("convierte un 429 en error de cuota", async () => {
    const transport = new HttpTransport("x", async () => new Response("", { status: 429 }));

    await expect(collect(transport.send(request, new AbortController().signal))).rejects.toMatchObject({
      code: "quota",
    });
  });

  it("convierte un evento error de cuota en ChatError", async () => {
    const transport = new HttpTransport("x", async () =>
      sseResponse(['event: text\ndata: {"delta":"Hola"}\n\n', 'event: error\ndata: {"code":"quota"}\n\n']),
    );

    await expect(collect(transport.send(request, new AbortController().signal))).rejects.toMatchObject({
      code: "quota",
    });
  });

  it("convierte un fallo de fetch en error de red", async () => {
    const transport = new HttpTransport("x", async () => {
      throw new TypeError("Failed to fetch");
    });

    const promise = collect(transport.send(request, new AbortController().signal));
    await expect(promise).rejects.toBeInstanceOf(ChatError);
    await expect(promise).rejects.toMatchObject({ code: "network" });
  });

  it("convierte un 500 en error del servidor", async () => {
    const transport = new HttpTransport("x", async () => new Response("", { status: 500 }));

    await expect(collect(transport.send(request, new AbortController().signal))).rejects.toMatchObject({
      code: "server",
    });
  });

  it("trata datos mal formados como error del servidor", async () => {
    const transport = new HttpTransport("x", async () => sseResponse(["event: text\ndata: no-es-json\n\n"]));

    await expect(collect(transport.send(request, new AbortController().signal))).rejects.toMatchObject({
      code: "server",
    });
  });
});
