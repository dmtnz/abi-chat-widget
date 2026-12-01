# ABI · Widget de chat (frontend)

Contexto del proyecto para Claude Code. Este repositorio contiene **solo el frontend**: un widget de chat reutilizable para el Asistente Bancario Inteligente (ABI).

## El proyecto

- **Asignatura:** Sistemas Inteligentes (ULL), curso 2026-2027. Grupo 3.
- **Qué es ABI:** un agente de texto que automatiza la atención al cliente de un banco **ficticio**. Responde preguntas frecuentes, registra incidencias y deriva al usuario a un operador humano cuando no puede resolver la consulta.
- **Arquitectura:** sistema multiagente con Google ADK. Un agente orquestador clasifica la intención y delega en tres subagentes: FAQ, incidencias y derivación. Todos usan Gemini (Flash-Lite, plan gratuito).
- **Presentación en clase:** 15/12/2026 (adelantada el 01/12/2026; antes, entrega final el 13/01/2027).

## Equipo y reparto

| Miembro | Rol | Dónde trabaja |
| --- | --- | --- |
| Kyrylo Chvanov | Coordinador y backend | Repo `github.com/Kyrylo-Chvanov/kiara` (privado). Agentes con ADK en `src/kiara/` (orquestador, saludo, FAQ, incidencias y derivación con cola). Se sirven con `uv run uvicorn kiara.server:app --port 8000` (el servidor de ADK más las rutas `/handoffs` del panel de operador). Clonado en `../kiara`; los cambios ahí van por rama y pull request, sin línea de coautor |
| Diego García Hernández | Subagentes y prompt engineering | Repo `kiara`, directorio `agents/` (con tests) |
| Daniel Martínez Sopo | Interfaz, datos y pruebas | **Este repo** (separado para no mezclar npm con Python) |

## La tarea actual (encargo de Kyrylo, 20/11/2026)

- Implementar **solo la parte del chat** del prototipo de Figma que hizo Diego.
- **Ignorar** la selección de chats anteriores, las cuentas de usuario, etc.
- Hacerlo como un **widget reutilizable que se pueda integrar en cualquier página**: una "ventanilla" de chat flotante, como la que tienen la mayoría de webs.

## Diseño de referencia (prototipo de Figma Make de Diego)

El código exportado de Figma Make está en `referencia-figma/`. Es un proyecto React 19 + Vite + Tailwind CSS v4 + TypeScript. El chat está en `referencia-figma/src/App.tsx` y los estilos, en `referencia-figma/src/index.css`.

Esa carpeta es **solo referencia** de diseño, componentes y textos. No se modifica ni forma parte del build del widget.

Solo se implementa la columna derecha, la del chat, convertida en ventanilla flotante. La barra lateral se ignora: nueva conversación, historial, buscar, configuración y cuenta de usuario.

- **Identidad:** el banco se llama BABI (antes ABI; ABI sigue siendo el nombre del proyecto) y la asistente, **Kiara**. Tiene un avatar de robot con un punto verde de "en línea".
- **Estilo:** paleta en tonos azules suaves, fondo blanco o azul muy claro, esquinas redondeadas y sombras suaves.
- **Cabecera:** avatar, "Kiara" y debajo "Asistente virtual". A la derecha, un indicador "Conexión segura" con un check.
- **Mensajes:**
  - Separador de día ("Hoy").
  - Mensajes de Kiara a la izquierda, en tarjeta blanca con borde suave y el avatar al lado.
  - Mensajes del usuario a la derecha, en burbuja azul clara.
  - Cada mensaje lleva la hora (por ejemplo, 10:24).
- **Sugerencias:** debajo del último mensaje, el texto "También puedes preguntarme:" y botones tipo chip con preguntas rápidas.
- **Entrada:** campo "Escribe tu mensaje…" con un icono de adjuntar y un botón de enviar azul. Debajo, en pequeño: "Kiara puede cometer errores. Verifica la información importante."
- **Ojo con el contenido de ejemplo del prototipo:** los mensajes sobre gastos y suscripciones no encajan en el alcance de ABI, que no consulta datos reales de cuentas. Para el widget, usar ejemplos dentro del alcance: preguntas frecuentes, incidencias y derivación a un operador. Ver si el icono de adjuntar tiene sentido o se quita.

## Requisitos que afectan al frontend

Extraídos del acta de constitución:

- **RF-06:** el usuario interactúa con el agente desde una página web de chat.
- **RNF-02:** respuestas en **streaming** (el texto aparece mientras se genera), para minimizar la espera percibida.
- **RF-03:** al crear una incidencia, el agente devuelve un número (formato de ejemplo `INC-000123`). La interfaz debe mostrarlo con claridad.
- **RF-04:** la conversación puede derivarse a un operador humano. La interfaz debería indicar ese estado.
- **RNF-01:** el plan gratuito de Gemini tiene límites. La interfaz debe mostrar un mensaje claro si la API devuelve un error de cuota y no quedarse bloqueada.
- **RNF-07:** solo datos ficticios.
- **RNF-08:** interfaz en español. **Cambio de decisión (01/12/2026):** la interfaz y los agentes pasan a inglés.
- El contexto de la conversación (RF-05) lo gestiona el backend; el widget solo envía el identificador de sesión.

## Cronograma de lo que me toca (Daniel)

| Tarea | Fechas |
| --- | --- |
| 3.3 Interfaz web de chat con streaming | 16/11 – 25/11 |
| 4.1 Base de datos ficticia y capa de acceso | 23/11 – 27/11 |
| 4.3 Consulta del estado de una incidencia (deseable) | 07/12 – 09/12 |
| 5.3 Panel de operador simulado | 10/12 – 15/12 |
| 6.1 Conjunto de pruebas (objetivos O1 a O7) | 23/11 – 11/12 |
| 6.2 Script de evaluación automática | 09/12 – 16/12 |

Hito H2 (FAQ funcionando desde la interfaz): 27/11/2026.

## Pendiente de decidir con el equipo

- **Conexión con los agentes (resuelto el 29/11/2026).** El widget habla directamente con el servidor de ADK (`adk api_server`, endpoint `/run_sse`) mediante `src/transport/adk.ts`, que es lo que se usa por defecto con `api-url`. La propuesta de contrato propio (`http.ts`, `api-type="abi"`) queda por si se hace una API propia. Desde el 01/12/2026 (rama `operator-handoff` de kiara, pendiente de pull request): `incident_agent` registra incidencias en SQLite y devuelve el número `INC-000123` (RF-03, RF-07), y `escalation_agent` mete la conversación en una cola con `request_handoff` (RF-04). El widget detecta esa herramienta y muestra «Waiting for our team». El panel de operador está en `operator.html`.
- **Cómo se integra el widget en otra página.** Propuesta inicial, aún sin decidir: un único script que se incluye con una etiqueta `<script>` y se configura con atributos (por ejemplo, la URL de la API). Se podría usar un Web Component con Shadow DOM para que los estilos de la página anfitriona no interfieran.
- **Herramientas de build.** El acta solo dice "HTML, CSS y JavaScript".

## Decisiones ya tomadas en el proyecto

- Solo Google ADK; se descartó LiveKit (está orientado a voz y vídeo).
- Sin RAG: la FAQ cabe en las instrucciones del agente. Se reafirmó el 01/12/2026 (con 11 preguntas no compensa) y se justificará en la presentación final.
- Teléfono de contacto ficticio de BABI: +34 600 000 000 (01/12/2026).
- Gemini Flash-Lite, porque los modelos más nuevos están muy demandados en el plan gratuito.

## Forma de trabajo

- **En este repo** (`abi-chat-widget`, solo lo usa Daniel): se trabaja directamente en `main`, sin ramas ni pull requests. Claude puede hacer commit y push a `main` sin pedir permiso.
- **En el repo común `kiara`**: una rama por funcionalidad y fusión a la rama principal mediante pull request revisada por otro miembro.
- Tareas en GitHub Projects (Kanban).
- El código generado con agentes de IA se revisa y se entiende antes de integrarlo. Su uso se documenta en la wiki del proyecto ("Uso de IA en el desarrollo").