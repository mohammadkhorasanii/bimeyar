"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { FILE_TYPES, MAX_FILE_BYTES, uploadFile } from "@/lib/api/files";

export const MAX_FILES = 10;

export type Upload = {
  key: number;
  name: string;
  size: number;
  /** Sent part, from 0 to 1. */
  progress: number;
  /** Set once the backend has the file. */
  fileId?: string;
  error?: string;
};

function findProblem(file: File): string | undefined {
  if (!FILE_TYPES.some((type) => type === file.type)) {
    return "فقط فایل JPG، PNG یا PDF پذیرفته می‌شود.";
  }
  if (file.size === 0) return "این فایل خالی است.";
  if (file.size > MAX_FILE_BYTES) {
    return "حجم فایل نباید بیشتر از ۱۰ مگابایت باشد.";
  }
}

/**
 * Uploads documents as soon as they are chosen, one after the other. A removed
 * file needs no call: the backend deletes files that are never attached.
 */
export function useUploads() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const nextKeyRef = useRef(0);
  const queueRef = useRef(Promise.resolve());
  const abortersRef = useRef(new Map<number, AbortController>());

  // Hidden routes stay mounted, so do not leave personal data behind.
  useEffect(() => {
    const aborters = abortersRef.current;
    return () => {
      aborters.forEach((aborter) => aborter.abort());
      aborters.clear();
      setUploads([]);
    };
  }, []);

  function update(key: number, changes: Partial<Upload>) {
    setUploads((all) =>
      all.map((upload) =>
        upload.key === key ? { ...upload, ...changes } : upload,
      ),
    );
  }

  async function send(key: number, file: File, aborter: AbortController) {
    if (aborter.signal.aborted) return;
    try {
      const { id } = await uploadFile(
        file,
        "document",
        (progress) => update(key, { progress }),
        aborter.signal,
      );
      update(key, { fileId: id, progress: 1 });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      update(key, { error: error.message });
    } finally {
      abortersRef.current.delete(key);
    }
  }

  function add(files: File[]) {
    const added = files.map((file) => ({ file, key: nextKeyRef.current++ }));
    setUploads((all) => [
      ...all,
      ...added.map(({ file, key }) => ({
        key,
        name: file.name,
        size: file.size,
        progress: 0,
        error: findProblem(file),
      })),
    ]);

    for (const { file, key } of added) {
      if (findProblem(file)) continue;
      const aborter = new AbortController();
      abortersRef.current.set(key, aborter);
      queueRef.current = queueRef.current.then(() => send(key, file, aborter));
    }
  }

  function remove(key: number) {
    abortersRef.current.get(key)?.abort();
    setUploads((all) => all.filter((upload) => upload.key !== key));
  }

  return { uploads, add, remove };
}
