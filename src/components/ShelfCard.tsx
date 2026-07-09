import type { Shelf } from "../types";

type ShelfCardProps = {
  shelf: Shelf;
  promptCount: number;
  onClick: () => void;
};

export function ShelfCard({ shelf, promptCount, onClick }: ShelfCardProps) {
  return (
    <button type="button" className="card shelf-card" onClick={onClick}>
      <span className="shelf-card-icon" aria-hidden="true">{shelf.icon || "📁"}</span>
      <span className="shelf-card-body">
        <span className="shelf-card-name">{shelf.name}</span>
        {shelf.description && <span className="shelf-card-desc">{shelf.description}</span>}
      </span>
      <span className="shelf-card-count">{promptCount}</span>
    </button>
  );
}
