// Compile the same reference implementations the browser presents.
import { writeFileSync, mkdirSync } from "node:fs";
import { lockfree } from "../src/course/lockfree";

mkdirSync("instance", { recursive: true });
const implementations = lockfree.map((lesson) => lesson.drill.solution);
writeFileSync("instance/concurrency.hpp", implementations.join("\n\n"));
