export type Question = {
  topic: string;
  prompt: string;
  options: string[];
  answer: number;
  why: string;
  exhibit?: Exhibit;
};

export type Exhibit =
  | { caption: string; columns: string[]; rows: string[][] }
  | {
      caption: string;
      xLabel: string;
      yLabel: string;
      x: number[];
      series: { label: string; values: number[] }[];
    };

export function question(
  topic: string,
  prompt: string,
  options: string[],
  answer: number,
  why: string,
  exhibit?: Exhibit,
): Question {
  return { topic, prompt, options, answer, why, exhibit };
}

type Block =
  | string
  | { code: string }
  | { predict: string; explanation: string }
  | { diagram: "layout" | "bytes" };

export type LessonSection = {
  id: string;
  title: string;
  blocks: Block[];
};

export type Drill = {
  title: string;
  task: string;
  starter: string;
  solution: string;
  hint: string;
  setup?: string;
  checks: [string, string][];
};

export type Lesson = {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  intro: string;
  sections: LessonSection[];
  experiment: string;
  quiz: Question[];
  drill: Drill;
};

export type AwsLesson = Omit<Lesson, "drill"> & {
  scenario: Question & { title: string; hint: string };
};

export type MlLesson = Omit<Lesson, "drill">;
export type CourseLesson = Lesson | AwsLesson | MlLesson;

export function stepCount(lesson: CourseLesson) {
  return "drill" in lesson || "scenario" in lesson ? 3 : 2;
}

export type CourseModule = { name: string; lessons: CourseLesson[] };

export function testProgram(drill: Drill, source: string) {
  const cases = drill.checks.map(
    ([, predicate], index) => `    if (!(${predicate})) return ${index + 1};`,
  );
  return [
    source,
    "#include <cstdio>",
    "int main() {",
    drill.setup ?? "",
    ...cases,
    '    std::puts("CHECKS_PASSED");',
    "    return 0;",
    "}",
  ].join("\n");
}
