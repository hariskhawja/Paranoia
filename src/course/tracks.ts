import { awsLessons, awsModules } from "./aws";
import { lessons, modules, stages } from "./index";

export const tracks = {
  cpp: { label: "C++", lessons, modules, stages, prefix: "" },
  aws: {
    label: "AWS",
    lessons: awsLessons,
    modules: awsModules,
    stages: ["Lesson", "Quiz", "Scenario"] as const,
    prefix: "aws/",
  },
} as const;

export type Track = keyof typeof tracks;

export function pageRoute(track: Track, page: string) {
  return tracks[track].prefix + page;
}
