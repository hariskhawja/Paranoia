import { useEffect, useRef, useState } from "react";
import { lessons } from "./course";
import { stepCount, type CourseLesson } from "./course/model";
import { currentKeys, routeTrack, tracks } from "./course/tracks";
import type { GeneralRound } from "./quizRounds";

export interface Progress {
  general?: GeneralRound;
  awsGeneral?: GeneralRound;
  awsCurrent?: string;
  mlCurrent?: string;
  done?: string[];
  bookmarks?: string[];
  drafts?: Record<string, string>;
  responses?: Record<string, number[]>;
  current?: string;
  days?: string[];
}
type Snapshot = { revision: number; data: Progress };
export type Update = (patch: Partial<Progress>) => void;

export function dateKey(day: Date) {
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].join("-");
}

export function streak(days: string[] = []) {
  const today = new Date();
  if (!days.includes(dateKey(today))) today.setDate(today.getDate() - 1);
  let count = 0;
  while (days.includes(dateKey(today))) {
    count++;
    today.setDate(today.getDate() - 1);
  }
  return count;
}

export function completed(data: Progress, list: CourseLesson[] = lessons) {
  return list.flatMap(stepKeys).filter((key) => data.done?.includes(key))
    .length;
}

export function nextStep(data: Progress, list: CourseLesson[] = lessons) {
  return list.flatMap(stepKeys).find((key) => !data.done?.includes(key));
}

function stepKeys(lesson: CourseLesson) {
  return Array.from(
    { length: stepCount(lesson) },
    (_, index) => lesson.id + "/" + index,
  );
}

export function finish(data: Progress, key: string) {
  const today = dateKey(new Date());
  const done = Array.from(new Set([...(data.done ?? []), key]));
  const track = routeTrack(key);
  return {
    done,
    days: Array.from(new Set([...(data.days ?? []), today])),
    [currentKeys[track]]: nextStep({ done }, tracks[track].lessons),
  };
}

export function useProgress() {
  const [data, setData] = useState<Progress>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const revision = useRef(0);
  const latest = useRef<Progress>({});
  const pending = useRef(false);
  const busy = useRef(false);
  const timer = useRef<number>(0);

  async function read() {
    if (busy.current || pending.current) return;
    const before = revision.current;
    try {
      const response = await fetch("/api/progress");
      if (response.status === 401) {
        location.replace("/login");
        return;
      }
      if (!response.ok) throw new Error();
      const snapshot: Snapshot = await response.json();
      if (pending.current || busy.current || before !== revision.current)
        return;
      revision.current = snapshot.revision;
      latest.current = snapshot.data;
      setData(snapshot.data);
      setError("");
    } catch {
      setError("Could not load progress. Check your connection and reload.");
    }
  }

  async function save() {
    if (busy.current || !pending.current) return;
    busy.current = true;
    pending.current = false;
    const data = latest.current;
    try {
      const response = await fetch("/api/progress", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: revision.current, data }),
      });
      if (!response.ok) {
        if (response.status === 409)
          throw new Error(
            "Another device saved newer work. Copy your changes before reloading.",
          );
        if (response.status === 401)
          throw new Error(
            "Your session expired. Copy any unsaved code before signing in again.",
          );
        throw new Error();
      }
      revision.current = (await response.json()).revision;
      setError("");
      busy.current = false;
      if (pending.current) void save();
      else setSaving(false);
    } catch (e) {
      pending.current = true;
      busy.current = false;
      setError(
        e instanceof Error && e.message && !(e instanceof TypeError)
          ? e.message
          : "Changes unsaved. Check your connection and retry.",
      );
    }
  }

  function update(patch: Partial<Progress>) {
    latest.current = { ...latest.current, ...patch };
    setData(latest.current);
    pending.current = true;
    setSaving(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(save, patch.drafts ? 400 : 0);
  }

  useEffect(() => {
    void read();
    const sync = () => {
      if (document.hidden) void save();
      else void read();
    };
    function guard(e: BeforeUnloadEvent) {
      if (pending.current || busy.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("beforeunload", guard);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("beforeunload", guard);
    };
  }, []);
  return { data, update, error, saving, retry: save };
}
