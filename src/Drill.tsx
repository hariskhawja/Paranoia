import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Play, RotateCcw, Square } from "lucide-react";
import { testProgram, type Lesson } from "./course/model";
import { finish, type Progress, type Update } from "./progress";
import { Code } from "./Code";

type Report = {
  pass: boolean;
  code?: number;
  message?: string;
  status?: string;
};

export function Drill({
  lesson,
  data,
  update,
  next,
}: {
  lesson: Lesson;
  data: Progress;
  update: Update;
  next?: Lesson;
}) {
  const { id, drill } = lesson;
  const source = data.drafts?.[id] ?? drill.starter;
  const [report, setReport] = useState<Report>();
  const [status, setStatus] = useState("");
  const worker = useRef<Worker | null>(null);
  const timeout = useRef(0);
  const latest = useRef(data);
  latest.current = data;

  function stop() {
    worker.current?.terminate();
    worker.current = null;
    clearTimeout(timeout.current);
    setStatus("");
  }
  useEffect(() => () => stop(), []);

  function run() {
    setReport(undefined);
    setStatus("Starting Clang…");
    const runner = new Worker(new URL("./compiler.ts", import.meta.url), {
      type: "module",
    });
    worker.current = runner;
    function fail(message: string) {
      stop();
      setReport({ pass: false, message });
    }
    runner.onerror = () =>
      fail("The compiler stopped. Reload this page and try again.");
    runner.onmessage = (event: MessageEvent<Report>) => {
      const result = event.data;
      if (result.status) {
        setStatus(result.status);
        return;
      }
      stop();
      setReport(result);
      if (result.pass) update(finish(latest.current, id + "/2"));
    };
    timeout.current = window.setTimeout(
      () =>
        fail("Time limit reached. Check your connection and loop conditions."),
      60000,
    );
    runner.postMessage(testProgram(drill, source));
  }
  function edit(value: string) {
    stop();
    setReport(undefined);
    update({ drafts: { ...data.drafts, [id]: value } });
  }
  return (
    <section className="drill">
      <h2>{drill.title}</h2>
      <p>{drill.task}</p>
      <div className="split">
        <small>main.cpp · C++20</small>
        <button
          className="subtle"
          disabled={drill.starter === source}
          onClick={() => {
            if (confirm("Replace your code with the starter?"))
              edit(drill.starter);
          }}
        >
          <RotateCcw size={15} />
          Reset
        </button>
      </div>
      <Code source={source} onEdit={edit} />
      <div className="action-line">
        {status ? (
          <button className="primary" onClick={stop}>
            <Square size={15} />
            Stop
          </button>
        ) : (
          <button className="primary" onClick={run}>
            <Play size={16} />
            Run tests
          </button>
        )}
        <small role="status">
          {status || "Runs in your browser. First download is about 29 MB."}
        </small>
      </div>
      <div aria-live="polite">
        {report && (
          <div className={"result " + (report.pass ? "success" : "failure")}>
            <strong>
              {report.pass
                ? "All tests passed"
                : report.code === null
                  ? "Compilation failed"
                  : "Tests did not pass"}
            </strong>
            {report.message && <pre>{report.message}</pre>}
            {!!report.code && (
              <p>
                {drill.checks[report.code - 1]?.[0] ??
                  "Program exited unexpectedly."}
              </p>
            )}
            {report.pass && (
              <a href={next ? "#" + next.id + "/0" : "#progress"}>
                {next ? "Next lesson" : "View progress"}
                <ArrowRight size={16} />
              </a>
            )}
          </div>
        )}
      </div>
      <details>
        <summary>Test cases</summary>
        {drill.checks.map(([name], index) => (
          <p key={name}>
            {report?.pass || index + 1 < (report?.code ?? 0) ? (
              <Check size={15} />
            ) : null}{" "}
            {name}
          </p>
        ))}
      </details>
      <details>
        <summary>Hint</summary>
        <p>{drill.hint}</p>
      </details>
      <details>
        <summary>Reference solution</summary>
        <Code source={drill.solution} />
      </details>
    </section>
  );
}
