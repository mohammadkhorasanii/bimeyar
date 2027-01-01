import { ApiError } from "./api/client";
import {
  getConversation,
  listMessages,
  type Conversation,
  type Message,
  type ParticipantRole,
} from "./api/conversations";
import type { components } from "./api/schema";
import { ChatSocket, NOT_AUTHENTICATED } from "./chat-socket";
import { setSession } from "./session";
import { refreshUnreadCount } from "./unread-count";

const NOT_FOUND_MESSAGE = "این گفت‌وگو پیدا نشد یا به آن دسترسی ندارید.";

// Without an answer in this time, the connection counts as broken.
const ANSWER_TIMEOUT = 10_000;
// Typing is reported again while it goes on, and forgotten after a while.
const TYPING_INTERVAL = 3_000;
const TYPING_TIMEOUT = 6_000;

/** A message that the server has not confirmed yet. */
export type PendingMessage = {
  id: string;
  body: string;
  files: { id: string; name: string }[];
  /** Why the server refused it. */
  error?: string;
};

export type ChatState = {
  /** Null until the first answer. */
  conversation: Conversation | null;
  /** The side of this browser. */
  me: ParticipantRole;
  messages: Message[];
  hasOlder: boolean;
  pending: PendingMessage[];
  isConnected: boolean;
  isOtherOnline: boolean;
  isOtherTyping: boolean;
  /** Why there is nothing to show. */
  error: string;
};

type ServerEvent = components["schemas"]["ChatServerEvent"];

/** One open conversation, kept in step with the server. */
export class Chat {
  private state: ChatState;
  private readonly socket: ChatSocket;
  private syncing = Promise.resolve();
  private isStopped = false;
  private answerTimer: ReturnType<typeof setTimeout> | undefined;
  private typingTimer: ReturnType<typeof setTimeout> | undefined;
  private typingSentAt = 0;

  constructor(
    private readonly id: string,
    role: ParticipantRole,
    private readonly onChange: (state: ChatState) => void,
  ) {
    this.state = { ...EMPTY_CHAT, me: role };
    this.socket = new ChatSocket(id, {
      onEvent: this.handleEvent,
      onClose: this.handleClose,
    });
  }

  start() {
    document.addEventListener("visibilitychange", this.markAsRead);
    window.addEventListener("online", this.handleNetwork);
    // The history shows up even when the connection does not.
    void this.sync();
    this.socket.open();
  }

  stop() {
    this.isStopped = true;
    document.removeEventListener("visibilitychange", this.markAsRead);
    window.removeEventListener("online", this.handleNetwork);
    clearTimeout(this.answerTimer);
    clearTimeout(this.typingTimer);
    this.socket.stop();
  }

  send(body: string, files: PendingMessage["files"]) {
    const message = { id: crypto.randomUUID(), body, files };
    this.update({ pending: [...this.state.pending, message] });
    this.typingSentAt = 0;
    if (this.state.isConnected) this.transmit(message);
  }

  retry(message: PendingMessage) {
    this.discard(message.id);
    this.send(message.body, message.files);
  }

  discard(id: string) {
    this.update({ pending: this.state.pending.filter((one) => one.id !== id) });
  }

  reportTyping() {
    if (Date.now() - this.typingSentAt < TYPING_INTERVAL) return;
    this.typingSentAt = Date.now();
    this.socket.send({ type: "typing", data: { is_typing: true } });
  }

  async loadOlder() {
    const before = this.state.messages[0].sequence;
    const { results, has_more } = await listMessages(this.id, { before });
    this.addMessages(results);
    this.update({ hasOlder: has_more });
  }

  private handleEvent = ({ type, data }: ServerEvent) => {
    const { conversation } = this.state;
    switch (type) {
      case "presence":
        // Only the other side is ever reported.
        this.update({
          me: data.participant === "client" ? "consultant" : "client",
          isOtherOnline: data.is_online,
        });
        // The first one tells that the connection is ready.
        if (!this.state.isConnected) void this.handleReady();
        break;
      case "message.new":
        this.addMessages([data]);
        if (data.sender !== this.state.me) this.setOtherTyping(false);
        // One in between got lost.
        if (data.sequence > this.lastSequence()) void this.sync();
        this.markAsRead();
        break;
      case "message.read":
        if (conversation) {
          this.update({
            conversation: {
              ...conversation,
              [`${data.reader}_read_sequence`]: data.up_to_sequence,
            },
          });
        }
        break;
      case "typing":
        this.setOtherTyping(data.is_typing);
        break;
      case "conversation.closed":
        void this.sync();
        break;
      case "error":
        this.refuse(data.client_message_id, data.message);
        // The news of its end may have been missed.
        if (data.code === "invalid_status") void this.sync();
    }
  };

  private async handleReady() {
    if (!(await this.sync())) {
      this.socket.reconnect();
      return;
    }
    if (this.isStopped) return;
    this.socket.resetDelay();
    this.update({ isConnected: true });
    // Sending one again that did arrive makes no second message.
    for (const message of this.state.pending) {
      if (!message.error) this.transmit(message);
    }
    this.markAsRead();
  }

  private handleClose = (code?: number) => {
    clearTimeout(this.answerTimer);
    this.answerTimer = undefined;
    this.setOtherTyping(false);
    this.update({ isConnected: false, isOtherOnline: false });
    if (code === NOT_AUTHENTICATED) setSession({ status: "anonymous" });
    else if (code) {
      this.update({ conversation: null, error: NOT_FOUND_MESSAGE });
    }
  };

  private handleNetwork = () => this.socket.hurry();

  private transmit({ id, body, files }: PendingMessage) {
    this.socket.send({
      type: "message.send",
      data: {
        client_message_id: id,
        body,
        file_ids: files.map((file) => file.id),
      },
    });
    this.answerTimer ??= setTimeout(
      () => this.socket.reconnect(),
      ANSWER_TIMEOUT,
    );
  }

  /** Reads what is missing, one call after the other. */
  private sync(): Promise<boolean> {
    const result = this.syncing.then(() => this.readMissing());
    this.syncing = result.then(() => undefined);
    return result;
  }

  private async readMissing(): Promise<boolean> {
    if (this.isStopped) return false;
    try {
      const conversation = await getConversation(this.id);
      if (!this.state.conversation) {
        const { results, has_more } = await listMessages(this.id, null);
        this.addMessages(results);
        this.update({ hasOlder: has_more });
      } else {
        let hasMore = true;
        while (hasMore) {
          const after = this.lastSequence();
          const page = await listMessages(this.id, { after });
          this.addMessages(page.results);
          hasMore = page.has_more;
        }
      }
      this.update({ conversation, error: "" });
      return true;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === "not_authenticated") {
        setSession({ status: "anonymous" });
      } else if (!this.state.conversation) {
        this.update({ error: error.message });
      }
      return false;
    }
  }

  private addMessages(added: Message[]) {
    if (added.length === 0) return;
    const bySequence = new Map(
      [...this.state.messages, ...added].map((one) => [one.sequence, one]),
    );
    const arrived = new Set(added.map((one) => one.client_message_id));
    this.update({
      messages: [...bySequence.values()].sort(
        (a, b) => a.sequence - b.sequence,
      ),
      pending: this.state.pending.filter(({ id }) => !arrived.has(id)),
    });
    this.stopWaiting();
  }

  private refuse(id: string | null, error: string) {
    this.update({
      pending: this.state.pending.map((message) =>
        message.id === id ? { ...message, error } : message,
      ),
    });
    this.stopWaiting();
  }

  /** An answer came: wait anew for the others, if any. */
  private stopWaiting() {
    clearTimeout(this.answerTimer);
    const isWaiting =
      this.state.isConnected && this.state.pending.some((one) => !one.error);
    this.answerTimer = isWaiting
      ? setTimeout(() => this.socket.reconnect(), ANSWER_TIMEOUT)
      : undefined;
  }

  /** The last message before the first gap. */
  private lastSequence(): number {
    const { messages } = this.state;
    const gap = messages.findIndex(
      ({ sequence }, index) => sequence !== messages[0].sequence + index,
    );
    return messages.at(gap === -1 ? -1 : gap - 1)?.sequence ?? 0;
  }

  private markAsRead = () => {
    const { conversation, messages, me, isConnected } = this.state;
    if (!conversation || !isConnected || document.hidden) return;
    const last = messages.findLast(({ sender }) => sender !== me)?.sequence;
    const field = `${me}_read_sequence` as const;
    if (!last || last <= conversation[field]) return;

    this.socket.send({ type: "message.read", data: { up_to_sequence: last } });
    this.update({ conversation: { ...conversation, [field]: last } });
    // Reading also settles the notification. There is no answer to wait for.
    setTimeout(() => void refreshUnreadCount(), 1_000);
  };

  private setOtherTyping(isOtherTyping: boolean) {
    clearTimeout(this.typingTimer);
    if (isOtherTyping) {
      this.typingTimer = setTimeout(
        () => this.update({ isOtherTyping: false }),
        TYPING_TIMEOUT,
      );
    }
    if (isOtherTyping !== this.state.isOtherTyping) {
      this.update({ isOtherTyping });
    }
  }

  private update(changes: Partial<ChatState>) {
    if (this.isStopped) return;
    this.state = { ...this.state, ...changes };
    this.onChange(this.state);
  }
}

export const EMPTY_CHAT: ChatState = {
  conversation: null,
  me: "client",
  messages: [],
  hasOlder: false,
  pending: [],
  isConnected: false,
  isOtherOnline: false,
  isOtherTyping: false,
  error: "",
};
