import { useEffect, useRef, useState } from "react";
import type { ParticipantRole } from "@/lib/api/conversations";
import { Chat, EMPTY_CHAT } from "@/lib/chat";

/**
 * Keeps a conversation open while its page is shown. Hidden routes stay
 * mounted, so the messages are dropped when the page is left.
 */
export function useChat(id: string, role: ParticipantRole) {
  const [state, setState] = useState(EMPTY_CHAT);
  const chatRef = useRef<Chat | null>(null);

  useEffect(() => {
    const chat = new Chat(id, role, setState);
    chatRef.current = chat;
    chat.start();
    return () => {
      chat.stop();
      chatRef.current = null;
      setState(EMPTY_CHAT);
    };
  }, [id, role]);

  return { state, chatRef };
}
