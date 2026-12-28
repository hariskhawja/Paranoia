import { mlLessons, mlModules } from "./ml";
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
  ml: {
    label: "ML",
    lessons: mlLessons,
    modules: mlModules,
    stages: ["Lesson", "Quiz"] as const,
    prefix: "ml/",
  },
} as const;

export const currentKeys = {
  cpp: "current",
  aws: "awsCurrent",
  ml: "mlCurrent",
} as const;

export function routeTrack(route: string): Track {
  if (/^ml(?:\/|-|$)/.test(route)) return "ml";
  if (/^aws(?:\/|-|$)/.test(route)) return "aws";
  return "cpp";
}

export type Track = keyof typeof tracks;

export function pageRoute(track: Track, page: string) {
  return tracks[track].prefix + page;
}
