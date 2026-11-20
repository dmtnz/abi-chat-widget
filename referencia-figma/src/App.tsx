import { FormEvent, useState } from "react";

type Message = {
  id: number;
  role: "agent" | "user";
  text: string;
  time: string;
};

const initialMessages: Message[] = [
  {
    id: 1,
    role: "agent",
    text: "Hola, Diego. Soy Kiara, tu asistente virtual de ABI. ¿En qué puedo ayudarte hoy?",
    time: "10:24",
  },
  {
    id: 2,
    role: "user",
    text: "Quiero entender mejor en qué gasté este mes.",
    time: "10:25",
  },
  {
    id: 3,
    role: "agent",
    text: "Claro. Este mes llevas 1.240 € en gastos. La categoría que más creció fue restaurantes, con un 18 % más que el mes pasado.",
    time: "10:25",
  },
];

const conversations = [
  { title: "Resumen de gastos", time: "Ahora" },
  { title: "Plan para mis vacaciones", time: "Ayer" },
  { title: "Duda sobre transferencia", time: "Lun" },
];

function Logo() {
  return (
    <div className="logo" aria-label="ABI">
      <span className="logo-mark">A</span>
      <span>ABI</span>
    </div>
  );
}

function AgentAvatar({ small = false }: { small?: boolean }) {
  return (
    <div className={`avatar ${small ? "avatar-small" : ""}`} aria-label="Kiara, asistente virtual">
      <svg viewBox="0 0 64 64" role="img" aria-hidden="true">
        <circle cx="32" cy="32" r="32" fill="#E2ECFF" />
        <circle cx="32" cy="11" r="3" fill="#4D79D8" />
        <path d="M32 14v5" stroke="#4D79D8" strokeWidth="2.5" strokeLinecap="round" />
        <rect
          x="13"
          y="18"
          width="38"
          height="34"
          rx="13"
          fill="#F9FBFF"
          stroke="#7196E5"
          strokeWidth="2.5"
        />
        <rect x="19" y="25" width="26" height="17" rx="8.5" fill="#D7E5FF" />
        <circle cx="26" cy="33.5" r="2.5" fill="#355FB5" />
        <circle cx="38" cy="33.5" r="2.5" fill="#355FB5" />
        <path d="M27 46h10" stroke="#7196E5" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M11 31h3M50 31h3" stroke="#4D79D8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="50" cy="16" r="4" fill="#A9C4FA" />
        <path
          d="M50 13.8v4.4M47.8 16h4.4"
          stroke="#355FB5"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="online-dot" />
    </div>
  );
}

function Icon({
  name,
}: {
  name: "plus" | "chat" | "search" | "settings" | "send" | "attach" | "menu" | "close";
}) {
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    chat: <path d="M20 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v8Z" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
      </>
    ),
    send: <path d="m4 4 17 8-17 8 3-8-3-8Zm3 8h14" />,
    attach: <path d="m9 12 5.5-5.5a3 3 0 0 1 4.2 4.2l-7.2 7.2a5 5 0 0 1-7.1-7.1l7-7" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function App() {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeConversation, setActiveConversation] = useState("Resumen de gastos");

  const submitMessage = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      {
        id: Date.now(),
        role: "user",
        text,
        time: new Date().toLocaleTimeString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
    setDraft("");
  };

  const openConversation = (title: string) => {
    setActiveConversation(title);
    setSidebarOpen(false);
    if (title === "Resumen de gastos") {
      setMessages(initialMessages);
    } else {
      setMessages([
        {
          id: Date.now(),
          role: "agent",
          text:
            title === "Plan para mis vacaciones"
              ? "Retomemos tu plan. Te faltan 850 € para alcanzar el objetivo de tus vacaciones."
              : "Tu última transferencia fue completada correctamente. ¿Qué quieres consultar?",
          time: "10:25",
        },
      ]);
    }
  };

  const startNewChat = () => {
    setActiveConversation("Nueva conversación");
    setMessages([
      {
        id: Date.now(),
        role: "agent",
        text: "Nueva conversación. ¿En qué puedo ayudarte?",
        time: new Date().toLocaleTimeString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
    setSidebarOpen(false);
  };

  return (
    <main className="app">
      {sidebarOpen && (
        <button
          className="sidebar-scrim"
          aria-label="Cerrar menú"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Logo />
          <button
            className="close-sidebar"
            aria-label="Cerrar menú"
            onClick={() => setSidebarOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <button className="new-chat" onClick={startNewChat}>
          <Icon name="plus" />
          Nueva conversación
        </button>

        <nav className="nav-section" aria-label="Navegación">
          <p>Conversaciones</p>
          {conversations.map((conversation) => (
            <button
              className={`conversation-link ${
                conversation.title === activeConversation ? "active" : ""
              }`}
              key={conversation.title}
              onClick={() => openConversation(conversation.title)}
            >
              <Icon name="chat" />
              <span>
                <strong>{conversation.title}</strong>
                <small>{conversation.time}</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className="utility-link">
            <Icon name="search" />
            Buscar conversación
          </button>
          <button className="utility-link">
            <Icon name="settings" />
            Configuración
          </button>
          <div className="profile">
            <div className="profile-initials">DG</div>
            <div>
              <strong>Diego García</strong>
              <span>Cuenta personal</span>
            </div>
            <button aria-label="Opciones del perfil">•••</button>
          </div>
        </div>
      </aside>

      <section className="chat">
        <header className="chat-header">
          <button
            className="menu-button"
            aria-label="Abrir menú"
            onClick={() => setSidebarOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <AgentAvatar small />
          <div className="agent-info">
            <strong>Kiara</strong>
            <span>Asistente virtual</span>
          </div>
          <div className="secure-label">
            <span>✓</span>
            Conexión segura
          </div>
        </header>

        <div className="messages" aria-live="polite">
          <div className="date-divider">
            <span>Hoy</span>
          </div>
          {messages.map((message) => (
            <div
              className={`message-row ${message.role === "user" ? "from-user" : ""}`}
              key={message.id}
            >
              {message.role === "agent" && <AgentAvatar small />}
              <div className={`bubble ${message.role}`}>
                <p>{message.text}</p>
                <time>{message.time}</time>
              </div>
            </div>
          ))}

          <div className="suggestions">
            <p>También puedes preguntarme:</p>
            <div>
              <button onClick={() => setDraft("¿Cómo puedo ahorrar más este mes?")}>
                ¿Cómo puedo ahorrar más?
              </button>
              <button onClick={() => setDraft("Muéstrame mis suscripciones activas")}>
                Ver mis suscripciones
              </button>
            </div>
          </div>
        </div>

        <div className="composer-wrap">
          <form className="composer" onSubmit={submitMessage}>
            <button type="button" className="attach-button" aria-label="Adjuntar archivo">
              <Icon name="attach" />
            </button>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Escribe tu mensaje…"
              aria-label="Mensaje"
            />
            <button className="send-button" type="submit" aria-label="Enviar mensaje">
              <Icon name="send" />
            </button>
          </form>
          <p>Kiara puede cometer errores. Verifica la información importante.</p>
        </div>
      </section>
    </main>
  );
}
