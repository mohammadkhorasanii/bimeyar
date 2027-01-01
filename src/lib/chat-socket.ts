import type { components } from "./api/schema";

type Schemas = components["schemas"];
type ServerEvent = Schemas["ChatServerEvent"];
type ClientEvent = Schemas["ChatClientEvent"];

export const NOT_AUTHENTICATED = 4401;
export const NOT_FOUND = 4404;
const TOO_MANY = 4429;

const FIRST_DELAY = 1_000;
const LONGEST_DELAY = 30_000;

type Handlers = {
  onEvent: (event: ServerEvent) => void;
  /** The connection broke. `code` is only set when it will not come back. */
  onClose: (code?: number) => void;
};

/** The WebSocket of a conversation, which connects again after a break. */
export class ChatSocket {
  private socket: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private delay = FIRST_DELAY;

  constructor(
    private readonly conversationId: string,
    private readonly handlers: Handlers,
  ) {}

  open() {
    clearTimeout(this.timer);
    const socket = new WebSocket(getUrl(this.conversationId));
    this.socket = socket;
    socket.onmessage = ({ data }) => this.handlers.onEvent(JSON.parse(data));
    socket.onclose = ({ code }) => this.handleClose(code);
  }

  send(event: ClientEvent) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(event));
    }
  }

  /** Call it once the connection proved to work. */
  resetDelay() {
    this.delay = FIRST_DELAY;
  }

  /** Replaces a connection that does not answer. */
  reconnect() {
    if (!this.socket) return;
    this.drop();
    this.handleClose();
  }

  /** Does not wait any longer, as when the network is back. */
  hurry() {
    if (this.socket?.readyState === WebSocket.CLOSED) this.open();
  }

  stop() {
    clearTimeout(this.timer);
    this.drop();
    this.socket = null;
  }

  private drop() {
    if (!this.socket) return;
    this.socket.onmessage = null;
    this.socket.onclose = null;
    this.socket.close();
  }

  private handleClose(code?: number) {
    if (code === NOT_AUTHENTICATED || code === NOT_FOUND) {
      this.socket = null;
      this.handlers.onClose(code);
      return;
    }
    const delay = code === TOO_MANY ? LONGEST_DELAY : this.delay;
    this.delay = Math.min(this.delay * 2, LONGEST_DELAY);
    // Spreads the browsers out when the server comes back.
    this.timer = setTimeout(() => this.open(), delay * (1 + Math.random() / 4));
    this.handlers.onClose();
  }
}

function getUrl(conversationId: string): string {
  const path = `/ws/conversations/${encodeURIComponent(conversationId)}/`;
  // Next.js does not pass WebSockets on, so without Nginx they go to Django.
  if (location.hostname === "localhost") return `ws://localhost:8000${path}`;
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${location.host}${path}`;
}
