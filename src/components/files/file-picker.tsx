"use client";

import { useId, useRef, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { FILE_TYPES } from "@/lib/api/files";
import { formatFileSize, formatNumber } from "@/lib/format";
import { MAX_FILES, type Upload } from "./use-uploads";

export function FilePicker({
  uploads,
  onAdd,
  onRemove,
  error,
}: {
  uploads: Upload[];
  onAdd: (files: File[]) => void;
  onRemove: (key: number) => void;
  error?: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onAdd(Array.from(event.target.files ?? []));
    // Lets the same file be chosen again after it was removed.
    event.target.value = "";
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="mb-1 font-semibold text-navy-950">
        مدارک (اختیاری)
      </p>
      <p id={`${id}-hint`} className="mb-3 text-sm text-muted">
        تا {formatNumber(MAX_FILES)} فایل JPG، PNG یا PDF، هر کدام حداکثر ۱۰
        مگابایت. فقط شما، مشاور و مدیر سایت آن‌ها را می‌بینید.
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={FILE_TYPES.join(",")}
        onChange={handleChange}
      />
      {uploads.length > 0 && (
        <ul className="mb-4 divide-y divide-line border-y border-line">
          {uploads.map((upload) => (
            <li
              key={upload.key}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div className="min-w-0 flex-1 break-words">
                <bdi>{upload.name}</bdi>
                <UploadStatus upload={upload} />
              </div>
              <button
                type="button"
                onClick={() => onRemove(upload.key)}
                className="min-h-10 shrink-0 font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
              >
                حذف
                <span className="sr-only"> {upload.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        aria-describedby={`${id}-hint`}
        onClick={() => inputRef.current?.click()}
      >
        انتخاب فایل
      </Button>
      <p role="alert" className="mt-2 text-sm text-red-700 empty:hidden">
        {error}
      </p>
    </div>
  );
}

function UploadStatus({
  upload: { name, size, progress, fileId, error },
}: {
  upload: Upload;
}) {
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (fileId) {
    return (
      <p role="status" className="text-sm text-muted">
        آماده است، {formatFileSize(size)}
      </p>
    );
  }
  return (
    <progress
      value={progress}
      aria-label={`بارگذاری ${name}`}
      className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-navy-100 [&::-moz-progress-bar]:bg-navy-700 [&::-webkit-progress-bar]:bg-navy-100 [&::-webkit-progress-value]:bg-navy-700"
    />
  );
}
