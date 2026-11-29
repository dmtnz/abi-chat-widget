# ABI · Widget de chat

Ventanilla de chat flotante de **Kiara**, la asistente virtual del banco ficticio BABI. Se integra en cualquier página con una sola etiqueta `<script>`.

Proyecto de Sistemas Inteligentes (ULL, 2026-2027), grupo 3. Este repositorio solo contiene el frontend. El backend y los agentes están en [`kiara`](https://github.com/Kyrylo-Chvanov/kiara).

## Uso en una página

Con el elemento, para elegir dónde se coloca en el HTML:

```html
<script src="abi-chat.js" defer></script>
<abi-chat api-url="https://…/chat"></abi-chat>
```

O solo con el script, que crea el elemento al cargar la página:

```html
<script src="abi-chat.js" data-api-url="https://…/chat" defer></script>
```

| Atributo de `<abi-chat>` | Atributo del `<script>` | Qué hace |
| --- | --- | --- |
| `api-url` | `data-api-url` | URL de la API. **Si falta, se usa el backend simulado.** |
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

Sin `api-url`, el widget responde con datos ficticios y en streaming, con un ejemplo por subagente:

| Prueba a escribir | Qué pasa |
| --- | --- |
| «¿Cuál es el horario de atención?», «¿Cobráis comisiones?», «¿Cuánto tarda una transferencia?» | Pregunta frecuente |
| «He perdido mi tarjeta», «Tengo un problema con un cargo» | Registra una incidencia (`INC-000124`, `INC-000125`…) |
| «Quiero hablar con una persona» | Deriva la conversación a un operador |
| `#cuota` | Error de cuota de Gemini (RNF-01) |
| `#red` | La conexión se corta a mitad de respuesta |
| `#servidor` | Error del servidor |

## Estructura

```
src/
├─ main.ts            punto de entrada: registra <abi-chat> y lo monta solo si hace falta
├─ element.tsx        el Web Component: Shadow DOM, atributos y conversación guardada
├─ transport/         capa adaptadora con el backend
│  ├─ types.ts        contrato que conoce la interfaz (ChatTransport, ChatEvent, ChatError)
│  ├─ mock.ts         backend simulado con streaming
│  ├─ http.ts         API real por SSE (provisional, ver abajo)
│  └─ sse.ts          lector de text/event-stream
├─ state/             estado de la conversación, sin dependencias de la interfaz
└─ ui/                componentes de Preact y estilos (portados del prototipo)
tests/                Vitest: transporte, lector SSE, estado y Web Component
```

La interfaz solo habla con `ChatTransport`. Para cambiar el backend simulado por la API real solo hay que tocar `src/transport/`.

## Contrato de la API (propuesta, pendiente de acordar)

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
