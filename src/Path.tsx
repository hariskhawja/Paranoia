import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  CodeXml,
  Cloud,
  Route,
  Layers,
  Boxes,
  Braces,
  Cpu,
  Timer,
  Network,
  CircleHelp,
  MemoryStick,
  Terminal,
  Columns3,
  Unplug,
  ChartCandlestick,
} from "lucide-react";
import { currentKeys, tracks, type Track } from "./course/tracks";
import {
  stepCount,
  type CourseLesson,
  type CourseModule,
} from "./course/model";
import { completed, nextStep, type Progress } from "./progress";
import { MemoryStack } from "./MemoryStack";
const symbols = [
  Layers,
  Boxes,
  Network,
  Braces,
  Cpu,
  Timer,
  MemoryStick,
  Terminal,
  Columns3,
  Unplug,
  ChartCandlestick,
];
const stageIcons = [BookOpen, CircleHelp, CodeXml];

function PathProgress({
  data,
  list,
}: {
  data: Progress;
  list: CourseLesson[];
}) {
  const done = completed(data, list);
  const total = list.reduce((sum, lesson) => sum + stepCount(lesson), 0);
  return (
    <div className="meter">
      <progress value={done} max={total} aria-label="Steps completed" />
      <span>
        {done} / {total}
      </span>
    </div>
  );
}

export function Curriculum({
  data,
  track,
  modules = tracks[track].modules,
}: {
  data: Progress;
  track: Track;
  modules?: CourseModule[];
}) {
  const { stages } = tracks[track];
  const [open, setOpen] = useState<number[]>([]);
  const expanded = open.length === modules.length;
  return (
    <section>
      <div className="section-heading">
        <h2>
          Modules <span className="count">{modules.length}</span>
        </h2>
        <button
          className="subtle"
          onClick={() => setOpen(expanded ? [] : modules.map((_, i) => i))}
        >
          {expanded ? "Collapse" : "Expand"} all{" "}
          <ChevronDown className={expanded ? "up" : ""} size={16} />
        </button>
      </div>
      <div className="modules">
        {modules.map(({ name, lessons: list }, i) => {
          const Icon = symbols[i] ?? BookOpen;
          const visible = open.includes(i);
          return (
            <div className="module" key={name}>
              <button
                className="module-row"
                aria-expanded={visible}
                onClick={() =>
                  setOpen(visible ? open.filter((n) => n !== i) : [...open, i])
                }
              >
                <span className={"symbol color-" + (i % 6)}>
                  <Icon size={22} />
                </span>
                <span className="module-title">
                  <strong>{name}</strong>
                  <span className="meta">
                    {list.length} lessons <i /> {list.length} quizzes
                    {track !== "ml" && (
                      <>
                        {" "}
                        <i /> {list.length}{" "}
                        {track === "aws" ? "scenarios" : "drills"}
                      </>
                    )}
                  </span>
                </span>
                <PathProgress list={list} data={data} />
                <ChevronDown className={visible ? "up" : ""} size={18} />
              </button>
              {visible && (
                <div className="units">
                  {list.map((lesson) => (
                    <div key={lesson.id} className="unit">
                      <a href={"#" + lesson.id + "/0"}>{lesson.title}</a>
                      <div className="shortcuts">
                        {stages.map((label, idx) => {
                          const key = lesson.id + "/" + idx;
                          const Step = data.done?.includes(key)
                            ? Check
                            : track === "aws" && idx === 2
                              ? Route
                              : stageIcons[idx];
                          return (
                            <a
                              key={key}
                              href={"#" + key}
                              className={Step === Check ? "passed" : ""}
                            >
                              <Step size={15} />
                              {label}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Path({ data, track }: { data: Progress; track: Track }) {
  const { lessons, modules } = tracks[track];
  const current = data[currentKeys[track]];
  const first = lessons[0].id + "/0";
  const pending = nextStep(data, lessons);
  const step =
    pending && current && !data.done?.includes(current) ? current : pending;
  const [id, stage] = (step ?? first).split("/");
  const lesson = lessons.find((l) => l.id === id) ?? lessons[0];
  const unit = modules.findIndex((m) =>
    m.lessons.some((item) => item.id === lesson.id),
  );

  const label = ["lesson", "quiz", track === "aws" ? "scenario" : "drill"][
    Number(stage)
  ];
  const duration = [lesson.minutes, 3, track === "aws" ? 4 : 10][Number(stage)];
  const inProgress =
    (stage === "1" && data.responses?.[id]?.length) ||
    (stage === "2" && track === "cpp" && data.drafts?.[id] !== undefined);
  const action = inProgress ? "Resume" : "Start";
  return (
    <>
      <div className="heading">
        <h1>Learning path</h1>
        <div className="overall">
          <PathProgress data={data} list={lessons} />
          <span>steps complete</span>
        </div>
      </div>
      <section className={track === "aws" ? "feature aws-feature" : "feature"}>
        {track === "cpp" && <MemoryStack />}
        <div className="feature-copy">
          <h2>{pending ? lesson.title : "Learning path complete"}</h2>
          <div className="context">
            {track === "aws" ? <Cloud size={16} /> : <BookOpen size={16} />}{" "}
            Module {String(unit + 1).padStart(2, "0")} <span>/</span> Lesson{" "}
            {modules[unit].lessons.findIndex((item) => item.id === lesson.id) +
              1}
            <span className="time">
              <Clock3 size={15} />
              {duration} min
            </span>
          </div>
          <p>
            {pending
              ? lesson.summary
              : "You’ve completed every step in this track. Revisit a module to practice again."}
          </p>
          <div className="action-line">
            <a className="primary" href={"#" + (step ?? first)}>
              {pending ? action + " " + label : "Review path"}
              <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>
      <Curriculum data={data} track={track} />
    </>
  );
}
