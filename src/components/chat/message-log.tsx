import type { ReactNode } from "react";
import type { Conversation, Message } from "@/lib/api/conversations";
import { downloadUrl } from "@/lib/api/files";
import type { ChatState, PendingMessage } from "@/lib/chat";
import { formatJalaliDate, formatTime } from "@/lib/format";

export function MessageLog({
  state: { messages, pending, me },
  conversation,
  otherName,
  onRetry,
  onDiscard,
}: {
  state: ChatState;
  conversation: Conversation;
  otherName: string;
  onRetry: (message: PendingMessage) => void;
  onDiscard: (id: string) => void;
}) {
  const seenUpTo =
    me === "client"
      ? conversation.consultant_read_sequence
      : conversation.client_read_sequence;

  if (messages.length + pending.length === 0) {
    return (
      <p className="text-center text-muted">
        {conversation.is_open
          ? "هنوز پیامی نیست. گفت‌وگو را شروع کنید."
          : "در این گفت‌وگو پیامی فرستاده نشده است."}
      </p>
    );
  }
  return (
    <ol role="log" aria-label="گفت‌وگو" className="grid gap-3">
      {messages.map((message, index) => {
        const isMine = message.sender === me;
        const date = formatJalaliDate(message.created_at);
        const previous = messages[index - 1];
        const isNewDay =
          !previous || formatJalaliDate(previous.created_at) !== date;
        return (
          <li key={message.id} className="grid min-w-0 gap-3">
            {isNewDay && (
              <p className="text-center text-sm text-muted">{date}</p>
            )}
            <Bubble
              isMine={isMine}
              sender={isMine ? "شما" : otherName}
              body={message.body}
              files={<Files files={message.files} />}
            >
              {formatTime(message.created_at)}
              {isMine &&
                (message.sequence <= seenUpTo ? "، دیده شد" : "، فرستاده شد")}
            </Bubble>
          </li>
        );
      })}
      {pending.map((message) => (
        <li key={message.id} className="grid min-w-0">
          <Bubble
            isMine
            sender="شما"
            body={message.body}
            files={message.files.map((file) => (
              <p key={file.id} className="break-words">
                <bdi>{file.name}</bdi>
              </p>
            ))}
          >
            {message.error ? (
              <span className="flex flex-wrap items-center gap-x-4 text-red-700">
                فرستاده نشد. {message.error}
                <TextButton onClick={() => onRetry(message)}>
                  ارسال دوباره
                </TextButton>
                <TextButton onClick={() => onDiscard(message.id)}>
                  حذف
                </TextButton>
              </span>
            ) : (
              "در حال ارسال…"
            )}
          </Bubble>
        </li>
      ))}
    </ol>
  );
}

function Bubble({
  isMine,
  sender,
  body,
  files,
  children,
}: {
  isMine: boolean;
  sender: string;
  body: string;
  files: ReactNode;
  /** When it was sent and what became of it. */
  children: ReactNode;
}) {
  return (
    <div
      className={`max-w-[85%] min-w-0 rounded-lg border px-4 py-2 sm:max-w-[75%] ${
        isMine
          ? "justify-self-start border-navy-200 bg-navy-100"
          : "justify-self-end border-line bg-white"
      }`}
    >
      <p className="sr-only">{sender}:</p>
      {body && (
        <p dir="auto" className="break-words whitespace-pre-wrap">
          {body}
        </p>
      )}
      {files}
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

function Files({ files }: { files: Message["files"] }) {
  return files.map((file) => (
    <a
      key={file.id}
      href={downloadUrl(file.id)}
      download
      className="block py-1 font-semibold break-words text-navy-800 underline underline-offset-4 hover:text-navy-950"
    >
      <span className="sr-only">دانلود </span>
      <bdi>{file.name}</bdi>
    </a>
  ));
}

function TextButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 font-semibold underline underline-offset-4"
    >
      {children}
    </button>
  );
}
