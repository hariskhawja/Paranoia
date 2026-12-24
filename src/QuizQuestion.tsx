import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { Question } from "./course/model";

type Props = {
  question: Question;
  answer?: number;
  onCheck: (selected: number) => void;
  children: ReactNode;
};

export function QuizQuestion({ question, answer, onCheck, children }: Props) {
  const [selected, setSelected] = useState<number>();
  const answered = answer !== undefined;

  function optionStyle(index: number) {
    if (!answered) return selected === index ? "selected" : "";
    if (index === question.answer) return "correct";
    return index === answer ? "incorrect" : "";
  }

  return (
    <>
      <h2>{question.prompt}</h2>
      <div className="options">
        {question.options.map((text, index) => (
          <button
            key={index}
            disabled={answered}
            className={optionStyle(index)}
            onClick={() => setSelected(index)}
            aria-pressed={(answer ?? selected) === index}
          >
            <span>{"ABCD"[index]}</span>
            {text}
            {answered && index === question.answer && <Check size={18} />}
          </button>
        ))}
      </div>
      {answered ? (
        <div aria-live="polite">
          <p>
            <strong>
              {answer === question.answer ? "Correct." : "Incorrect."}
            </strong>{" "}
            {question.why}
          </p>
          {children}
        </div>
      ) : (
        <button
          className="primary"
          disabled={selected === undefined}
          onClick={() => {
            if (selected !== undefined) {
              onCheck(selected);
              setSelected(undefined);
            }
          }}
        >
          Check answer
        </button>
      )}
    </>
  );
}
