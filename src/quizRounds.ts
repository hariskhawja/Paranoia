import { modules } from "./course";
import { awsModules } from "./course/aws";
import type { CourseModule } from "./course/model";

export type GeneralRound = {
  questions: { id: string; order: number[] }[];
  remaining: string[];
  position: number;
  answers: number[];
};

function shuffled<T>(values: T[]) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createQuizBank(modules: CourseModule[]) {
  const pools = modules.map((module) =>
    module.lessons.flatMap((lesson) =>
      lesson.quiz.map((question, index) => ({
        id: lesson.id + "/" + index,
        lesson,
        question,
      })),
    ),
  );

  const bank = new Map(pools.flat().map((entry) => [entry.id, entry]));
  const roundSize = pools.length;
  const bankSize = bank.size;

  function newRound(previous?: GeneralRound): GeneralRound {
    const remaining = new Set(previous?.remaining ?? []);
    const questions = pools.map((pool) => {
      // Each module deals its whole question pool before it starts over.
      let available = pool.filter((entry) => remaining.has(entry.id));
      if (available.length === 0) {
        for (const entry of pool) remaining.add(entry.id);
        available = pool;
      }
      const { id, question } = shuffled(available)[0];
      remaining.delete(id);
      return { id, order: shuffled(question.options.map((_, i) => i)) };
    });

    return {
      questions: shuffled(questions),
      remaining: [...remaining],
      position: 0,
      answers: [],
    };
  }

  function roundItems(round: GeneralRound) {
    return round.questions.map(({ id, order }) => {
      const { lesson, question } = bank.get(id)!;
      return {
        lesson,
        question: {
          ...question,
          options: order.map((index) => question.options[index]),
          answer: order.indexOf(question.answer),
        },
      };
    });
  }

  function validRound(round?: GeneralRound) {
    if (!round || round.questions.length !== roundSize) return undefined;
    const valid = round.questions.every(
      ({ id, order }) => bank.get(id)?.question.options.length === order.length,
    );
    return valid ? round : undefined;
  }
  return { bankSize, roundSize, newRound, roundItems, validRound };
}
export const { bankSize, roundSize, newRound, roundItems, validRound } =
  createQuizBank(modules);
export const awsQuizBank = createQuizBank(awsModules);
