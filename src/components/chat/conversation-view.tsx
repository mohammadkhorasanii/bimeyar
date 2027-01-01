"use client";

import Link from "next/link";
import { use, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { ParticipantRole } from "@/lib/api/conversations";
import { Composer } from "./composer";
import { MessageLog } from "./message-log";
import { useChat } from "./use-chat";

export function ConversationView({
  params,
  role,
  requestsPath,
}: {
  params: Promise<{ id: string }>;
  role: ParticipantRole;
  /** Where the page of a request is, without its id. */
  requestsPath: string;
}) {
  const { id } = use(params);
  const { state, chatRef } = useChat(id, role);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { conversation, me } = state;

  if (state.error) return <p role="alert">{state.error}</p>;
  if (!conversation) return <p role="status">در حال بارگذاری…</p>;

  const otherName = me === "client" ? "مشاور" : conversation.client_name;
  return (
    <div className="grid gap-5">
      <header className="border-b border-line pb-4">
        <h1 className="text-xl leading-relaxed font-bold break-words text-navy-950">
          <bdi>{conversation.subject}</bdi>
        </h1>
        <p className="mt-1 break-words text-muted">
          <bdi>{otherName}</bdi>
          {conversation.is_open && state.isConnected && (
            <span role="status">
              ،{" "}
              {state.isOtherTyping
                ? "در حال نوشتن…"
                : state.isOtherOnline
                  ? "آنلاین"
                  : "آفلاین"}
            </span>
          )}
        </p>
        <Link
          href={`${requestsPath}/${conversation.consultation_id}`}
          className="mt-1 inline-block py-1 font-semibold text-navy-800 underline underline-offset-4"
        >
          جزئیات درخواست
        </Link>
      </header>

      {/* Reversed, so that the browser keeps the newest message in view. */}
      <div
        ref={scrollerRef}
        role="region"
        aria-label="پیام‌ها"
        tabIndex={0}
        className="flex h-[55dvh] min-h-72 flex-col-reverse overflow-y-auto overscroll-contain rounded-md bg-navy-50 p-4"
      >
        <div className="mb-auto">
          {state.hasOlder && (
            <OlderButton
              onLoad={async () => {
                await chatRef.current?.loadOlder();
              }}
            />
          )}
          <MessageLog
            state={state}
            conversation={conversation}
            otherName={otherName}
            onRetry={(message) => chatRef.current?.retry(message)}
            onDiscard={(id) => chatRef.current?.discard(id)}
          />
        </div>
      </div>

      <p
        role="status"
        className="rounded-md bg-navy-100 px-4 py-2 text-navy-950 empty:hidden"
      >
        {conversation.is_open && !state.isConnected && "در حال اتصال…"}
      </p>
      {conversation.is_open ? (
        <Composer
          onType={() => chatRef.current?.reportTyping()}
          onSend={(body, files) => {
            chatRef.current?.send(body, files);
            scrollerRef.current?.scrollTo({ top: 0 });
          }}
        />
      ) : (
        <p className="text-muted">
          این مشاوره پایان یافته است. پیام تازه پذیرفته نمی‌شود، ولی سابقه
          گفت‌وگو همین‌جا می‌ماند.
        </p>
      )}
    </div>
  );
}

function OlderButton({ onLoad }: { onLoad: () => Promise<void> }) {
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState("");

  async function handleClick() {
    if (isPending) return;
    setIsPending(true);
    setMessage("");
    try {
      await onLoad();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setMessage(error.message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="mb-4 text-center">
      <Button variant="outline" aria-disabled={isPending} onClick={handleClick}>
        پیام‌های قدیمی‌تر
      </Button>
      <p role="alert" className="mt-2 text-sm text-red-700 empty:hidden">
        {message}
      </p>
    </div>
  );
}
