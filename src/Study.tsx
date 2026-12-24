import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  RotateCcw,
} from "lucide-react";
import { lessons, stages } from "./course";
import type { Lesson } from "./course/model";
import { finish, type Progress, type Update } from "./progress";
import { Drill } from "./Drill";
import { QuizQuestion } from "./QuizQuestion";
import { Code } from "./Code";

type Props = { lesson: Lesson; data: Progress; update: Update };

function Layout() {
  const [compact, setCompact] = useState(false);
  const bytes = compact ? "PPPPsv--" : "s---PPPPv---";
  return (
    <section className="layout">
      <div className="split">
        <strong>{bytes.length} bytes</strong>
        <button onClick={() => setCompact(!compact)}>
          {compact ? "Restore order" : "Move price first"}{" "}
          <RotateCcw size={14} />
        </button>
      </div>
      <div className="bytes">
        {[...bytes].map((char, i) => (
          <span key={i} className={"byte b" + char}>
            {char === "-" ? "" : char}
            <small>{i}</small>
          </span>
        ))}
      </div>
      <small>P = price · s = side · v = venue · Empty bytes are padding</small>
    </section>
  );
}

function Quiz({ lesson, data, update }: Props) {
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
                  location.hash = id + "/2";
                }}
              >
                Start coding drill <ArrowRight size={17} />
              </button>
            ) : (
              <button className="primary" onClick={restart}>
                Try again <RotateCcw size={16} />
              </button>
            )}
          </div>
        ) : (
          <button className="primary" onClick={() => setIndex(index + 1)}>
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
}: Props & { stage: number }) {
  const { id } = lesson;
  const saved = data.bookmarks?.includes(id);
  function bookmark() {
    const bookmarks = data.bookmarks ?? [];
    update({
      bookmarks: saved ? bookmarks.filter((b) => b !== id) : [...bookmarks, id],
    });
  }
  const next = lessons[lessons.indexOf(lesson) + 1];
  return (
    <article>
      <div className="split">
        <a className="subtle" href="#path">
          <ArrowLeft size={16} />
          Learning path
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
          <p>{lesson.concept}</p>
          <Code source={lesson.example} />
          {id === "layout" && <Layout />}
          <h2>How it works</h2>
          <p>{lesson.mechanism}</p>
          <h2>Try it locally</h2>
          <p>{lesson.experiment}</p>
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
        <Quiz {...{ lesson, data, update }} />
      ) : (
        <Drill {...{ lesson, data, update, next }} />
      )}
    </article>
  );
}
