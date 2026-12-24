import { memory } from "./memory";
import { moves } from "./moves";
import { containers } from "./containers";
import { templates } from "./templates";
import { concurrency } from "./concurrency";
import { latency } from "./latency";
import { allocators } from "./allocators";
import { assembly } from "./assembly";
import { simd } from "./simd";
import { lockfree } from "./lockfree";
import { feed } from "./feed";

export const modules = [
  { name: "Memory & object layout", lessons: memory },
  { name: "Ownership & move semantics", lessons: moves },
  { name: "Containers & algorithms", lessons: containers },
  { name: "Templates & compile-time programming", lessons: templates },
  { name: "Concurrency & atomics", lessons: concurrency },
  { name: "Low-latency engineering", lessons: latency },
  { name: "Allocators & memory resources", lessons: allocators },
  { name: "Assembly & compiler output", lessons: assembly },
  { name: "SIMD & vectorization", lessons: simd },
  { name: "Lock-free programming", lessons: lockfree },
  { name: "Market data & order books", lessons: feed },
];
export const lessons = modules.flatMap((m) => m.lessons);
export const stages = ["Lesson", "Quiz", "Coding drill"] as const;
