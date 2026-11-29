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
 *   #cuota    → error de cuota antes de responder (RNF-01)
 *   #red      → la conexión se corta a mitad de la respuesta
 *   #servidor → error del servidor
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
  "No estoy segura de haberte entendido. Puedo resolver dudas frecuentes (horarios, comisiones, tarjetas o transferencias), registrar una incidencia o pasarte con una persona del equipo.";

/** Reglas en orden de prioridad: gana la primera que encaja. */
const RULES: { pattern: RegExp; reply: (incidentId: string) => Reply }[] = [
  { pattern: /#cuota/, reply: () => ({ kind: "error", code: "quota" }) },
  {
    pattern: /#red/,
    reply: () => ({ kind: "error", code: "network", partialText: "Déjame comprobarlo un momento, porque" }),
  },
  { pattern: /#servidor/, reply: () => ({ kind: "error", code: "server" }) },
  {
    pattern: /\b(perdid|robad|robo|extravi)/,
    reply: (id) => ({
      kind: "text",
      incident: true,
      text: `Siento lo de tu tarjeta. He registrado la incidencia y la he bloqueado de forma preventiva para que nadie pueda usarla.\n\nTu número de incidencia es ${id}. Guárdalo para consultar cómo va.`,
    }),
  },
  {
    pattern: /\b(persona|humano|operador|operadora|agente|gestor|gestora)\b/,
    reply: () => ({
      kind: "text",
      handoff: true,
      text: "Entendido. Voy a pasarte con una persona de nuestro equipo. En cuanto haya alguien disponible, seguirá la conversación aquí mismo.",
    }),
  },
  {
    pattern: /\bbloque/,
    reply: () => ({
      kind: "text",
      text: "Puedes bloquear tu tarjeta desde la app de BABI, en Tarjetas › Bloquear tarjeta. Si la has perdido o te la han robado, dímelo y registro una incidencia para enviarte una nueva.",
    }),
  },
  {
    pattern: /\b(horario|horas?|abre|abren|abiert|cierra|cierran)\b/,
    reply: () => ({
      kind: "text",
      text: "Nuestras oficinas abren de lunes a viernes, de 8:30 a 14:30. En este chat y por teléfono te atendemos todos los días, de 8:00 a 22:00.",
    }),
  },
  {
    pattern: /\b(comision|comisiones|cuesta|coste|cobra|cobran)/,
    reply: () => ({
      kind: "text",
      text: "La Cuenta BABI no tiene comisión de mantenimiento si recibes tu nómina o haces al menos tres pagos con tarjeta al mes. Las transferencias online en euros son gratuitas.",
    }),
  },
  {
    pattern: /\btransferenc/,
    reply: () => ({
      kind: "text",
      text: "Las transferencias entre cuentas de BABI llegan al momento. A otros bancos de la zona euro tardan un día hábil, o unos segundos si eliges transferencia inmediata.",
    }),
  },
  {
    pattern: /\b(incidencia|problema|reclamacion|queja|no funciona|cargo)/,
    reply: (id) => ({
      kind: "text",
      incident: true,
      text: `He registrado tu incidencia con el número ${id}. Nuestro equipo la revisará en un plazo máximo de 48 horas y te avisaremos cuando esté resuelta.`,
    }),
  },
  {
    pattern: /\b(hola|buenas|buenos dias)\b/,
    reply: () => ({
      kind: "text",
      text: "¡Hola! ¿En qué puedo ayudarte? Puedo resolver dudas frecuentes, registrar una incidencia o ponerte en contacto con una persona del equipo.",
    }),
  },
  {
    pattern: /\bgracias\b/,
    reply: () => ({ kind: "text", text: "¡De nada! Si necesitas algo más, aquí estoy." }),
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
