import { useEffect, useRef } from "react";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
} from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { oneDark } from "@codemirror/theme-one-dark";

export function Code({
  source,
  onEdit,
}: {
  source: string;
  onEdit?: (value: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const callback = useRef(onEdit);
  callback.current = onEdit;

  useEffect(() => {
    const editable = !!callback.current;
    const view = new EditorView({
      parent: root.current!,
      doc: source,
      extensions: [
        cpp(),
        oneDark,
        EditorState.tabSize.of(4),
        EditorView.contentAttributes.of({
          "aria-label": editable ? "C++ editor" : "C++ example",
        }),
        editable
          ? [
              history(),
              lineNumbers(),
              highlightActiveLine(),
              keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
              EditorView.updateListener.of((update) => {
                if (update.docChanged)
                  callback.current?.(update.state.doc.toString());
              }),
            ]
          : [
              EditorState.readOnly.of(true),
              EditorView.editable.of(false),
              EditorView.lineWrapping,
            ],
      ],
    });
    editor.current = view;
    return () => view.destroy();
  }, []);

  useEffect(() => {
    const view = editor.current;
    if (view && source !== view.state.doc.toString()) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: source },
      });
    }
  }, [source]);
  return <div className="code" ref={root} />;
}
