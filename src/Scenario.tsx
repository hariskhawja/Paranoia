import { ArrowRight } from "lucide-react";
import type { AwsLesson } from "./course/model";
import { finish, type Progress, type Update } from "./progress";
import { QuizQuestion } from "./QuizQuestion";

export function Scenario({
  lesson,
  next,
  data,
  update,
}: {
  lesson: AwsLesson;
  next?: string;
  data: Progress;
  update: Update;
}) {
  const { id, scenario } = lesson;
  const responseKey = id + "/scenario";
  const answer = data.responses?.[responseKey]?.[0];
  const passed = answer === scenario.answer;

  function check(selected: number) {
    update({
      responses: { ...data.responses, [responseKey]: [selected] },
      ...(selected === scenario.answer ? finish(data, id + "/2") : {}),
    });
  }

  return (
    <section className="quiz">
      <h2>{scenario.title}</h2>
      <details className="review">
        <summary>Hint</summary>
        <p>{scenario.hint}</p>
      </details>
      <QuizQuestion
        lesson={lesson}
        question={scenario}
        answer={answer}
        onCheck={check}
      >
        {passed ? (
          <a
            className="primary"
            href={next ? "#" + next + "/0" : "#aws/progress"}
          >
            {next ? "Next lesson" : "View progress"} <ArrowRight size={17} />
          </a>
        ) : (
          <button
            className="primary"
            onClick={() => {
              const responses = { ...data.responses };
              delete responses[responseKey];
              update({ responses });
            }}
          >
            Try again
          </button>
        )}
      </QuizQuestion>
    </section>
  );
}
