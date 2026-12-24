import test from "node:test";
import assert from "node:assert/strict";
import { createCompiler } from "@live-codes/clang-wasm";
import { lessons, modules } from "../src/course/index";
import { newRound, roundItems, type GeneralRound } from "../src/quizRounds";
import { testProgram } from "../src/course/model";

const compiler = await createCompiler("cpp", { std: "gnu++20" });

test("stable unique lesson IDs", () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
});

test("mixed rounds cover the bank without repeating and preserve answer keys", () => {
  const seen = new Set<string>();
  let round: GeneralRound | undefined;
  for (let i = 0; i < 6; i++) {
    round = newRound(round);
    const items = roundItems(round);
    const topics = new Set(
      items.map(({ lesson }) =>
        modules.find((topic) => topic.lessons.includes(lesson)),
      ),
    );
    assert.equal(topics.size, modules.length);
    for (const { lesson, question } of items) {
      const original = lesson.quiz.find((q) => q.prompt === question.prompt)!;
      assert.equal(
        question.options[question.answer],
        original.options[original.answer],
      );
      assert.deepEqual(
        [...question.options].sort(),
        [...original.options].sort(),
      );
      assert.ok(!seen.has(question.prompt));
      seen.add(question.prompt);
    }
  }
  assert.equal(seen.size, lessons.flatMap((lesson) => lesson.quiz).length);
  assert.equal(newRound(round).questions.length, modules.length);
});

for (const lesson of lessons) {
  test(lesson.title, async () => {
    for (const question of lesson.quiz) {
      assert.ok(question.options[question.answer]);
      assert.equal(new Set(question.options).size, question.options.length);
    }
    const { drill } = lesson;
    const solution = await compiler.run(testProgram(drill, drill.solution));
    assert.equal(solution.exitCode, 0, solution.errors.join("\n"));
    assert.match(solution.stdout, /CHECKS_PASSED/);
    const starter = await compiler.run(testProgram(drill, drill.starter));
    assert.ok(starter.exitCode > 0, starter.errors.join("\n"));
  });
}
