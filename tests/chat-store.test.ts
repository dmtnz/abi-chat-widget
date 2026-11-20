import { describe, expect, it } from "vitest";
import { createChatStore, HANDOFF_NOTICES } from "../src/state/chat-store";
import { ChatError, type ChatEvent, type ChatTransport } from "../src/transport";
import { instantMock } from "./helpers";

/** Transporte que reproduce una lista fija de eventos y, si se indica, falla al final. */
function scripted(events: ChatEvent[], fail?: ChatError): ChatTransport {
  return {
    async *send() {
      for (const event of events) yield event;
      if (fail) throw fail;
    },
  };
}

describe("createChatStore", () => {
  it("añade el mensaje del usuario y va escribiendo la respuesta", async () => {
    const store = createChatStore({ transport: instantMock(), sessionId: "s1" });
    const snapshots: string[] = [];
    store.subscribe(() => {
      const last = store.getState().messages.at(-1);
      if (last?.role === "agent") snapshots.push(last.text);
    });

    await store.send("  ¿Qué horario tenéis?  ");

    const { messages, pending } = store.getState();
    expect(pending).toBe(false);
    expect(messages.map((m) => m.role)).toEqual(["user", "agent"]);
    expect(messages[0].text).toBe("¿Qué horario tenéis?");
    expect(messages[1].status).toBe("complete");
    // El texto ha ido creciendo poco a poco (streaming).
    expect(new Set(snapshots).size).toBeGreaterThan(5);
  });

  it("guarda el número de incidencia en el mensaje", async () => {
    const store = createChatStore({ transport: instantMock(124), sessionId: "s1" });

    await store.send("He perdido mi tarjeta");

    expect(store.getState().messages.at(-1)?.incidents).toEqual(["INC-000124"]);
  });

  it("detecta el número de incidencia aunque solo venga en el texto", async () => {
    const transport = scripted([{ type: "text", delta: "Tu número es INC-000777." }, { type: "done" }]);
    const store = createChatStore({ transport, sessionId: "s1" });

    await store.send("Tengo un problema");

    expect(store.getState().messages.at(-1)?.incidents).toEqual(["INC-000777"]);
  });

  it("marca la derivación y añade un aviso una sola vez", async () => {
    const transport = scripted([
      { type: "text", delta: "Te paso." },
      { type: "handoff", status: "queued" },
      { type: "handoff", status: "queued" },
      { type: "done" },
    ]);
    const store = createChatStore({ transport, sessionId: "s1" });

    await store.send("Quiero hablar con una persona");

    const { handoff, messages } = store.getState();
    expect(handoff).toBe("queued");
    expect(messages.filter((m) => m.role === "system").map((m) => m.text)).toEqual([HANDOFF_NOTICES.queued]);
  });

  it("muestra el error de cuota, quita la burbuja vacía y no se queda bloqueado", async () => {
    const store = createChatStore({ transport: instantMock(), sessionId: "s1" });

    await store.send("#cuota");

    const { error, pending, messages } = store.getState();
    expect(error).toEqual({ code: "quota" });
    expect(pending).toBe(false);
    expect(messages.map((m) => m.role)).toEqual(["user"]);
  });

  it("conserva la respuesta parcial si se corta a medias", async () => {
    const transport = scripted([{ type: "text", delta: "Empiezo a" }], new ChatError("network"));
    const store = createChatStore({ transport, sessionId: "s1" });

    await store.send("hola");

    const last = store.getState().messages.at(-1);
    expect(last).toMatchObject({ role: "agent", text: "Empiezo a", status: "interrupted" });
    expect(store.getState().error).toEqual({ code: "network" });
  });

  it("reintenta el último mensaje sin duplicarlo", async () => {
    let calls = 0;
    const transport: ChatTransport = {
      async *send() {
        calls++;
        if (calls === 1) throw new ChatError("quota");
        yield { type: "text", delta: "Ya funciona." };
        yield { type: "done" };
      },
    };
    const store = createChatStore({ transport, sessionId: "s1" });

    await store.send("hola");
    await store.retry();

    const { messages, error } = store.getState();
    expect(error).toBeNull();
    expect(messages.map((m) => [m.role, m.text])).toEqual([
      ["user", "hola"],
      ["agent", "Ya funciona."],
    ]);
  });

  it("ignora mensajes vacíos y envíos mientras hay una respuesta en curso", async () => {
    const store = createChatStore({ transport: instantMock(), sessionId: "s1" });

    await store.send("   ");
    const first = store.send("hola");
    const second = store.send("otra cosa");
    await Promise.all([first, second]);

    expect(store.getState().messages.filter((m) => m.role === "user").map((m) => m.text)).toEqual(["hola"]);
  });

  it("al cancelar no muestra error", async () => {
    const store = createChatStore({ transport: instantMock(), sessionId: "s1" });

    const sending = store.send("hola");
    store.cancel();
    await sending;

    expect(store.getState().pending).toBe(false);
    expect(store.getState().error).toBeNull();
  });
});
