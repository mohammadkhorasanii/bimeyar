"use client";

import { useRef, useState, type KeyboardEvent, type SubmitEvent } from "react";
import { UploadList } from "@/components/files/file-picker";
import { useUploads } from "@/components/files/use-uploads";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-field";
import { FILE_TYPES } from "@/lib/api/files";
import type { PendingMessage } from "@/lib/chat";
import { formatNumber } from "@/lib/format";

const MAX_FILES = 5;
const MAX_LENGTH = 4000;

export function Composer({
  onType,
  onSend,
}: {
  onType: () => void;
  onSend: (body: string, files: PendingMessage["files"]) => void;
}) {
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const { uploads, add, remove, clear } = useUploads("chat");
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function findProblem(): string {
    if (uploads.length > MAX_FILES) {
      return `در هر پیام حداکثر ${formatNumber(MAX_FILES)} فایل می‌فرستید. بقیه را حذف کنید.`;
    }
    if (uploads.some((upload) => upload.error)) {
      return "فایلی را که بارگذاری نشد حذف کنید.";
    }
    if (uploads.some((upload) => !upload.fileId)) {
      return "صبر کنید تا بارگذاری فایل‌ها تمام شود.";
    }
    return body.trim() || uploads.length > 0 ? "" : "پیام خود را بنویسید.";
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = findProblem();
    setMessage(problem);
    if (problem) return;
    onSend(
      body.trim(),
      uploads.flatMap(({ fileId, name }) =>
        fileId ? [{ id: fileId, name }] : [],
      ),
    );
    setBody("");
    clear();
  }

  function handleKeyDown(event: KeyboardEvent) {
    // On a touch screen Enter is the only way to start a new line.
    const hasKeyboard = matchMedia("(pointer: fine)").matches;
    if (event.key !== "Enter" || event.shiftKey || !hasKeyboard) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid gap-3">
      <TextArea
        label="پیام شما"
        rows={3}
        maxLength={MAX_LENGTH}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setMessage("");
          onType();
        }}
        onKeyDown={handleKeyDown}
      />
      <UploadList uploads={uploads} onRemove={remove} />
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={FILE_TYPES.join(",")}
        onChange={(event) => {
          add(Array.from(event.target.files ?? []));
          setMessage("");
          // Lets the same file be chosen again after it was removed.
          event.target.value = "";
        }}
      />
      <p role="alert" className="font-medium text-red-700 empty:hidden">
        {message}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">ارسال پیام</Button>
        <Button variant="outline" onClick={() => inputRef.current?.click()}>
          افزودن فایل
        </Button>
        <p className="text-sm text-muted">
          فایل JPG، PNG یا PDF تا ۱۰ مگابایت
          <span className="hidden pointer-fine:inline">
            . ارسال با Enter، خط تازه با Shift+Enter
          </span>
        </p>
      </div>
    </form>
  );
}
