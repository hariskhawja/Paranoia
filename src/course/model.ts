export type Question = {
  prompt: string;
  options: string[];
  answer: number;
  why: string;
};

export function question(
  prompt: string,
  options: string[],
  answer: number,
  why: string,
): Question {
  return { prompt, options, answer, why };
}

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
  concept: string;
  example: string;
  mechanism: string;
  experiment: string;
  quiz: Question[];
  drill: Drill;
};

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
