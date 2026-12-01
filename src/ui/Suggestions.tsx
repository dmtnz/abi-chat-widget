/** Preguntas rápidas: una por subagente (FAQ, incidencias y derivación). */
const SUGGESTIONS = [
  { label: "Transfer limits", text: "How much can I transfer per day?" },
  { label: "I lost my card", text: "I lost my card" },
  { label: "Talk to a person", text: "I want to talk to a person" },
];

export function Suggestions({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div class="suggestions">
      <p id="abi-suggestions-label">You can also ask me:</p>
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
