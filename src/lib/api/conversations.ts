import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Conversation = Schemas["Conversation"];
export type Message = Schemas["Message"];
export type ParticipantRole = Schemas["ParticipantRole"];

export const listConversations = (isOpen: boolean, page = 1, pageSize = 20) =>
  request<Schemas["ConversationPage"]>(
    "GET",
    `conversations/?is_open=${isOpen}&page=${page}&page_size=${pageSize}`,
  );

export const getConversation = (id: string) =>
  request<Conversation>("GET", `conversations/${encodeURIComponent(id)}/`);

/** The latest messages, or those around one number, oldest first. */
export const listMessages = (
  id: string,
  query: { before: number } | { after: number } | null,
) => {
  const params = new URLSearchParams({ limit: "50" });
  for (const [name, value] of Object.entries(query ?? {})) {
    params.set(name, String(value));
  }
  return request<Schemas["MessageList"]>(
    "GET",
    `conversations/${encodeURIComponent(id)}/messages/?${params}`,
  );
};
