/**
 * Panel de operador simulado (RF-04, tarea 5.3).
 *
 * Lista las conversaciones que el agente de derivación ha metido en la cola,
 * muestra su historial (lo guarda ADK en la sesión) y permite marcarlas como
 * atendidas. No permite escribir al cliente: para eso haría falta un canal
 * del servidor al widget.
 *
 * Habla con kiara.server (por defecto en http://localhost:8000; otra URL con ?api=…).
 */
import { render } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import { formatTime } from "../format";
import "./operator.css";

const API_URL = (new URLSearchParams(location.search).get("api") ?? "http://localhost:8000").replace(/\/+$/, "");
const APP_NAME = "kiara";
const REFRESH_MS = 5000;

interface Handoff {
  number: string;
  session_id: string;
  user_id: string;
  reason: string;
  status: "queued" | "attended";
  created_at: string;
  attended_at: string | null;
}

interface SessionPart {
  text?: string;
  thought?: boolean;
  functionResponse?: { name?: string; response?: Record<string, unknown> };
}

interface SessionEvent {
  author?: string;
  timestamp?: number;
  partial?: boolean;
  content?: { parts?: SessionPart[] } | null;
}

interface Line {
  kind: "user" | "agent" | "system";
  text: string;
  time: number | null;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, init);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return (await response.json()) as T;
}

function field(value: unknown, key: string): unknown {
  return value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
}

/** Convierte los eventos de la sesión de ADK en líneas de conversación legibles. */
function toLines(events: SessionEvent[]): Line[] {
  const lines: Line[] = [];
  for (const event of events) {
    if (event.partial) continue;
    const time = event.timestamp ? event.timestamp * 1000 : null;
    for (const part of event.content?.parts ?? []) {
      if (typeof part.text === "string" && part.text.trim() && !part.thought) {
        lines.push({ kind: event.author === "user" ? "user" : "agent", text: part.text.trim(), time });
      }
      const name = part.functionResponse?.name;
      const response = part.functionResponse?.response;
      if (name === "create_incident" && field(response, "status") === "created") {
        lines.push({ kind: "system", text: `Incident ${String(field(field(response, "incident"), "number"))} registered`, time });
      }
      if (name === "request_handoff" && field(response, "status") === "queued") {
        lines.push({ kind: "system", text: "Conversation sent to the operator queue", time });
      }
    }
  }
  return lines;
}

function OperatorPanel() {
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);

  const refresh = useCallback(async () => {
    try {
      setHandoffs(await api<Handoff[]>("/handoffs"));
      setError(null);
    } catch {
      setError(`Can't reach the kiara server at ${API_URL}.`);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const current = handoffs.find((handoff) => handoff.number === selected) ?? null;

  useEffect(() => {
    if (!current) {
      setLines(null);
      return;
    }
    let cancelled = false;
    setLines(null);
    api<{ events: SessionEvent[] }>(`/apps/${APP_NAME}/users/${current.user_id}/sessions/${current.session_id}`)
      .then((session) => !cancelled && setLines(toLines(session.events)))
      .catch(() => !cancelled && setLines([]));
    return () => {
      cancelled = true;
    };
  }, [current?.number]);

  const attend = async (number: string) => {
    await api<Handoff>(`/handoffs/${number}/attend`, { method: "POST" });
    await refresh();
  };

  const waiting = handoffs.filter((handoff) => handoff.status === "queued").length;

  return (
    <div class="layout">
      <header class="topbar">
        <div>
          <h1>Operator panel</h1>
          <p class="subtitle">BABI customer support · {API_URL}</p>
        </div>
        <span class={`counter ${waiting ? "counter-active" : ""}`}>
          {waiting} waiting
        </span>
      </header>

      {error && (
        <p class="banner" role="alert">
          {error} Start it with <code>uv run uvicorn kiara.server:app --port 8000</code> in the kiara repo.
        </p>
      )}

      <main class="columns">
        <section class="queue" aria-label="Conversations in the queue">
          {handoffs.length === 0 && !error && <p class="empty">No conversations have been sent to the team yet.</p>}
          <ul>
            {handoffs.map((handoff) => (
              <li key={handoff.number}>
                <button
                  type="button"
                  class={`item ${handoff.number === selected ? "item-selected" : ""}`}
                  onClick={() => setSelected(handoff.number)}
                >
                  <span class="item-top">
                    <strong>{handoff.number}</strong>
                    <span class={`pill pill-${handoff.status}`}>{handoff.status === "queued" ? "Waiting" : "Attended"}</span>
                  </span>
                  <span class="item-reason">{handoff.reason}</span>
                  <span class="item-time">{formatTime(Date.parse(handoff.created_at))}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section class="detail" aria-label="Conversation">
          {!current && <p class="empty">Select a conversation to see what the customer and Kiara said.</p>}
          {current && (
            <>
              <div class="detail-head">
                <div>
                  <h2>{current.number}</h2>
                  <p class="reason">{current.reason}</p>
                  <p class="meta">
                    Queued at {formatTime(Date.parse(current.created_at))}
                    {current.attended_at && ` · attended at ${formatTime(Date.parse(current.attended_at))}`}
                    {" · "}session {current.session_id.slice(0, 8)}
                  </p>
                </div>
                {current.status === "queued" && (
                  <button type="button" class="attend" onClick={() => void attend(current.number)}>
                    Mark as attended
                  </button>
                )}
              </div>
              <ol class="transcript">
                {lines === null && <li class="empty">Loading the conversation…</li>}
                {lines?.length === 0 && <li class="empty">The conversation could not be loaded.</li>}
                {lines?.map((line, i) => (
                  <li key={i} class={`line line-${line.kind}`}>
                    <span class="who">{line.kind === "user" ? "Customer" : line.kind === "agent" ? "Kiara" : "System"}</span>
                    <p>{line.text}</p>
                    {line.time && <time>{formatTime(line.time)}</time>}
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

render(<OperatorPanel />, document.getElementById("app")!);
