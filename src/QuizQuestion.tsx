import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { CourseLesson, Question } from "./course/model";
import { QuestionExhibit } from "./QuestionExhibit";
import { SectionBody } from "./LessonContent";

type Props = {
  lesson: CourseLesson;
  question: Question;
  answer?: number;
  onCheck: (selected: number) => void;
  children: ReactNode;
};

export function QuizQuestion({
  lesson,
  question,
  answer,
  onCheck,
  children,
}: Props) {
  const [selected, setSelected] = useState<number>();
  const answered = answer !== undefined;
  const section = lesson.sections.find((item) => item.id === question.topic);

  function optionStyle(index: number) {
    if (!answered) return selected === index ? "selected" : "";
    if (index === question.answer) return "correct";
    return index === answer ? "incorrect" : "";
  }

  return (
    <>
      <h2>{question.prompt}</h2>
      {question.exhibit && <QuestionExhibit exhibit={question.exhibit} />}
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
        <>
          <p aria-live="polite">
            <strong>
              {answer === question.answer ? "Correct." : "Incorrect."}
            </strong>{" "}
            {question.why}
          </p>
          {section && (
            <details className="review">
              <summary>Review · {section.title}</summary>
              <SectionBody section={section} />
            </details>
          )}
          {children}
        </>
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
