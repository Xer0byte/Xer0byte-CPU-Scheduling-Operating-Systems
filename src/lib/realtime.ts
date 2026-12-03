/**
 * Realtime: the platform's websocket channel for this app.
 *
 * Use this instead of polling. Polling is still the right FALLBACK -- a socket
 * can drop, and a page that goes permanently dead when it does is worse than a
 * page that is a few seconds stale -- but it should not be the primary path.
 *
 * WHAT YOU GET
 *   subscribe(channel, handler)  ->  handler(payload) whenever anyone publishes
 *   publish(channel, payload)    ->  send to everyone else subscribed
 *
 * HOW MESSAGES ARRIVE
 *   - An edge function stores a row, then calls
 *       db.rpc('realtime_publish', { channel, payload })
 *     Publishing from the SERVER is the important path: the client cannot be
 *     trusted to announce messages, and a client-only publish would silently
 *     miss every message it did not itself send.
 *   - Or the app calls realtime_watch('<table>') once in SQL, and row changes
 *     publish { event, id } to '<table>:changes' automatically. That payload
 *     carries ONLY the id -- NOT the row -- because a Postgres notification is
 *     capped at 8000 bytes and a wide row would blow the limit and fail the
 *     publish. Refetch the row through PostgREST when it arrives.
 *
 * CHANNEL PERMISSIONS
 *   Channels starting with 'public:' are readable by any signed-in client of
 *   THIS app. Every other channel needs this app's own
 *   realtime_authorize(channel, claims) SQL function to return true -- it
 *   already exists and returns false, so private channels are closed until you
 *   fill in the membership check. See that function's body for the pattern.
 */
export type RealtimeHandler<T = unknown> = (payload: T) => void;

interface PendingSubscription {
  listeners: Set<RealtimeHandler<never>>;
  onSubscribe?: () => void;
}

/** Reconnect backoff, in ms: retry fast, then settle to a steady 15s. */
const BACKOFF_MS = [500, 1000, 2000, 5000, 10000, 15000];
/** Server closes an unauthenticated socket after 10s; re-auth well inside it. */
const AUTH_TIMEOUT_MS = 8000;
const PING_INTERVAL_MS = 25000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private readonly url: string;
  private readonly token: string;
  /** Extra identity sent to realtime_authorize. Set this to the app's own
   *  session info (e.g. { user_id }) so private-channel checks can work. */
  private readonly claims: Record<string, unknown>;
  private subscriptions = new Map<string, PendingSubscription>();
  private attempt = 0;
  private closedByUser = false;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private authTimer: ReturnType<typeof setTimeout> | null = null;
  private readyWaiters: Array<{ resolve: () => void; reject: (e: Error) => void }> = [];

  constructor(claims: Record<string, unknown> = {}) {
    const raw = import.meta.env.VITE_REALTIME_URL as string | undefined;
    const anonKey = import.meta.env.VITE_DB_ANON_KEY as string | undefined;
    if (!raw) {
      throw new Error(
        'Realtime is not configured for this project (VITE_REALTIME_URL is missing). This project needs a hosted database before live updates can work.',
      );
    }
    if (!anonKey) {
      throw new Error('Realtime needs VITE_DB_ANON_KEY to identify this app.');
    }
    // The socket path is the base URL plus /ws -- VITE_REALTIME_URL already
    // carries the project's tenant segment, so it is never assembled by hand.
    const trimmed = raw.endsWith('/') ? raw.slice(0, -1) : raw;
    this.url = trimmed + '/ws';
    this.token = anonKey;
    this.claims = claims;
  }

  /** Resolves once the socket is authenticated and ready to subscribe. */
  ready(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    this.connect();
    return new Promise<void>((resolve, reject) => {
      this.readyWaiters.push({ resolve, reject });
    });
  }

  private connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      return;
    }
    this.closedByUser = false;
    const ws = new WebSocket(this.url);
    this.ws = ws;

    ws.onopen = () => {
      // Auth FIRST, as a message rather than a query parameter -- a token in
      // the URL ends up in nginx access logs and browser history.
      ws.send(JSON.stringify({ type: 'auth', token: this.token, claims: this.claims }));
      // If the server never answers, drop and retry rather than hanging in a
      // half-open state that looks connected but can never subscribe.
      this.authTimer = setTimeout(() => {
        try { ws.close(); } catch { /* already closing */ }
      }, AUTH_TIMEOUT_MS);
    };

    ws.onmessage = (event) => {
      let msg: { type?: string; channel?: string; payload?: unknown; code?: string };
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'auth_ok') {
        if (this.authTimer) { clearTimeout(this.authTimer); this.authTimer = null; }
        this.attempt = 0;
        for (const waiter of this.readyWaiters.splice(0)) waiter.resolve();
        // Re-subscribe everything: this may be a reconnect, and the server
        // holds no memory of what this socket wanted before it dropped.
        for (const channel of this.subscriptions.keys()) {
          ws.send(JSON.stringify({ type: 'subscribe', channel }));
        }
        this.startPing();
        return;
      }

      if (msg.type === 'event' && typeof msg.channel === 'string') {
        const sub = this.subscriptions.get(msg.channel);
        if (!sub) return;
        for (const listener of sub.listeners) {
          try {
            (listener as RealtimeHandler<unknown>)(msg.payload);
          } catch (err) {
            // One bad listener must not stop the others or kill the socket.
            console.error('[realtime] listener threw for channel ' + msg.channel, err);
          }
        }
        return;
      }

      if (msg.type === 'subscribed' && typeof msg.channel === 'string') {
        this.subscriptions.get(msg.channel)?.onSubscribe?.();
        return;
      }

      if (msg.type === 'error') {
        console.error('[realtime] server error:', msg.code, msg.channel ?? '');
      }
    };

    ws.onclose = () => {
      if (this.authTimer) { clearTimeout(this.authTimer); this.authTimer = null; }
      this.stopPing();
      if (this.readyWaiters.length) {
        // Only reject while nobody has ever connected; after a successful
        // connect a drop is a reconnect, not a failure to start.
        if (this.attempt === 0) {
          for (const waiter of this.readyWaiters.splice(0)) {
            waiter.reject(new Error('Realtime connection closed before it was ready.'));
          }
        }
      }
      if (this.closedByUser) return;
      const delay = BACKOFF_MS[Math.min(this.attempt, BACKOFF_MS.length - 1)];
      this.attempt += 1;
      setTimeout(() => this.connect(), delay);
    };

    ws.onerror = () => {
      // onclose always follows, and that is where reconnection lives.
    };
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, PING_INTERVAL_MS);
  }

  private stopPing(): void {
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
  }

  /**
   * Listen to a channel for the life of the app.
   *
   * Returns an unsubscribe function -- call it on unmount, or the handler stays
   * registered against a socket that outlives the component and keeps firing
   * into a dead closure.
   */
  subscribe<T = unknown>(channel: string, handler: RealtimeHandler<T>): () => void {
    let sub = this.subscriptions.get(channel);
    if (!sub) {
      sub = { listeners: new Set() };
      this.subscriptions.set(channel, sub);
      this.connect();
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'subscribe', channel }));
      }
      // If not open yet, the auth_ok handler subscribes on connect.
    }
    sub.listeners.add(handler as RealtimeHandler<never>);

    return () => {
      const current = this.subscriptions.get(channel);
      if (!current) return;
      current.listeners.delete(handler as RealtimeHandler<never>);
      if (current.listeners.size === 0) {
        this.subscriptions.delete(channel);
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'unsubscribe', channel }));
        }
      }
    };
  }

  /**
   * Broadcast to everyone subscribed to a channel, including this client.
   *
   * For a typing indicator or a presence beacon -- things that describe the
   * sender and nothing else. This is NOT a way to write data: durable state
   * goes through an edge function and the database, because a client can only
   * be trusted to assert facts about itself.
   */
  publish<T = unknown>(channel: string, payload: T): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'publish', channel, payload }));
  }

  /** Close for good. After this the client will not reconnect. */
  close(): void {
    this.closedByUser = true;
    this.stopPing();
    if (this.authTimer) { clearTimeout(this.authTimer); this.authTimer = null; }
    try { this.ws?.close(); } catch { /* already closed */ }
    this.ws = null;
    this.subscriptions.clear();
  }
}

/**
 * App-wide singleton.
 *
 * One socket per tab, not one per component: a second connection would double
 * every gateway's connection count and every message's delivery, and N
 * components subscribing independently is how you end up with N copies of the
 * same event handler. Components attach through subscribe() instead.
 *
 * NOTE: constructing this at module scope would throw in a project with no
 * hosted database, which would take the whole bundle down with it. Construct it
 * inside an effect instead.
 */
let client: RealtimeClient | null = null;

export function getRealtimeClient(claims: Record<string, unknown> = {}): RealtimeClient {
  if (!client) client = new RealtimeClient(claims);
  return client;
}

/** Close the shared socket -- for a sign-out, so no socket outlives the session. */
export function closeRealtimeClient(): void {
  client?.close();
  client = null;
}
