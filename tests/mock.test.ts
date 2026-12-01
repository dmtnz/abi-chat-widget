import { describe, expect, it } from "vitest";
import { ChatError } from "../src/transport";
import { MockTransport } from "../src/transport/mock";
import { collect, instantMock, textOf } from "./helpers";

const request = (text: string) => ({ sessionId: "s1", text });
const signal = () => new AbortController().signal;

describe("MockTransport", () => {
  it("responde a una pregunta frecuente en varios fragmentos", async () => {
    const events = await collect(instantMock().send(request("What are your opening hours?"), signal()));

    const deltas = events.filter((e) => e.type === "text");
    expect(deltas.length).toBeGreaterThan(5);
    expect(textOf(events)).toMatch(/^Our branches are open/);
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  it("registra una incidencia con número en formato INC-000000", async () => {
    const mock = instantMock(124);
    const first = await collect(mock.send(request("I lost my card"), signal()));
    const second = await collect(mock.send(request("I have a problem with a charge"), signal()));

    expect(first).toContainEqual({ type: "incident", id: "INC-000124" });
    expect(textOf(first)).toContain("INC-000124");
    expect(second).toContainEqual({ type: "incident", id: "INC-000125" });
  });

  it("no gasta números de incidencia en respuestas que no la registran", async () => {
    const mock = instantMock(124);
    await collect(mock.send(request("hello"), signal()));
    const events = await collect(mock.send(request("My wallet was stolen"), signal()));

    expect(events).toContainEqual({ type: "incident", id: "INC-000124" });
  });

  it("deriva a un operador cuando se pide hablar con una persona", async () => {
    const events = await collect(instantMock().send(request("I want to talk to a person"), signal()));

    expect(events).toContainEqual({ type: "handoff", status: "queued" });
  });

  it("no confunde «open an account» con una pregunta sobre el horario", async () => {
    const events = await collect(instantMock().send(request("I want to open an account"), signal()));

    expect(textOf(events)).toMatch(/^I'm not sure/);
  });

  it("simula un error de cuota con #quota", async () => {
    const promise = collect(instantMock().send(request("#quota"), signal()));

    await expect(promise).rejects.toBeInstanceOf(ChatError);
    await expect(promise).rejects.toMatchObject({ code: "quota" });
  });

  it("simula un corte de red a mitad de respuesta con #network", async () => {
    const received: string[] = [];
    const run = async () => {
      for await (const event of instantMock().send(request("#network"), signal())) {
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
      for await (const event of mock.send(request("hello"), controller.signal)) {
        if (event.type === "text" && ++count === 2) controller.abort();
      }
    };

    await expect(run()).rejects.toBeDefined();
    expect(count).toBe(2);
  });
});
