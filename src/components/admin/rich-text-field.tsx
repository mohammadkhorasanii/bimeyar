"use client";

import { useId, useRef, type ClipboardEvent, type MouseEvent } from "react";
import { articleBodyClassName } from "@/lib/article-body";
import { simplifyHtml } from "@/lib/simplify-html";

const tools = [
  { label: "تیتر", command: "formatBlock", value: "h2" },
  { label: "تیتر کوچک", command: "formatBlock", value: "h3" },
  { label: "متن ساده", command: "formatBlock", value: "p" },
  { label: "پررنگ", command: "bold" },
  { label: "فهرست", command: "insertUnorderedList" },
  { label: "فهرست شماره‌دار", command: "insertOrderedList" },
];

/**
 * A small editor whose HTML is submitted under `name`. The backend sanitizes
 * what it receives, so the clean-up here only keeps the text tidy.
 *
 * `document.execCommand` is deprecated, but every browser supports it and
 * nothing has replaced it.
 */
export function RichTextField({
  label,
  name,
  defaultValue = "",
  error,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  error?: string;
}) {
  const id = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function update() {
    const editor = editorRef.current;
    if (!editor || !inputRef.current) return;
    const isEmpty = !editor.textContent?.trim();
    inputRef.current.value = isEmpty ? "" : simplifyHtml(editor.innerHTML);
  }

  function run(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    update();
  }

  function addLink() {
    const url = window.prompt("نشانی لینک را وارد کنید:", "https://")?.trim();
    if (url && /^(https?:\/\/|mailto:|tel:)\S+$/.test(url)) {
      run("createLink", url);
    }
  }

  function handlePaste(event: ClipboardEvent) {
    const html = event.clipboardData.getData("text/html");
    if (!html) return;
    event.preventDefault();
    document.execCommand("insertHTML", false, simplifyHtml(html));
    update();
  }

  return (
    <div>
      <p id={`${id}-label`} className="mb-1 font-semibold text-navy-950">
        {label}
      </p>
      <input
        ref={inputRef}
        type="hidden"
        name={name}
        defaultValue={defaultValue}
      />
      <div className="rounded-md border border-slate-500 bg-white">
        <div
          role="group"
          aria-label="ابزار متن"
          className="flex flex-wrap gap-1 border-b border-line p-2"
        >
          {tools.map(({ label, command, value }) => (
            <Tool key={label} onClick={() => run(command, value)}>
              {label}
            </Tool>
          ))}
          <Tool onClick={addLink}>لینک</Tool>
          <Tool onClick={() => run("unlink")}>حذف لینک</Tool>
        </div>
        <div
          ref={editorRef}
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          className={`max-h-[32rem] min-h-60 overflow-y-auto p-4 ${articleBodyClassName}`}
          // Makes the browser use paragraphs from the first line on.
          dangerouslySetInnerHTML={{ __html: defaultValue || "<p><br></p>" }}
          onFocus={() =>
            document.execCommand("defaultParagraphSeparator", false, "p")
          }
          onInput={update}
          onPaste={handlePaste}
        />
      </div>
      <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
        می‌توانید متن را از Word هم بچسبانید. رنگ و اندازه قلم حذف می‌شود و متن
        ظاهر خود سایت را می‌گیرد.
      </p>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function Tool({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      // Keeps the selection in the text.
      onMouseDown={(event: MouseEvent) => event.preventDefault()}
      onClick={onClick}
      className="min-h-10 rounded-md px-3 font-medium text-navy-900 hover:bg-navy-100"
    >
      {children}
    </button>
  );
}
