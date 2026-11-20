import { describe, expect, it } from "vitest";
import { ChatError } from "../src/transport";
import { MockTransport } from "../src/transport/mock";
import { collect, instantMock, textOf } from "./helpers";

const request = (text: string) => ({ sessionId: "s1", text });
const signal = () => new AbortController().signal;

describe("MockTransport", () => {
  it("responde a una pregunta frecuente en varios fragmentos", async () => {
    const events = await collect(instantMock().send(request("¿Cuál es el horario de atención?"), signal()));

    const deltas = events.filter((e) => e.type === "text");
    expect(deltas.length).toBeGreaterThan(5);
    expect(textOf(events)).toMatch(/^Nuestras oficinas abren/);
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  it("registra una incidencia con número en formato INC-000000", async () => {
    const mock = instantMock(124);
    const first = await collect(mock.send(request("He perdido mi tarjeta"), signal()));
    const second = await collect(mock.send(request("Tengo un problema con un cargo"), signal()));

    expect(first).toContainEqual({ type: "incident", id: "INC-000124" });
    expect(textOf(first)).toContain("INC-000124");
    expect(second).toContainEqual({ type: "incident", id: "INC-000125" });
  });

  it("no gasta números de incidencia en respuestas que no la registran", async () => {
    const mock = instantMock(124);
    await collect(mock.send(request("hola"), signal()));
    const events = await collect(mock.send(request("Me han robado la cartera"), signal()));

    expect(events).toContainEqual({ type: "incident", id: "INC-000124" });
  });

  it("deriva a un operador cuando se pide hablar con una persona", async () => {
    const events = await collect(instantMock().send(request("Quiero hablar con una persona"), signal()));

    expect(events).toContainEqual({ type: "handoff", status: "queued" });
  });

  it("no confunde «ahora» con una pregunta sobre el horario", async () => {
    const events = await collect(instantMock().send(request("ahora no sé qué hacer"), signal()));

    expect(textOf(events)).toMatch(/^No estoy segura/);
  });

  it("simula un error de cuota con #cuota", async () => {
    const promise = collect(instantMock().send(request("#cuota"), signal()));

    await expect(promise).rejects.toBeInstanceOf(ChatError);
    await expect(promise).rejects.toMatchObject({ code: "quota" });
  });

  it("simula un corte de red a mitad de respuesta con #red", async () => {
    const received: string[] = [];
    const run = async () => {
      for await (const event of instantMock().send(request("#red"), signal())) {
        if (event.type === "text") received.push(event.delta);
      }
    };

    await expect(run()).rejects.toMatchObject({ code: "network" });
    expect(received.join("")).not.toBe("");
  });

  it("se detiene al abortar", async () => {
    const mock = new MockTransport({ thinkingDelay: [0, 0], tokenDelay: [5, 5] });
    const controller = new AbortController();
    let count = 0;
    const run = async () => {
      for await (const event of mock.send(request("hola"), controller.signal)) {
        if (event.type === "text" && ++count === 2) controller.abort();
      }
    };

    await expect(run()).rejects.toBeDefined();
    expect(count).toBe(2);
  });
});
