# ABI · Widget de chat

Ventanilla de chat flotante de **Kiara**, la asistente virtual del banco ficticio BABI. Se integra en cualquier página con una sola etiqueta `<script>`. La interfaz está en inglés.

Proyecto de Sistemas Inteligentes (ULL, 2026-2027), grupo 3. Este repositorio solo contiene el frontend. El backend y los agentes están en [`kiara`](https://github.com/Kyrylo-Chvanov/kiara).

## Uso en una página

Con el elemento, para elegir dónde se coloca en el HTML:

```html
<script src="abi-chat.js" defer></script>
<abi-chat api-url="http://localhost:8000"></abi-chat>
```

O solo con el script, que crea el elemento al cargar la página:

```html
<script src="abi-chat.js" data-api-url="http://localhost:8000" defer></script>
```

| Atributo de `<abi-chat>` | Atributo del `<script>` | Qué hace |
| --- | --- | --- |
| `api-url` | `data-api-url` | URL del servidor de los agentes. **Si falta, se usa el backend simulado.** |
| `api-type` | `data-api-type` | `adk` (por defecto): el servidor de ADK. `abi`: nuestra propuesta de contrato, para una API propia futura. |
| `position` | `data-position` | `bottom-right` (por defecto) o `bottom-left`. |
| `open` | `data-open` | El chat empieza abierto. |
| — | `data-mount="manual"` | No crea el elemento automáticamente (por ejemplo, en una SPA que lo inserta más tarde). |

El widget se pinta dentro de un **Shadow DOM**: los estilos de la página no le afectan y los suyos no se salen. Lo único que añade fuera es un `<link>` a Google Fonts en el `<head>` (DM Sans y Manrope), porque las fuentes no se pueden declarar de forma fiable dentro de un Shadow DOM.

## Desarrollo

Requiere Node 22.22 o posterior (ver `.nvmrc`). Con [nvm](https://github.com/nvm-sh/nvm), basta con `nvm use` en la carpeta del proyecto.

```bash
npm install
npm run dev        # demo en http://localhost:5173 con recarga en caliente
npm test           # tests con Vitest
npm run build      # genera dist/abi-chat.js (un solo archivo, con el CSS dentro)
```

- `index.html` es una página de demo que imita la web de un banco. Tiene un botón para activar CSS «hostil» y comprobar que la página no altera el widget.
- `ejemplos/integracion.html` carga el archivo compilado con una sola etiqueta `<script>` (antes hay que ejecutar `npm run build`).
- `referencia-figma/` es el prototipo de Diego en Figma Make. Es **solo referencia**: no forma parte del build.

### Backend simulado

Sin `api-url`, el widget responde con datos ficticios y en streaming, con un ejemplo por subagente. Las respuestas simuladas están en inglés, como la interfaz:

| Prueba a escribir | Qué pasa |
| --- | --- |
| «What are your opening hours?», «Do you charge any fees?», «How long does a transfer take?» | Pregunta frecuente |
| «I lost my card», «I have a problem with a charge» | Registra una incidencia (`INC-000124`, `INC-000125`…) |
| «I want to talk to a person» | Deriva la conversación a un operador |
| `#quota` | Error de cuota de Gemini (RNF-01) |
| `#network` | La conexión se corta a mitad de respuesta |
| `#server` | Error del servidor |

### Con los agentes de verdad (servidor de ADK)

El widget habla con el servidor de los agentes del repo [`kiara`](https://github.com/Kyrylo-Chvanov/kiara): el de ADK más las rutas del panel de operador (`kiara.server`). Hace falta [uv](https://docs.astral.sh/uv/) y una clave de Gemini (gratis en Google AI Studio).

1. Clona `kiara` al lado de este repo e instala sus dependencias (uv instala también Python 3.14):
   ```bash
   cd .. && git clone https://github.com/Kyrylo-Chvanov/kiara.git && cd kiara && uv sync
   ```
2. Pon la clave en `kiara/.env` (git lo ignora): `GOOGLE_API_KEY=tu-clave`.
3. Arranca el servidor desde la carpeta `kiara`:
   ```bash
   uv run uvicorn kiara.server:app --port 8000
   ```
   Crea la sesión con el primer mensaje y permite peticiones desde `http://localhost:5173` (CORS). Para otros orígenes, usa la variable `KIARA_ALLOWED_ORIGINS`.
4. Con `npm run dev` en marcha, abre http://localhost:5173/?api=adk. La página de demo tiene un enlace para cambiar entre los agentes y el backend simulado.

También funciona con `adk api_server --auto_create_session --allow_origins http://localhost:5173` desde `kiara/src`, pero sin las rutas del panel de operador.

Cómo se traducen los eventos de ADK (`src/transport/adk.ts`):

- **Petición:** `POST {api-url}/run_sse` con `appName: "kiara"`, `userId: "widget"`, el `sessionId` del widget y el mensaje, con `streaming: true`.
- **Texto:** los trozos de texto (`partial: true`) se muestran según llegan. El evento final, con el texto completo, se ignora para no repetirlo.
- **Eventos sin texto:** las transferencias entre agentes (`transfer_to_agent`) y las llamadas a herramientas no se muestran.
- **Derivación (RF-04):** cuando el agente de derivación usa la herramienta `request_handoff` y responde `queued`, el widget pasa al estado «Waiting for our team» y muestra el aviso de derivación.
- **Errores:**
  - Los errores de Gemini que mencionan 429, `RESOURCE_EXHAUSTED` o *quota* se muestran como error de cuota. ADK los envía como `_ResourceExhaustedError`.
  - El resto de errores se muestran como error del servidor.

### Panel de operador

Con el servidor de `kiara` y `npm run dev` en marcha, abre http://localhost:5173/operator.html (otra URL del servidor con `?api=…`).

- Lista las conversaciones que el agente de derivación ha metido en la cola, primero las que esperan. Se actualiza cada 5 segundos.
- Al pulsar una, muestra el historial completo de la conversación (lo que dijo el cliente y Kiara, y las incidencias registradas).
- «Mark as attended» la marca como atendida.

Es un panel simulado: el operador no puede escribir al cliente desde aquí. Para eso haría falta un canal del servidor al widget.

**Ojo con la cuota:** el plan gratuito de Gemini permite 15 peticiones por minuto a `gemini-3.5-flash-lite`, y cada mensaje gasta al menos dos (orquestador y subagente). Si se envían más de unos siete mensajes por minuto, el widget mostrará el aviso de cuota. Basta con esperar un minuto.

## Estructura

```
src/
├─ main.ts            punto de entrada: registra <abi-chat> y lo monta solo si hace falta
├─ element.tsx        el Web Component: Shadow DOM, atributos y conversación guardada
├─ operator/          panel de operador (operator.html)
├─ transport/         capa adaptadora con el backend
│  ├─ types.ts        contrato que conoce la interfaz (ChatTransport, ChatEvent, ChatError)
│  ├─ mock.ts         backend simulado con streaming
│  ├─ adk.ts          servidor de ADK (los agentes de kiara)
│  ├─ http.ts         nuestra propuesta de contrato (para una API propia, ver abajo)
│  └─ sse.ts          lector de text/event-stream
├─ state/             estado de la conversación, sin dependencias de la interfaz
└─ ui/                componentes de Preact y estilos (portados del prototipo)
tests/                Vitest: transporte, lector SSE, estado y Web Component
```

La interfaz solo habla con `ChatTransport`. Para cambiar el backend simulado por la API real solo hay que tocar `src/transport/`.

## Contrato propio (propuesta, sin implementar)

De momento no hace falta: el widget usa el servidor de ADK. Queda por si el equipo hace una API propia en `kiara`, por ejemplo para enviar el número de incidencia o el estado de la derivación como eventos aparte. Se activa con `api-type="abi"`.

```
POST {api-url}
Content-Type: application/json
{ "session_id": "…", "message": "…" }

→ 200 text/event-stream
event: text      data: {"delta": "Nuestro horario es…"}
event: incident  data: {"id": "INC-000123"}
event: handoff   data: {"status": "queued"}        (o "connected")
event: error     data: {"code": "quota"}           (o "server")
event: done      data: {}

→ 429 si se agota la cuota antes de empezar a responder
```

- El `session_id` lo genera el widget y se guarda en `sessionStorage`: hay una conversación por pestaña. El contexto lo guarda el backend (RF-05).
- Si la API está en otro dominio, el backend tiene que permitir CORS para el origen de la página.
- Las respuestas se muestran como texto plano. Si los agentes responden en Markdown, se verán los asteriscos.
