import { ApiError, BASE_PATH, getCsrfToken, readApiError } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type UploadedFile = Schemas["File"];
export type Purpose = Schemas["FileUploadRequest"]["purpose"];

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const FILE_TYPES: UploadedFile["content_type"][] = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

export const downloadUrl = (id: string) =>
  `${BASE_PATH}files/${encodeURIComponent(id)}/download/`;

/**
 * Uploads a file, reporting the sent part from 0 to 1. Rejects with an
 * `ApiError`, also when `signal` aborts it.
 */
export async function uploadFile(
  file: File,
  purpose: Purpose,
  onProgress: (part: number) => void,
  signal: AbortSignal,
): Promise<UploadedFile> {
  const token = await getCsrfToken();
  const body = new FormData();
  body.append("purpose", purpose);
  body.append("file", file);

  return new Promise((resolve, reject) => {
    // `fetch` cannot report the progress of an upload.
    const xhr = new XMLHttpRequest();
    const fail = () => reject(new ApiError());

    xhr.open("POST", `${BASE_PATH}files/`);
    xhr.setRequestHeader("X-CSRFToken", token);
    xhr.upload.onprogress = ({ loaded, total }) => onProgress(loaded / total);
    xhr.onerror = fail;
    xhr.onabort = fail;
    xhr.onload = () => {
      let answer: unknown = null;
      try {
        answer = JSON.parse(xhr.responseText);
      } catch {
        // A proxy in front of a stopped backend does not answer in JSON.
      }
      if (xhr.status === 201 && answer) resolve(answer as UploadedFile);
      else reject(readApiError(answer, xhr.getResponseHeader("Retry-After")));
    };

    if (signal.aborted) return fail();
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}
