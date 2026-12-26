import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { CourseLesson, LessonSection } from "./course/model";
import { Code } from "./Code";

function Layout() {
  const [compact, setCompact] = useState(false);
  const bytes = compact ? "PPPPsv--" : "s---PPPPv---";
  return (
    <section className="layout">
      <div className="split">
        <strong>{bytes.length} bytes</strong>
        <button onClick={() => setCompact(!compact)}>
          {compact ? "Restore order" : "Move price first"}{" "}
          <RotateCcw size={14} />
        </button>
      </div>
      <div className="bytes">
        {[...bytes].map((char, i) => (
          <span key={i} className={"byte b" + char}>
            {char === "-" ? "" : char}
            <small>{i}</small>
          </span>
        ))}
      </div>
      <small>P = price · s = side · v = venue · Empty bytes are padding</small>
    </section>
  );
}

const raw = ["A", "\\0", "B", "X", "\\0"];

function ViewBytes() {
  const [cString, setCString] = useState(false);
  const count = cString ? 1 : 3;

  return (
    <section className="layout view-bytes" aria-label="Bytes in the field">
      <div className="byte-controls">
        <button aria-pressed={!cString} onClick={() => setCString(false)}>
          v.size()
        </button>
        <button aria-pressed={cString} onClick={() => setCString(true)}>
          strlen(v.data())
        </button>
      </div>
      <div className="bytes">
        {raw.map((value, i) => (
          <span key={i} className={i < count ? "byte bP" : "byte"}>
            {value}
            <small>{i}</small>
          </span>
        ))}
      </div>
      <small aria-live="polite">
        {cString
          ? "1 byte. The C string ends at offset 1. The zero marks the end and is excluded from the count."
          : "3 bytes. The view includes offsets 0, 1 and 2. The zero counts as a byte."}
      </small>
    </section>
  );
}

function Paragraph({ text }: { text: string }) {
  return (
    <p>
      {text
        .split("`")
        .map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part))}
    </p>
  );
}

export function SectionBody({ section }: { section: LessonSection }) {
  return section.blocks.map((block, i) => {
    if (typeof block === "string") {
      return <Paragraph key={i} text={block} />;
    }
    if ("code" in block) {
      return <Code key={i} source={block.code} />;
    }
    if ("diagram" in block) {
      return block.diagram === "layout" ? (
        <Layout key={i} />
      ) : (
        <ViewBytes key={i} />
      );
    }
    return (
      <details key={i} className="prediction">
        <summary>
          <span>Predict the result</span>
          {block.predict}
        </summary>
        <Paragraph text={block.explanation} />
      </details>
    );
  });
}

export function LessonContent({ lesson }: { lesson: CourseLesson }) {
  return (
    <>
      <Paragraph text={lesson.intro} />
      {lesson.sections.map((section) => (
        <section key={section.id}>
          <h2>{section.title}</h2>
          <SectionBody section={section} />
        </section>
      ))}
      <h2>{"scenario" in lesson ? "Try it on paper" : "Try it locally"}</h2>
      <Paragraph text={lesson.experiment} />
    </>
  );
}
