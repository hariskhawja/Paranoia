import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  RotateCcw,
} from "lucide-react";
import { lessonPhase } from "./course/ml";
import { pageRoute, tracks, type Track } from "./course/tracks";
import { Scenario } from "./Scenario";
import type { CourseLesson } from "./course/model";
import { finish, type Progress, type Update } from "./progress";
import { Drill } from "./Drill";
import { QuizQuestion } from "./QuizQuestion";
import { LessonContent } from "./LessonContent";

type Props = { lesson: CourseLesson; data: Progress; update: Update };

function Quiz({
  lesson,
  data,
  update,
  returnTo,
  next,
}: Props & { returnTo: string; next?: string }) {
  const { id, quiz } = lesson;
  const answers = data.responses?.[id] ?? [];
  const [position, setIndex] = useState(answers.length);
  const index = Math.min(position, answers.length, quiz.length - 1);
  const last = index === quiz.length - 1;
  const score = answers.filter((a, i) => a === quiz[i].answer).length;

  function saveAnswers(values: number[]) {
    const passed = quiz.every((question, i) => question.answer === values[i]);
    update({
      responses: { ...data.responses, [id]: values },
      ...(passed ? finish(data, id + "/1") : {}),
    });
  }

  function restart() {
    saveAnswers([]);
    setIndex(0);
    window.scrollTo(0, 0);
  }

  function nextQuestion() {
    setIndex(index + 1);
    window.scrollTo(0, 0);
  }
  return (
    <section className="quiz">
      <div className="split">
        <small>
          Question {index + 1} of {quiz.length}
        </small>
        <button className="subtle" onClick={restart}>
          <RotateCcw size={15} />
          Restart quiz
        </button>
      </div>
      <QuizQuestion
        key={index}
        lesson={lesson}
        question={quiz[index]}
        answer={answers[index]}
        onCheck={(answer) => saveAnswers([...answers, answer])}
      >
        {last ? (
          <div className="results">
            <h3>
              {score} of {quiz.length} correct
            </h3>
            {score === quiz.length ? (
              <button
                className="primary"
                onClick={() => {
                  location.hash =
                    "drill" in lesson || "scenario" in lesson
                      ? id + "/2"
                      : next
                        ? next + "/0"
                        : returnTo;
                }}
              >
                {"scenario" in lesson
                  ? "Start scenario"
                  : "drill" in lesson
                    ? "Start coding drill"
                    : next
                      ? "Next lesson"
                      : "Back to phase"}{" "}
                <ArrowRight size={17} />
              </button>
            ) : (
              <button className="primary" onClick={restart}>
                Try again <RotateCcw size={16} />
              </button>
            )}
          </div>
        ) : (
          <button className="primary" onClick={nextQuestion}>
            Next question <ArrowRight size={17} />
          </button>
        )}
      </QuizQuestion>
    </section>
  );
}

export function Study({
  lesson,
  data,
  stage,
  update,
  track,
}: Props & { stage: number; track: Track }) {
  const { lessons, stages } = tracks[track];
  const { id } = lesson;
  const saved = data.bookmarks?.includes(id);
  function bookmark() {
    const bookmarks = data.bookmarks ?? [];
    update({
      bookmarks: saved ? bookmarks.filter((b) => b !== id) : [...bookmarks, id],
    });
  }
  const phase = lessonPhase(id);
  const sequence = phase
    ? phase.modules.flatMap((module) => module.lessons)
    : lessons;
  const next = sequence[sequence.findIndex((item) => item.id === id) + 1];
  const returnTo = phase ? "ml/" + phase.id : pageRoute(track, "path");
  return (
    <article>
      <div className="split">
        <a className="subtle" href={"#" + returnTo}>
          <ArrowLeft size={16} />
          {phase?.name ?? "Learning path"}
        </a>
        <button
          className={"icon " + (saved ? "saved" : "")}
          aria-pressed={!!saved}
          aria-label="Bookmark lesson"
          title="Bookmark lesson"
          onClick={bookmark}
        >
          <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <h1>{lesson.title}</h1>
      <div className="tabs">
        {stages.map((s, i) => (
          <a
            key={s}
            href={"#" + id + "/" + i}
            aria-current={stage === i ? "step" : undefined}
          >
            {data.done?.includes(id + "/" + i) && <Check size={15} />}
            {s}
          </a>
        ))}
      </div>
      {stage === 0 ? (
        <div className="reading">
          <LessonContent lesson={lesson} />
          <button
            className="primary"
            onClick={() => {
              update(finish(data, id + "/0"));
              location.hash = id + "/1";
            }}
          >
            Continue to quiz <ArrowRight size={17} />
          </button>
        </div>
      ) : stage === 1 ? (
        <Quiz {...{ lesson, data, update, returnTo }} next={next?.id} />
      ) : "scenario" in lesson ? (
        <Scenario {...{ lesson, data, update }} next={next?.id} />
      ) : "drill" in lesson ? (
        <Drill {...{ lesson, data, update }} next={next?.id} />
      ) : null}
    </article>
  );
}
