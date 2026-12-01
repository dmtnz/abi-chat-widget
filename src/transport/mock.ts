import { formatIncidentId } from "../incidents";
import { ChatError, type ChatEvent, type ChatRequest, type ChatTransport } from "./types";

/**
 * Backend simulado para desarrollar sin la API real.
 *
 * Responde por palabras clave, con un ejemplo por subagente (FAQ,
 * incidencias y derivación), y emite el texto palabra a palabra para imitar
 * el streaming. Todos los datos son ficticios (RNF-07).
 *
 * Palabras de prueba para forzar errores:
 *   #quota   → error de cuota antes de responder (RNF-01)
 *   #network → la conexión se corta a mitad de la respuesta
 *   #server  → error del servidor
 */

type Range = readonly [min: number, max: number];

export interface MockOptions {
  /** Espera antes del primer fragmento, en ms. */
  thinkingDelay?: Range;
  /** Espera entre fragmentos, en ms. */
  tokenDelay?: Range;
  /** Número de la primera incidencia que se registra. */
  firstIncident?: number;
  random?: () => number;
}

type Reply =
  | { kind: "text"; text: string; incident?: true; handoff?: true }
  | { kind: "error"; code: ChatError["code"]; partialText?: string };

const FALLBACK =
  "I'm not sure I understood you. I can answer frequently asked questions (opening hours, fees, cards or transfers), register an incident or put you in touch with a member of our team.";

/** Reglas en orden de prioridad: gana la primera que encaja. */
const RULES: { pattern: RegExp; reply: (incidentId: string) => Reply }[] = [
  { pattern: /#quota/, reply: () => ({ kind: "error", code: "quota" }) },
  {
    pattern: /#network/,
    reply: () => ({ kind: "error", code: "network", partialText: "Let me check that for a moment, because" }),
  },
  { pattern: /#server/, reply: () => ({ kind: "error", code: "server" }) },
  {
    pattern: /\b(lost|stolen|steal|theft|missing)\b/,
    reply: (id) => ({
      kind: "text",
      incident: true,
      text: `I'm sorry about your card. I've registered the incident and blocked the card as a precaution so no one can use it.\n\nYour incident number is ${id}. Keep it to check on its progress.`,
    }),
  },
  {
    pattern: /\b(person|human|operator|advisor|representative|someone)\b/,
    reply: () => ({
      kind: "text",
      handoff: true,
      text: "Understood. I'm transferring you to a member of our team. As soon as someone is available, they'll continue the conversation right here.",
    }),
  },
  {
    pattern: /\b(block|freeze)/,
    reply: () => ({
      kind: "text",
      text: "You can block your card in the BABI app, under Cards › Freeze card. If it was lost or stolen, tell me and I'll register an incident to send you a new one.",
    }),
  },
  {
    pattern: /\b(hours|opening|schedule|closing|are you open|when do you (open|close))\b/,
    reply: () => ({
      kind: "text",
      text: "Our branches are open Monday to Friday, from 8:30 to 14:30. In this chat and by phone we're available every day, from 8:00 to 22:00.",
    }),
  },
  {
    pattern: /\b(fees?|commissions?|cost|costs|how much does)\b/,
    reply: () => ({
      kind: "text",
      text: "The BABI Account has no maintenance fee if your salary is paid into it or you make at least three card payments a month. Online transfers in euros are free.",
    }),
  },
  {
    pattern: /\btransfer/,
    reply: () => ({
      kind: "text",
      text: "Transfers between BABI accounts arrive instantly. Transfers to other banks in the euro area take one business day, or a few seconds if you choose an instant transfer.",
    }),
  },
  {
    pattern: /\b(incident|problem|issue|complaint|not working|doesn't work|charge)/,
    reply: (id) => ({
      kind: "text",
      incident: true,
      text: `I've registered your incident with number ${id}. Our team will review it within 48 hours and let you know when it's resolved.`,
    }),
  },
  {
    pattern: /\b(hello|hi|hey|good (morning|afternoon|evening))\b/,
    reply: () => ({
      kind: "text",
      text: "Hi! How can I help you? I can answer frequently asked questions, register an incident or put you in touch with a member of our team.",
    }),
  },
  {
    pattern: /\b(thanks|thank you)\b/,
    reply: () => ({ kind: "text", text: "You're welcome! If you need anything else, I'm here." }),
  },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Trocea el texto en palabras, conservando los espacios y saltos de línea. */
function tokenize(text: string): string[] {
  return text.match(/\s*\S+\s*/g) ?? [];
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export class MockTransport implements ChatTransport {
  private nextIncident: number;
  private readonly thinkingDelay: Range;
  private readonly tokenDelay: Range;
  private readonly random: () => number;

  constructor(options: MockOptions = {}) {
    this.nextIncident = options.firstIncident ?? 124;
    this.thinkingDelay = options.thinkingDelay ?? [400, 900];
    this.tokenDelay = options.tokenDelay ?? [20, 60];
    this.random = options.random ?? Math.random;
  }

  async *send({ text }: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatEvent> {
    const normalized = normalize(text);
    const rule = RULES.find((r) => r.pattern.test(normalized));
    // El número solo se consume si la respuesta registra una incidencia.
    const reply: Reply = rule?.reply(formatIncidentId(this.nextIncident)) ?? {
      kind: "text",
      text: FALLBACK,
    };

    await this.wait(this.thinkingDelay, signal);

    if (reply.kind === "error") {
      if (reply.partialText) yield* this.stream(reply.partialText, signal);
      throw new ChatError(reply.code, `Error simulado: ${reply.code}`);
    }

    yield* this.stream(reply.text, signal);

    if (reply.incident) {
      yield { type: "incident", id: formatIncidentId(this.nextIncident) };
      this.nextIncident += 1;
    }
    if (reply.handoff) yield { type: "handoff", status: "queued" };
    yield { type: "done" };
  }

  private async *stream(text: string, signal: AbortSignal): AsyncGenerator<ChatEvent> {
    const tokens = tokenize(text);
    for (const [i, token] of tokens.entries()) {
      if (i > 0) await this.wait(this.tokenDelay, signal);
      yield { type: "text", delta: token };
    }
  }

  private wait([min, max]: Range, signal: AbortSignal): Promise<void> {
    return sleep(min + this.random() * (max - min), signal);
  }
}
