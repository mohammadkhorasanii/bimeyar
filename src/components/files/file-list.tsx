import { downloadUrl, type UploadedFile } from "@/lib/api/files";
import { formatFileSize } from "@/lib/format";

export function FileList({ files }: { files: UploadedFile[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
        >
          <span className="min-w-0 flex-1 basis-48 break-words">
            <bdi>{file.name}</bdi>
            <span className="block text-sm text-muted">
              {formatFileSize(file.size_bytes)}
            </span>
          </span>
          <a
            href={downloadUrl(file.id)}
            download
            className="py-1 font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
          >
            دانلود
            <span className="sr-only"> {file.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
