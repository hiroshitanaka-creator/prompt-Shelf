type SearchBoxProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export function SearchBox({ value, onChange, placeholder }: SearchBoxProps) {
  return (
    <div className="search">
      <span className="search-icon" aria-hidden="true">⌕</span>
      <input
        type="search"
        className="search-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "検索"}
        aria-label="検索"
      />
      {value.length > 0 && (
        <button
          type="button"
          className="search-clear"
          aria-label="検索をクリア"
          onClick={() => onChange("")}
        >
          ×
        </button>
      )}
    </div>
  );
}
