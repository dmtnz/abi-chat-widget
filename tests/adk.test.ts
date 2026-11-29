import { describe, expect, it, vi } from "vitest";
import { ChatError, createTransport } from "../src/transport";
import { AdkTransport } from "../src/transport/adk";
import { HttpTransport } from "../src/transport/http";
import { MockTransport } from "../src/transport/mock";
import { collect, streamOf, textOf } from "./helpers";

const request = { sessionId: "s1", text: "¿Qué hago si he perdido mi tarjeta?" };
const signal = () => new AbortController().signal;

/** Una línea SSE como las que manda `adk api_server`: solo `data:`, sin nombre de evento. */
const data = (event: object) => `data: ${JSON.stringify(event)}\n\n`;

function sseResponse(events: object[]): Response {
  return new Response(streamOf(events.map(data)), {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

function transportFor(events: object[]) {
  return new AdkTransport("http://localhost:8000", async () => sseResponse(events));
}

const text = (t: string, extra: object = {}) => ({ content: { role: "model", parts: [{ text: t }] }, ...extra });

// Respuesta real de los agentes de kiara (ADK 2.15), recortada.
const REAL_REPLY = [
  { author: "greeter_agent", partial: true, content: { parts: [{ functionCall: { name: "transfer_to_agent" } }] } },
  { author: "greeter_agent", partial: true, finishReason: "STOP", ...text("") },
  {
    author: "greeter_agent",
    finishReason: "STOP",
    content: { parts: [{ functionCall: { name: "transfer_to_agent" } }, { text: "" }] },
  },
  { author: "greeter_agent", actions: { transferToAgent: "faq_agent" }, content: { parts: [{ functionResponse: {} }] } },
  { author: "faq_agent", partial: true, ...text("Si pier") },
  { author: "faq_agent", partial: true, ...text("des tu tarjeta, ") },
  { author: "faq_agent", partial: true, ...text("congélala en la app.") },
  { author: "faq_agent", partial: true, finishReason: "STOP", ...text("") },
  { author: "faq_agent", finishReason: "STOP", ...text("Si pierdes tu tarjeta, congélala en la app.") },
];

describe("AdkTransport", () => {
  it("envía el mensaje a /run_sse con el formato de ADK", async () => {
    const fetchMock = vi.fn(async () => sseResponse([]));
    const transport = new AdkTransport("http://localhost:8000/", fetchMock);

    await collect(transport.send(request, signal()));

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost:8000/run_sse");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      appName: "kiara",
      userId: "widget",
      sessionId: "s1",
      newMessage: { role: "user", parts: [{ text: request.text }] },
      streaming: true,
    });
  });

  it("muestra los trozos en streaming sin repetir el texto completo del final", async () => {
    const events = await collect(transportFor(REAL_REPLY).send(request, signal()));

    expect(events.filter((e) => e.type === "text")).toHaveLength(3);
    expect(textOf(events)).toBe("Si pierdes tu tarjeta, congélala en la app.");
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  it("usa el texto completo si no llegaron trozos", async () => {
    const events = await collect(transportFor([{ author: "faq_agent", ...text("Respuesta entera.") }]).send(request, signal()));

    expect(textOf(events)).toBe("Respuesta entera.");
  });

  it("no muestra los pensamientos del modelo", async () => {
    const events = await collect(
      transportFor([
        { author: "faq_agent", partial: true, content: { parts: [{ text: "Pienso…", thought: true }] } },
        { author: "faq_agent", partial: true, ...text("Hola.") },
      ]).send(request, signal()),
    );

    expect(textOf(events)).toBe("Hola.");
  });

  it("separa con una línea en blanco las respuestas de dos agentes", async () => {
    const events = await collect(
      transportFor([
        { author: "greeter_agent", partial: true, ...text("Hola.") },
        { author: "greeter_agent", ...text("Hola.") },
        { author: "faq_agent", partial: true, ...text("Abrimos a las 8.") },
      ]).send(request, signal()),
    );

    expect(textOf(events)).toBe("Hola.\n\nAbrimos a las 8.");
  });

  it("convierte un error de cuota de Gemini en error de cuota", async () => {
    const transport = transportFor([
      { author: "faq_agent", partial: true, ...text("Si ") },
      { author: "faq_agent", errorCode: "429", errorMessage: "RESOURCE_EXHAUSTED. Quota exceeded." },
    ]);

    await expect(collect(transport.send(request, signal()))).rejects.toMatchObject({ code: "quota" });
  });

  it("convierte otros errores de los agentes en error del servidor", async () => {
    const transport = transportFor([
      { author: "root_agent", errorCode: "ValueError", errorMessage: "No API key was provided." },
    ]);

    await expect(collect(transport.send(request, signal()))).rejects.toMatchObject({ code: "server" });
  });

  it("convierte el error final del servidor en error del servidor", async () => {
    const transport = transportFor([{ error: "ValueError: algo ha fallado", error_details: {} }]);

    await expect(collect(transport.send(request, signal()))).rejects.toMatchObject({ code: "server" });
  });

  it("convierte un 429 en error de cuota y un 404 en error del servidor", async () => {
    const quota = new AdkTransport("x", async () => new Response("", { status: 429 }));
    const missing = new AdkTransport("x", async () => new Response("", { status: 404 }));

    await expect(collect(quota.send(request, signal()))).rejects.toMatchObject({ code: "quota" });
    await expect(collect(missing.send(request, signal()))).rejects.toMatchObject({ code: "server" });
  });

  it("convierte un fallo de fetch en error de red", async () => {
    const transport = new AdkTransport("x", async () => {
      throw new TypeError("Failed to fetch");
    });

    const promise = collect(transport.send(request, signal()));
    await expect(promise).rejects.toBeInstanceOf(ChatError);
    await expect(promise).rejects.toMatchObject({ code: "network" });
  });
});

describe("createTransport", () => {
  it("elige el transporte según api-url y api-type", () => {
    expect(createTransport(null)).toBeInstanceOf(MockTransport);
    expect(createTransport("http://localhost:8000")).toBeInstanceOf(AdkTransport);
    expect(createTransport("http://localhost:8000", "adk")).toBeInstanceOf(AdkTransport);
    expect(createTransport("https://api.test/chat", "abi")).toBeInstanceOf(HttpTransport);
  });
});
