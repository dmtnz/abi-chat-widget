import { MockTransport } from "../src/transport/mock";
import type { ChatEvent } from "../src/transport";

/** Backend simulado sin esperas, para que los tests vayan rápido. */
export function instantMock(firstIncident = 124): MockTransport {
  return new MockTransport({ thinkingDelay: [0, 0], tokenDelay: [0, 0], firstIncident });
}

export async function collect(events: AsyncIterable<ChatEvent>): Promise<ChatEvent[]> {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}

export function textOf(events: ChatEvent[]): string {
  return events.map((e) => (e.type === "text" ? e.delta : "")).join("");
}

/** Crea un ReadableStream que entrega los trozos de texto indicados. */
export function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}
