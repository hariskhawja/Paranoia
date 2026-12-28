import test from "node:test";
import assert from "node:assert/strict";
import { createCompiler } from "@live-codes/clang-wasm";
import { lessons, modules } from "../src/course/index";
import { newRound, roundItems, type GeneralRound } from "../src/quizRounds";
import { testProgram } from "../src/course/model";
import { mlPhases, mlLessons } from "../src/course/ml";
import { completed, finish, nextStep } from "../src/progress";

const compiler = await createCompiler("cpp", { std: "gnu++20" });

test("stable unique lesson IDs", () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
});

test("ML phase progression stops at quizzes and leaves other tracks untouched", () => {
  const phase = mlPhases.find(({ id }) => id === "foundations")!;
  assert.equal(phase.modules.length, 5);
  const done = mlLessons.flatMap(({ id }) => [id + "/0", id + "/1"]);
  assert.equal(completed({ done }, mlLessons), mlLessons.length * 2);
  assert.equal(nextStep({ done }, mlLessons), undefined);
  const [first, second] = mlLessons;
  const progress = {
    done: [first.id + "/0"],
    current: "layout/1",
    awsCurrent: "aws-ec2-lambda/1",
  };
  const patch = finish(progress, first.id + "/1");
  assert.equal(patch.mlCurrent, second.id + "/0");
  assert.ok(!("current" in patch) && !("awsCurrent" in patch));
});

test("every quiz question links to a taught section in its own lesson", () => {
  for (const lesson of lessons) {
    const ids = new Set(lesson.sections.map((section) => section.id));
    assert.equal(ids.size, lesson.sections.length, lesson.title);
    for (const question of lesson.quiz) {
      const section = lesson.sections.find(
        (item) => item.id === question.topic,
      );
      assert.ok(section, question.prompt);
      assert.ok(
        section.blocks.some((block) => typeof block === "string"),
        question.prompt,
      );
    }
  }
});

function example(lessonId: string, topic: string) {
  const lesson = lessons.find((item) => item.id === lessonId);
  const section = lesson?.sections.find((item) => item.id === topic);
  assert.ok(section);
  return section.blocks
    .flatMap((block) =>
      typeof block === "object" && "code" in block ? [block.code] : [],
    )
    .join("\n");
}

test("the layout example reports the stride, alignment and offsets taught", async () => {
  const program = [
    example("layout", "offsets"),
    example("layout", "queries"),
  ].join("\n");
  const result = await compiler.run(program);
  assert.equal(result.exitCode, 0, result.errors.join("\n"));
  assert.equal(
    result.stdout,
    "size = 12\nalignment = 4\nprice = 4\nvenue = 8\n",
  );
});

test("the fwrite section writes three bytes including the embedded zero", async () => {
  const program = `#include <cstdio>
#include <cstring>
#include <string_view>

int main() {
    std::FILE* file = stdout;
    ${example("views", "counted")}
    return written == 3 && std::strlen(v.data()) == 1 ? 0 : 1;
}`;
  const result = await compiler.run(program);
  assert.equal(result.exitCode, 0, result.errors.join("\n"));
  assert.equal(result.stdout, "A\0B");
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
      assert.equal(question.topic, original.topic);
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
