/** Preguntas rápidas: una por subagente (FAQ, incidencias y derivación). */
const SUGGESTIONS = [
  { label: "Horario de atención", text: "¿Cuál es el horario de atención?" },
  { label: "He perdido mi tarjeta", text: "He perdido mi tarjeta" },
  { label: "Hablar con una persona", text: "Quiero hablar con una persona" },
];

export function Suggestions({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div class="suggestions">
      <p id="abi-suggestions-label">También puedes preguntarme:</p>
      <div role="group" aria-labelledby="abi-suggestions-label">
        {SUGGESTIONS.map((s) => (
          <button type="button" key={s.label} onClick={() => onPick(s.text)}>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
