import type { Prompt } from "../types";
import { PromptCard } from "./PromptCard";

type PromptListProps = {
  prompts: Prompt[];
  emptyMessage: string;
  onOpen: (id: string) => void;
  onPrimaryAction: (prompt: Prompt) => void;
};

export function PromptList({ prompts, emptyMessage, onOpen, onPrimaryAction }: PromptListProps) {
  if (prompts.length === 0) {
    return <p className="empty-message">{emptyMessage}</p>;
  }

  return (
    <div className="prompt-list">
      {prompts.map((p) => (
        <PromptCard
          key={p.id}
          prompt={p}
          onOpen={() => onOpen(p.id)}
          onPrimaryAction={() => onPrimaryAction(p)}
        />
      ))}
    </div>
  );
}
