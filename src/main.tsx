import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Bookmark,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CodeXml,
  Route,
  Flame,
  LogOut,
  Menu,
  Search,
  Waypoints,
  X,
  Brain,
  CircleHelp,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import {
  currentKeys,
  pageRoute,
  routeTrack,
  tracks,
  type Track,
} from "./course/tracks";
import { lessonPhase, mlPhases } from "./course/ml";
import { mlReferences, references } from "./course/references";
import type { CourseLesson, LessonSection } from "./course/model";
import { SectionBody } from "./LessonContent";

import {
  completed,
  nextStep,
  streak,
  useProgress,
  type Progress,
} from "./progress";
import { Path, Curriculum } from "./Path";
import { Study } from "./Study";
import { GeneralQuiz, GeneralQuizStart } from "./GeneralQuiz";
import "./style.css";

const pages = [
  { id: "path", label: "Learning path", icon: Waypoints },
  { id: "quizzes", label: "Quizzes", icon: Brain },
  { id: "drills", label: "Coding drills", icon: CodeXml },
  { id: "reference", label: "Quick reference", icon: BookOpen },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "progress", label: "Progress", icon: ChartNoAxesColumn },
];
const stageIcons = [BookOpen, CircleHelp, CodeXml];
function Logo() {
  return (
    <a className="brand" href="#path">
      <svg
        width="31"
        height="31"
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M1 8 16 0 31 8 16 16ZM1 12 14 19V32L1 25ZM18 19 31 12V21L18 28Z" />
      </svg>
      Paranoia
    </a>
  );
}

function Library({
  page,
  data,
  onChoose,
  query = "",
  track,
  scope,
}: {
  page: string;
  data: Progress;
  onChoose?: () => void;
  query?: string;
  track: Track;
  scope?: CourseLesson[];
}) {
  const { lessons, modules } = tracks[track];
  const title = (lesson: CourseLesson) =>
    "scenario" in lesson
      ? lesson.scenario.title
      : "drill" in lesson
        ? lesson.drill.title
        : lesson.title;
  const list = (scope ?? lessons).filter((l) =>
    page === "bookmarks"
      ? data.bookmarks?.includes(l.id)
      : [
          l.title,
          l.summary,
          title(l),
          modules.find((m) => m.lessons.some((lesson) => lesson.id === l.id))
            ?.name,
          track === "ml" ? lessonPhase(l.id)?.name : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="library">
      {list.length === 0 && (
        <p>
          {page === "bookmarks"
            ? "Use the bookmark button in a lesson to save it here."
            : "No matching lessons. Try a different topic."}
        </p>
      )}
      {list.map((l) => {
        const stage = page === "drills" ? 2 : page === "quizzes" ? 1 : 0;
        const key = l.id + "/" + stage;
        const Icon = track === "aws" && stage === 2 ? Route : stageIcons[stage];
        return (
          <a key={key} href={"#" + key} onClick={onChoose}>
            <Icon size={19} />
            <span>
              {stage === 2 ? title(l) : l.title}
              <small>
                {stage === 2
                  ? l.title
                  : stage === 1
                    ? l.quiz.length + " questions"
                    : l.minutes + " min"}
              </small>
            </span>
            {data.done?.includes(key) && <Check className="passed" size={18} />}
            <ChevronRight size={18} />
          </a>
        );
      })}
    </div>
  );
}

function Reference({ sections }: { sections: LessonSection[] }) {
  return (
    <div className="reading">
      {sections.map((section) => (
        <section key={section.id}>
          <h2>{section.title}</h2>
          <SectionBody section={section} />
        </section>
      ))}
    </div>
  );
}

function Workspace() {
  const { data, error, update, saving, retry } = useProgress();
  const [route, setRoute] = useState(location.hash.slice(1));
  const [menu, setMenu] = useState(false);
  const search = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const track = routeTrack(route);
  const { lessons, stages, prefix } = tracks[track];
  const section = route.startsWith(prefix) ? route.slice(prefix.length) : route;
  const [id, index] = section.split("/");
  const currentKey = currentKeys[track];
  const phase =
    track === "ml" ? mlPhases.find((item) => item.id === id) : undefined;
  const phaseLessons = phase?.modules.flatMap((module) => module.lessons) ?? [];
  const savedStep = data?.mlCurrent;
  const pending = data && nextStep(data, phaseLessons);
  const resume =
    savedStep &&
    !data?.done?.includes(savedStep) &&
    phaseLessons.some((item) => item.id === savedStep.split("/")[0])
      ? savedStep
      : pending;
  const lesson = lessons.find((l) => l.id === id);
  const stage = Number(index);
  const validStage =
    String(stage) === index &&
    Number.isInteger(stage) &&
    stage >= 0 &&
    stage < stages.length;
  const visiblePages = pages.filter(
    (item) => track !== "ml" || item.id !== "drills",
  );
  const page =
    visiblePages.find((p) => (phase && index ? index : id) === p.id) ??
    pages[0];
  const openSearch = () => {
    setQuery("");
    setMenu(false);
    search.current?.showModal();
  };

  useEffect(() => {
    function navigate() {
      setRoute(location.hash.slice(1));
      setMenu(false);
      window.scrollTo(0, 0);
    }
    function keyboard(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(false);
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        openSearch();
      }
    }
    window.addEventListener("hashchange", navigate);
    window.addEventListener("keydown", keyboard);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", keyboard);
    };
  }, []);

  useEffect(() => {
    if (
      data &&
      lesson &&
      validStage &&
      !data.done?.includes(route) &&
      data[currentKey] !== route
    )
      update({ [currentKey]: route });
  }, [route, !!data]);

  if (!data)
    return (
      <main>
        {error ? (
          <button onClick={() => location.reload()}>{error}</button>
        ) : (
          "Loading your workspace…"
        )}
      </main>
    );
  const days = streak(data.days);
  return (
    <>
      {menu && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <Logo />
        <nav onClick={() => setMenu(false)}>
          {visiblePages.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={
                "#" +
                pageRoute(
                  track,
                  phase && ["quizzes", "reference"].includes(id)
                    ? phase.id + "/" + id
                    : id,
                )
              }
              aria-current={id === page.id ? "page" : undefined}
            >
              {track === "aws" && id === "drills" ? (
                <Route size={19} />
              ) : (
                <Icon size={19} />
              )}
              {track === "aws" && id === "drills" ? "Scenarios" : label}
            </a>
          ))}
        </nav>
        <div className="profile">
          <span className="avatar">H</span>
          <div>
            Haris<small>Personal workspace</small>
          </div>
          <form method="post" action="/logout">
            <button
              className="icon"
              title="Sign out"
              aria-label="Sign out"
              disabled={saving}
            >
              <LogOut size={18} />
            </button>
          </form>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="icon mobile"
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <Logo />
          <button
            className="search"
            onClick={openSearch}
            aria-label="Search lessons"
          >
            <Search size={17} />
            <span>Search lessons...</span>
            <kbd>Ctrl K</kbd>
          </button>
          {saving && !error && <small className="saving">Saving…</small>}
          <div
            className="streak"
            title="Complete a step each day to build your streak"
          >
            <Flame size={18} />
            {days} day streak
          </div>
        </header>
        <main>
          {error && (
            <div className="warning" role="alert">
              {error} <button onClick={retry}>Retry</button>{" "}
              <button onClick={() => location.reload()}>Reload</button>
            </div>
          )}
          <nav className="tabs track-tabs" aria-label="Learning tracks">
            {(Object.keys(tracks) as Track[]).map((item) => (
              <a
                key={item}
                href={
                  "#" +
                  pageRoute(
                    item,
                    item === "ml" && page.id === "drills" ? "path" : page.id,
                  )
                }
                aria-current={item === track ? "page" : undefined}
              >
                {tracks[item].label}
              </a>
            ))}
          </nav>
          {lesson ? (
            <Study
              key={route}
              lesson={lesson}
              stage={validStage ? stage : 0}
              track={track}
              data={data}
              update={update}
            />
          ) : track !== "ml" && section === "quizzes/general" ? (
            <GeneralQuiz
              key={track}
              data={data}
              update={update}
              track={track}
            />
          ) : track === "ml" && phase ? (
            <>
              <a className="subtle" href="#ml/path">
                ML learning path
              </a>
              <h1>{phase.name}</h1>
              <nav className="tabs phase-tabs" aria-label="Phase resources">
                {[
                  ["", "Lessons"],
                  ["/quizzes", "Quizzes"],
                  ["/reference", "Quick reference"],
                ].map(([suffix, label]) => (
                  <a
                    key={suffix}
                    href={"#ml/" + phase.id + suffix}
                    aria-current={
                      route === "ml/" + phase.id + suffix ? "page" : undefined
                    }
                  >
                    {label}
                  </a>
                ))}
              </nav>
              {index === "reference" ? (
                <Reference sections={mlReferences[phase.id]} />
              ) : index === "quizzes" ? (
                <Library
                  page="quizzes"
                  data={data}
                  track={track}
                  scope={phaseLessons}
                />
              ) : (
                <>
                  <p>{phase.description}</p>
                  {resume && (
                    <p>
                      <a className="primary" href={"#" + resume}>
                        {savedStep === resume
                          ? "Resume study"
                          : "Continue phase"}{" "}
                        <ChevronRight size={17} />
                      </a>
                    </p>
                  )}
                  <Curriculum
                    key={phase.id}
                    data={data}
                    track={track}
                    modules={phase.modules}
                  />
                </>
              )}
            </>
          ) : track === "ml" &&
            ["path", "reference", "quizzes"].includes(page.id) ? (
            <>
              <h1>{page.id === "path" ? "Machine learning" : page.label}</h1>
              <div className="library">
                {mlPhases.map((item) => {
                  const list = item.modules.flatMap((module) => module.lessons);
                  return (
                    <a
                      key={item.id}
                      href={
                        "#ml/" +
                        item.id +
                        (page.id === "path" ? "" : "/" + page.id)
                      }
                    >
                      <BookOpen size={19} />
                      <span>
                        {item.name}
                        <small>
                          {completed(data, list)} /{" "}
                          {list.length * stages.length} steps complete
                        </small>
                      </span>
                      <ChevronRight size={18} />
                    </a>
                  );
                })}
              </div>
            </>
          ) : page.id === "reference" && track !== "ml" ? (
            <article>
              <h1>{tracks[track].label} quick reference</h1>
              <Reference sections={references[track]} />
            </article>
          ) : page.id === "path" ? (
            <Path key={track} data={data} track={track} />
          ) : (
            <>
              <h1>
                {track === "aws" && page.id === "drills"
                  ? "Scenarios"
                  : page.label}
              </h1>
              {page.id === "quizzes" && track !== "ml" && (
                <GeneralQuizStart data={data} update={update} track={track} />
              )}
              {page.id === "progress" ? (
                <>
                  <p>
                    {completed(data, lessons)} of{" "}
                    {lessons.length * stages.length} steps complete across{" "}
                    {data.days?.length ?? 0} study days in this workspace.
                  </p>
                  <div className="stats">
                    {stages.map((s, i) => (
                      <div key={s}>
                        {s}
                        <strong>
                          {
                            lessons.filter((l) =>
                              data.done?.includes(l.id + "/" + i),
                            ).length
                          }{" "}
                          / {lessons.length}
                        </strong>
                      </div>
                    ))}
                  </div>
                  {track === "ml" ? (
                    <a className="subtle" href="#ml/path">
                      View phases <ChevronRight size={16} />
                    </a>
                  ) : (
                    <Curriculum key={track} data={data} track={track} />
                  )}
                </>
              ) : (
                <Library page={page.id} data={data} track={track} />
              )}
            </>
          )}
        </main>
      </div>
      <dialog ref={search} aria-label="Search lessons">
        <div className="search-line">
          <Search size={18} />
          <input
            autoFocus
            placeholder="Search this track"
            aria-label="Search this track"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="icon"
            aria-label="Close"
            onClick={() => search.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <Library
          data={data}
          page="search"
          track={track}
          query={query}
          onChoose={() => search.current?.close()}
        />
      </dialog>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Workspace />);
