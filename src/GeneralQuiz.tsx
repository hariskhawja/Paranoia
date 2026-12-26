import { ArrowLeft, ArrowRight, Shuffle } from "lucide-react";
import { QuizQuestion } from "./QuizQuestion";
import * as cppQuizBank from "./quizRounds";
import { pageRoute, type Track } from "./course/tracks";
import type { Progress, Update } from "./progress";

type Props = { data: Progress; update: Update; track: Track };

export function GeneralQuizStart({ data, update, track }: Props) {
  const { roundSize, newRound, validRound } =
    track === "aws" ? cppQuizBank.awsQuizBank : cppQuizBank;
  const roundKey = track === "aws" ? "awsGeneral" : "general";
  const round = validRound(data[roundKey]);
  const active = round && round.position < roundSize;

  function start() {
    if (!active) update({ [roundKey]: newRound(round) });
    location.hash = pageRoute(track, "quizzes/general");
  }

  return (
    <>
      <section className="general-start">
        <div>
          <h2>
            <Shuffle size={21} />
            General quiz
          </h2>
          <p>{roundSize} random questions, one from each module.</p>
          {active && (
            <small>
              {round.answers.length} of {roundSize} answered
            </small>
          )}
          {round && !active && (
            <a href={"#" + pageRoute(track, "quizzes/general")}>
              View last results
            </a>
          )}
        </div>
        <button className="primary" onClick={start}>
          {active ? "Resume quiz" : "Start quiz"} <ArrowRight size={17} />
        </button>
      </section>
      <h2>Quizzes by lesson</h2>
    </>
  );
}

export function GeneralQuiz({ data, update, track }: Props) {
  const { bankSize, newRound, roundItems, validRound } =
    track === "aws" ? cppQuizBank.awsQuizBank : cppQuizBank;
  const roundKey = track === "aws" ? "awsGeneral" : "general";
  const round = validRound(data[roundKey]);

  function start() {
    update({ [roundKey]: newRound(round) });
    window.scrollTo(0, 0);
  }

  if (!round) {
    return (
      <article>
        <a className="subtle" href={"#" + pageRoute(track, "quizzes")}>
          <ArrowLeft size={16} />
          Quizzes
        </a>
        <h1>General quiz</h1>
        <p>
          Answer one question from each module, drawn from {bankSize} questions.
        </p>
        <button className="primary" onClick={start}>
          Start quiz <ArrowRight size={17} />
        </button>
      </article>
    );
  }

  const items = roundItems(round);
  const { answers, position } = round;
  const missed = items.filter(
    ({ question }, i) => i < answers.length && answers[i] !== question.answer,
  );
  const current = items[position];
  const score = answers.length - missed.length;

  return (
    <article className="general-quiz">
      <a className="subtle" href={"#" + pageRoute(track, "quizzes")}>
        <ArrowLeft size={16} />
        Quizzes
      </a>
      <h1>General quiz</h1>
      {current ? (
        <section className="quiz">
          <div className="split">
            <small>
              Question {position + 1} of {items.length}
            </small>
            <small>{score} correct</small>
          </div>
          <progress
            value={answers.length}
            max={items.length}
            aria-label="Questions answered"
          />
          <QuizQuestion
            key={position}
            lesson={current.lesson}
            question={current.question}
            answer={answers[position]}
            onCheck={(answer) =>
              update({
                [roundKey]: { ...round, answers: [...answers, answer] },
              })
            }
          >
            <button
              className="primary"
              onClick={() => {
                update({ [roundKey]: { ...round, position: position + 1 } });
                window.scrollTo(0, 0);
              }}
            >
              {position + 1 === items.length ? "See results" : "Next question"}
              <ArrowRight size={17} />
            </button>
          </QuizQuestion>
        </section>
      ) : (
        <section className="round-results">
          <h2>
            {score} of {items.length} correct
          </h2>
          <p>
            {missed.length
              ? "Review the questions you missed below."
              : "Perfect round. You got every question right."}
          </p>
          <button className="primary" onClick={start}>
            <Shuffle size={17} />
            New round
          </button>
          {missed.map(({ lesson, question }) => (
            <section key={lesson.id} className="missed">
              <h3>{question.prompt}</h3>
              <p>
                <strong>{question.options[question.answer]}</strong> —{" "}
                {question.why}
              </p>
              <a href={"#" + lesson.id + "/0"}>
                {lesson.title} <ArrowRight size={15} />
              </a>
            </section>
          ))}
        </section>
      )}
    </article>
  );
}
