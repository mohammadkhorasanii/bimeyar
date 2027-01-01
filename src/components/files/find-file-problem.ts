import { FILE_TYPES, MAX_FILE_BYTES } from "@/lib/api/files";

export const IMAGE_TYPES = FILE_TYPES.filter((type) =>
  type.startsWith("image/"),
);

/** What is wrong with a chosen file. The backend checks the content itself. */
export function findFileProblem(
  file: File,
  types = FILE_TYPES,
): string | undefined {
  if (!types.some((type) => type === file.type)) {
    return types === IMAGE_TYPES
      ? "فقط تصویر JPG یا PNG پذیرفته می‌شود."
      : "فقط فایل JPG، PNG یا PDF پذیرفته می‌شود.";
  }
  if (file.size === 0) return "این فایل خالی است.";
  if (file.size > MAX_FILE_BYTES) {
    return "حجم فایل نباید بیشتر از ۱۰ مگابایت باشد.";
  }
}
