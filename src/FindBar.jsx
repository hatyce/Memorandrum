export default function FindBar({
  inputRef,
  query,
  matchCase,
  count,
  current,
  onQueryChange,
  onToggleCase,
  onNext,
  onPrev,
  onClose,
}) {
  let result = "";
  if (query) {
    if (count === 0) result = "No results";
    else if (current >= 0 && current < count) result = current + 1 + " of " + count;
    else result = count === 1 ? "1 result" : count + " results";
  }

  return (
    <div className="find-bar">
      <input
        ref={inputRef}
        autoFocus
        placeholder="Find"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (e.shiftKey) onPrev();
            else onNext();
          }
          if (e.key === "Escape") onClose();
        }}
      />
      <button
        className={"find-case" + (matchCase ? " on" : "")}
        title="Match case"
        onClick={onToggleCase}
      >
        Aa
      </button>
      <button title="Previous (Shift+F3)" onClick={onPrev}>↑</button>
      <button title="Next (F3)" onClick={onNext}>↓</button>
      <span className="find-result">{result}</span>
      <button className="find-close" title="Close (Esc)" onClick={onClose}>×</button>
    </div>
  );
}