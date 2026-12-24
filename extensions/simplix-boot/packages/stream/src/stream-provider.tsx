import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import type {
  ConnectionStatus,
  MockStreamConfig,
  ParsedConnectedEvent,
  ParsedDataEvent,
  ParsedGapEvent,
  StreamApiValue,
  StreamContextValue,
  StreamEventNames,
  StreamProtocol,
  StreamStatusValue,
  SubscriptionRequest,
  SubscriptionSyncConfig,
} from "./types";
import { appendStreamLog } from "./stream-log";

// ── Default protocol: simplix-stream envelope format ──

const DEFAULT_PROTOCOL: Required<StreamProtocol> = {
  parseConnected: (data) => {
    const envelope = JSON.parse(data);
    return envelope.payload as ParsedConnectedEvent;
  },
  parseData: (data) => {
    const envelope = JSON.parse(data);
    return { resource: envelope.resource, payload: envelope.payload } as ParsedDataEvent;
  },
  parseGap: (data) => {
    const payload = JSON.parse(data).payload;
    return { resource: payload.resource, reason: payload.reason } as ParsedGapEvent;
  },
};

const DEFAULT_SUBSCRIPTION_SYNC: SubscriptionSyncConfig = {
  url: (sessionId) => `/api/stream/sessions/${sessionId}/subscriptions`,
  method: "PUT",
  body: (subscriptions) => ({ subscriptions }),
};

const DEFAULT_EVENT_NAMES: Required<StreamEventNames> = {
  connected: "connected",
  reconnected: "reconnected",
  data: "data",
  heartbeat: "heartbeat",
  gap: "gap",
  error: "error",
};

const DEFAULT_HEARTBEAT_TIMEOUT_MS = 10_000;

// Cap consecutive reconnect attempts to prevent runaway storms when the
// backend keeps rejecting (e.g. 401). After the cap, the watchdog is also
// stopped; the user must reload to retry. With the backoff schedule
// (1, 2, 4, 8, 10, 10, ... seconds, capped at 10s), 20 attempts cover
// roughly 3 minutes of recovery window — long enough for a backend
// restart or transient network glitch to self-heal.
const DEFAULT_MAX_CONSECUTIVE_RETRIES = 20;

// Waits before a failed subscription request is sent again. When the request sent after the
// last wait fails as well, the connection is made anew.
const SUBSCRIPTION_SYNC_RETRY_DELAYS_MS = [1000, 2000, 4000];

// ── Context ──

const StreamContext = createContext<StreamContextValue | null>(null);
const StreamApiContext = createContext<StreamApiValue | null>(null);
const StreamStatusContext = createContext<StreamStatusValue | null>(null);

/** The error a stream hook throws outside a provider, naming the hook the caller called. */
function outsideProvider(hook: string): Error {
  return new Error(`${hook} must be used within a StreamProvider`);
}

export function useStreamContext(): StreamContextValue {
  const ctx = useContext(StreamContext);
  if (!ctx) {
    throw outsideProvider("useStreamContext");
  }
  return ctx;
}

/**
 * The subscribe functions alone. Unlike {@link useStreamContext}, a heartbeat never re-renders the
 * caller: the value is memoized on the three callbacks, which live as long as the provider.
 */
export function useStreamApi(): StreamApiValue {
  const ctx = useContext(StreamApiContext);
  if (!ctx) throw outsideProvider("useStreamApi");
  return ctx;
}

/** The connection status and session alone — changes only when they do, never on a heartbeat. */
export function useStreamStatus(): StreamStatusValue {
  const ctx = useContext(StreamStatusContext);
  if (!ctx) throw outsideProvider("useStreamStatus");
  return ctx;
}

// ── Provider ──

interface StreamProviderProps {
  children: ReactNode;
  /** SSE endpoint URL. Default: "/api/stream/connect" */
  url?: string;
  /** Mock mode configuration */
  mock?: MockStreamConfig;
  /** Protocol adapter for parsing SSE envelope payloads. */
  protocol?: StreamProtocol;
  /**
   * Subscription sync configuration.
   * Set to `false` to disable server-side subscription sync entirely.
   */
  subscriptionSync?: SubscriptionSyncConfig | false;
  /** Override SSE event type names if the server uses non-default names. */
  eventNames?: StreamEventNames;
  /** Heartbeat watchdog timeout in ms. Default: 10000 */
  heartbeatTimeoutMs?: number;
  /**
   * When true, the provider mounts the context but skips the SSE connection.
   * Use to gate connection on auth readiness — keep `true` while auth is
   * rehydrating and flip to `false` once authentication is verified, so the
   * EventSource never fires with a stale/expired session cookie.
   */
  disabled?: boolean;
  /**
   * Cap on consecutive failed reconnect attempts before the provider gives
   * up and stops the heartbeat watchdog. The user must reload (or the
   * provider must remount) to retry. Default: 20 (~3 minutes with the
   * built-in exponential backoff).
   *
   * A connection whose subscription request fails counts as a failed one:
   * the count returns to 0 when that request succeeds, or at connect when
   * there is nothing to subscribe to or `subscriptionSync` is `false`.
   */
  maxConsecutiveRetries?: number;
  /**
   * Endpoint that mints a single-use connect ticket, for apps whose session
   * does not travel in a cookie.
   *
   * `EventSource` cannot send request headers, so an app authenticated by one
   * — a bearer token, or a header of its own — cannot authenticate the connect
   * request. Set this and the provider asks for a ticket over an ordinary
   * (authenticated) request first, then hands that back on the connect URL.
   * The ticket is single-use and expires in seconds, so it is safe in a URL in
   * a way the session itself is not.
   *
   * Leave unset for cookie-authenticated apps, which need no ticket.
   */
  ticketUrl?: string;
  /**
   * How to ask for a connect ticket. Supply this when the request needs the
   * app's own auth header; the default is a plain same-origin POST, which is
   * enough when a cookie or an interceptor already carries the session.
   */
  requestTicket?: (url: string) => Promise<string | null>;
}

export function StreamProvider({
  children,
  url = "/api/stream/connect",
  mock,
  protocol: protocolProp,
  subscriptionSync: syncProp,
  eventNames: eventNamesProp,
  heartbeatTimeoutMs = DEFAULT_HEARTBEAT_TIMEOUT_MS,
  disabled = false,
  maxConsecutiveRetries = DEFAULT_MAX_CONSECUTIVE_RETRIES,
  ticketUrl,
  requestTicket,
}: StreamProviderProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const [lastHeartbeat, setLastHeartbeat] = useState<number>(Date.now());

  const listenersRef = useRef<Map<string, Set<(data: unknown) => void>>>(new Map());
  const eventSourceRef = useRef<EventSource | null>(null);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatWatchdogRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastHeartbeatRef = useRef<number>(Date.now());

  // Resolve config with defaults
  const protocol: Required<StreamProtocol> = {
    ...DEFAULT_PROTOCOL,
    ...protocolProp,
  };
  const syncConfig = syncProp === false ? null : { ...DEFAULT_SUBSCRIPTION_SYNC, ...syncProp };
  const evNames: Required<StreamEventNames> = { ...DEFAULT_EVENT_NAMES, ...eventNamesProp };

  // Keep resolved config in refs to avoid stale closures
  const protocolRef = useRef(protocol);
  protocolRef.current = protocol;
  const syncConfigRef = useRef(syncConfig);
  syncConfigRef.current = syncConfig;
  const evNamesRef = useRef(evNames);
  evNamesRef.current = evNames;

  const dispatch = useCallback((resource: string, data: unknown) => {
    const callbacks = listenersRef.current.get(resource);
    if (callbacks) {
      callbacks.forEach((cb) => cb(data));
    }
  }, []);

  const addEventListener = useCallback(
    (resource: string, callback: (data: unknown) => void) => {
      if (!listenersRef.current.has(resource)) {
        listenersRef.current.set(resource, new Set());
      }
      listenersRef.current.get(resource)!.add(callback);

      return () => {
        const set = listenersRef.current.get(resource);
        if (set) {
          set.delete(callback);
          if (set.size === 0) {
            listenersRef.current.delete(resource);
          }
        }
      };
    },
    [],
  );

  // Subscription registry: aggregates all active subscriptions and syncs via API
  const subscriptionRegistryRef = useRef<Map<string, SubscriptionRequest>>(new Map());
  const sessionIdRef = useRef<string | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Names the attempt sequence in progress. An answer or a timer of an earlier sequence finds
  // another number here and does nothing.
  const syncSequenceRef = useRef(0);
  // The connection effect's reconnect(), while a real connection is mounted. Null in mock mode
  // and while disabled.
  const reconnectRef = useRef<(() => void) | null>(null);

  /** Ends the attempt sequence in progress: its waiting retry is dropped and a late answer is ignored. */
  const cancelSyncRetry = useCallback(() => {
    syncSequenceRef.current += 1;
    if (syncRetryTimerRef.current) {
      clearTimeout(syncRetryTimerRef.current);
      syncRetryTimerRef.current = null;
    }
  }, []);

  /**
   * Sends the subscription list as it stands now to the current session. `attempt` counts the
   * failed requests of the sequence before this one.
   */
  const sendSubscriptions = useCallback(async (sequence: number, attempt: number) => {
    const sid = sessionIdRef.current;
    const cfg = syncConfigRef.current;
    if (!sid || !cfg) return;
    // Deduplicate by resource
    const seen = new Set<string>();
    const subscriptions: SubscriptionRequest[] = [];
    for (const req of subscriptionRegistryRef.current.values()) {
      if (!seen.has(req.resource)) {
        seen.add(req.resource);
        subscriptions.push(req);
      }
    }
    const bodyBuilder = cfg.body ?? DEFAULT_SUBSCRIPTION_SYNC.body!;
    const request = fetch(cfg.url(sid), {
      method: cfg.method ?? "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...cfg.headers?.(),
      },
      body: JSON.stringify(bodyBuilder(subscriptions)),
    });

    let failure: string;
    try {
      const response = await request;
      if (sequence !== syncSequenceRef.current) return;
      if (response.ok) {
        // The stream delivers only now: a connection whose subscription request keeps failing
        // counts as a failed one, so it stops at maxConsecutiveRetries too.
        retryCountRef.current = 0;
        return;
      }
      if (response.status === 401 || response.status === 403) {
        // An expired sign-in answers the same every time, and a new connection would not
        // change it. The application handles it (it disables the provider).
        appendStreamLog({
          timestamp: Date.now(),
          type: "error",
          summary: `Subscription sync refused (HTTP ${response.status}); not retried`,
        });
        return;
      }
      failure = `HTTP ${response.status}`;
    } catch (error) {
      if (sequence !== syncSequenceRef.current) return;
      failure = error instanceof Error ? error.message : String(error);
    }

    // Mock mode has no connection to make anew: the request is sent once, as before.
    const reconnect = reconnectRef.current;
    if (!reconnect) return;

    if (attempt >= SUBSCRIPTION_SYNC_RETRY_DELAYS_MS.length) {
      appendStreamLog({
        timestamp: Date.now(),
        type: "error",
        summary: `Subscription sync failed (${failure}) after ${attempt + 1} attempts; reconnecting`,
      });
      reconnect();
      return;
    }

    const delay = SUBSCRIPTION_SYNC_RETRY_DELAYS_MS[attempt];
    appendStreamLog({
      timestamp: Date.now(),
      type: "error",
      summary: `Subscription sync failed (${failure}); retry ${attempt + 1} of ${SUBSCRIPTION_SYNC_RETRY_DELAYS_MS.length} in ${delay}ms`,
    });
    syncRetryTimerRef.current = setTimeout(() => {
      syncRetryTimerRef.current = null;
      void sendSubscriptions(sequence, attempt + 1);
    }, delay);
  }, []);

  const syncSubscriptions = useCallback(() => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      // A new sync starts its own attempt sequence; the one it replaces sends nothing more.
      cancelSyncRetry();
      void sendSubscriptions(syncSequenceRef.current, 0);
    }, 0);
  }, [cancelSyncRetry, sendSubscriptions]);

  const registerSubscription = useCallback(
    (id: string, request: SubscriptionRequest) => {
      subscriptionRegistryRef.current.set(id, request);
      syncSubscriptions();
    },
    [syncSubscriptions],
  );

  const unregisterSubscription = useCallback(
    (id: string) => {
      subscriptionRegistryRef.current.delete(id);
      syncSubscriptions();
    },
    [syncSubscriptions],
  );

  // Sync subscriptions when sessionId becomes available (or changes after reconnect)
  useEffect(() => {
    sessionIdRef.current = sessionId;
    // A retry waits for the session it failed on.
    cancelSyncRetry();
    if (sessionId && subscriptionRegistryRef.current.size > 0) {
      syncSubscriptions();
    }
  }, [sessionId, syncSubscriptions, cancelSyncRetry]);

  // Mock mode
  useEffect(() => {
    if (!mock?.enabled) return;

    setConnectionStatus("connected");
    setSessionId("mock-session");
    setLastHeartbeat(Date.now());

    const interval = mock.intervalMs ?? 1000;
    mockTimerRef.current = setInterval(() => {
      setLastHeartbeat(Date.now());
      if (mock.generators) {
        for (const [resource, generator] of Object.entries(mock.generators)) {
          const data = generator();
          dispatch(resource, data);
          appendStreamLog({
            timestamp: Date.now(),
            type: "mock-data",
            resource,
            summary: JSON.stringify(data),
          });
        }
      }
    }, interval);

    return () => {
      if (mockTimerRef.current) {
        clearInterval(mockTimerRef.current);
        mockTimerRef.current = null;
      }
    };
  }, [mock, dispatch]);

  // Real EventSource connection
  useEffect(() => {
    if (mock?.enabled) return;
    // Skip connecting until the consumer signals that auth is ready.
    // Without this gate, EventSource fires immediately with a possibly-
    // expired session cookie, hits 401, and starts a reconnect storm.
    if (disabled) {
      setConnectionStatus("disconnected");
      return;
    }
    // Reset retry state on (re-)enable so a fresh enable starts clean.
    retryCountRef.current = 0;

    // Fetching a connect ticket makes connect() asynchronous, so an unmount can land
    // between the request and the EventSource. This says the effect has gone away.
    let cancelled = false;

    let heartbeatThrottleTimer: ReturnType<typeof setTimeout> | null = null;
    function touchHeartbeat() {
      const now = Date.now();
      lastHeartbeatRef.current = now;
      if (!heartbeatThrottleTimer) {
        heartbeatThrottleTimer = setTimeout(() => {
          heartbeatThrottleTimer = null;
          setLastHeartbeat(lastHeartbeatRef.current);
        }, 1000);
      }
    }

    let currentHandlers: { es: EventSource; handlers: [string, EventListener][] } | null = null;

    // Set from `pagehide` until the page is shown again from the back/forward cache.
    let parked = false;
    // Names the connections asked for before the page was last left. A connect() that was waiting
    // for its ticket then finds another number here and opens nothing.
    let connectEpoch = 0;

    function cleanupEventSource() {
      if (currentHandlers) {
        const { es, handlers } = currentHandlers;
        for (const [event, handler] of handlers) {
          es.removeEventListener(event, handler);
        }
        es.onerror = null;
        es.close();
        currentHandlers = null;
      }
      eventSourceRef.current = null;
      // The session id belongs to the connection that announced it. The provider never resumes
      // a session (it connects through `url`, never through the server's reconnect call), so
      // the next connection announces a new one. The server marks a closed connection's session
      // disconnected and ends it after its grace period (30 s by default); no close call is
      // sent here, since after a sign-out the old account's credentials are gone.
      // Kept past here, a subscription sync between a sign-out and the next sign-in's
      // "connected" goes out with the previous account's session, which the server refuses.
      // The ref is cleared now rather than by the state effect, since a sync may be scheduled
      // before that effect runs.
      sessionIdRef.current = null;
      setSessionId(null);
      // Nor is a failed subscription request sent again once its connection is closed.
      cancelSyncRetry();
    }

    function reconnect() {
      // A page that was left holds no connection (see park() below): nothing is made anew until
      // the page is shown again.
      if (parked) return;
      // Idempotent: es.onerror and the heartbeat watchdog can both fire
      // concurrently. Without this guard, two setTimeouts would each spawn
      // an EventSource, doubling on every cycle.
      if (retryTimerRef.current) return;

      cleanupEventSource();
      if (heartbeatThrottleTimer) {
        clearTimeout(heartbeatThrottleTimer);
        heartbeatThrottleTimer = null;
      }
      setConnectionStatus("disconnected");

      // Hard stop on persistent failure (e.g. backend returns 401 every time).
      // Stop the watchdog too so it can't keep forcing reconnects.
      if (retryCountRef.current >= maxConsecutiveRetries) {
        appendStreamLog({
          timestamp: Date.now(),
          type: "error",
          summary: `Max retries (${maxConsecutiveRetries}) reached; stopped reconnecting`,
        });
        if (heartbeatWatchdogRef.current) {
          clearInterval(heartbeatWatchdogRef.current);
          heartbeatWatchdogRef.current = null;
        }
        return;
      }

      // Exponential backoff: 1s → 2s → 4s → 8s → 10s (cap)
      // ±25% jitter to avoid thundering herd on mass reconnect
      const baseDelay = Math.min(1000 * Math.pow(2, retryCountRef.current), 10000);
      const jitter = baseDelay * 0.25 * (Math.random() * 2 - 1);
      const delay = Math.max(0, baseDelay + jitter);

      retryCountRef.current += 1;
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        void connect();
      }, delay);
    }

    reconnectRef.current = reconnect;

    /**
     * Whether a subscription request follows this connection's session. Its success then resets
     * the consecutive-retry counter; with nothing to send, the connection itself does.
     */
    function awaitsSubscriptionSync() {
      return syncConfigRef.current !== null && subscriptionRegistryRef.current.size > 0;
    }

    /**
     * Opens the connection. `again` says the page had a connection before this one (a page shown
     * again from the back/forward cache), so consumers are told of a reconnection.
     */
    async function connect(again = false) {
      const epoch = connectEpoch;
      setConnectionStatus((prev) =>
        again || prev === "disconnected" || retryCountRef.current > 0 ? "reconnecting" : "connecting",
      );

      // EventSource does not support custom headers; pass timezone as query param
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const separator = url.includes("?") ? "&" : "?";
      let connectUrl = `${url}${separator}timezone=${encodeURIComponent(tz)}`;

      // A ticket carries the identity this request cannot. Fetched per connection —
      // it is single-use — and a failure to get one falls through to an anonymous
      // connect, which the server refuses or downgrades as its own rules say.
      if (ticketUrl) {
        const ticket = await (requestTicket
          ? requestTicket(ticketUrl)
          : fetch(ticketUrl, { method: "POST" })
              .then((r) => (r.ok ? r.json() : null))
              .then((body) => (body as { ticket?: string } | null)?.ticket ?? null)
              .catch(() => null));
        // The page was left while the ticket was on its way: this connection is not opened.
        if (cancelled || epoch !== connectEpoch) return;
        if (ticket) {
          connectUrl += `&ticket=${encodeURIComponent(ticket)}`;
        }
      }

      const es = new EventSource(connectUrl);
      eventSourceRef.current = es;

      const names = evNamesRef.current;
      const proto = protocolRef.current;

      const onConnected = (e: Event) => {
        const parsed = proto.parseConnected!((e as MessageEvent).data);
        setSessionId(parsed.sessionId);
        setConnectionStatus("connected");
        touchHeartbeat();
        if (!awaitsSubscriptionSync()) retryCountRef.current = 0;
        appendStreamLog({
          timestamp: Date.now(),
          type: "connected",
          summary: `sessionId=${parsed.sessionId}`,
        });
      };

      const onReconnected = (e: Event) => {
        const parsed = proto.parseConnected!((e as MessageEvent).data);
        setSessionId(parsed.sessionId);
        setConnectionStatus("connected");
        touchHeartbeat();
        if (!awaitsSubscriptionSync()) retryCountRef.current = 0;
        appendStreamLog({
          timestamp: Date.now(),
          type: "reconnected",
          summary: `sessionId=${parsed.sessionId}`,
        });
      };

      const onData = (e: Event) => {
        const parsed = proto.parseData!((e as MessageEvent).data);
        touchHeartbeat();
        dispatch(parsed.resource, parsed.payload);
        appendStreamLog({
          timestamp: Date.now(),
          type: "data",
          resource: parsed.resource,
          summary: JSON.stringify(parsed.payload),
        });
      };

      const onHeartbeat = () => {
        touchHeartbeat();
        appendStreamLog({ timestamp: Date.now(), type: "heartbeat" });
      };

      const onGap = (e: Event) => {
        const parsed = proto.parseGap!((e as MessageEvent).data);
        dispatch(`__gap__${parsed.resource}`, parsed);
        appendStreamLog({
          timestamp: Date.now(),
          type: "gap",
          resource: parsed.resource,
          summary: parsed.reason,
        });
      };

      const onError = (e: Event) => {
        const me = e as MessageEvent;
        if (me.data) {
          console.error("[stream] SSE error event:", me.data);
        }
        appendStreamLog({
          timestamp: Date.now(),
          type: "error",
          summary: me.data ? String(me.data) : "Connection error",
        });
      };

      const handlers: [string, EventListener][] = [
        [names.connected!, onConnected],
        [names.reconnected!, onReconnected],
        [names.data!, onData],
        [names.heartbeat!, onHeartbeat],
        [names.gap!, onGap],
        [names.error!, onError],
      ];

      for (const [event, handler] of handlers) {
        es.addEventListener(event, handler);
      }

      currentHandlers = { es, handlers };

      es.onerror = () => {
        reconnect();
      };
    }

    // Heartbeat watchdog: if no activity for timeout, force reconnect.
    // Vite proxy may keep the TCP connection alive after the backend dies,
    // so EventSource onerror never fires. This watchdog detects that case.
    function startWatchdog() {
      if (heartbeatWatchdogRef.current) return;
      heartbeatWatchdogRef.current = setInterval(() => {
        const elapsed = Date.now() - lastHeartbeatRef.current;
        if (elapsed > heartbeatTimeoutMs && eventSourceRef.current) {
          console.warn("[stream] Heartbeat timeout, forcing reconnect");
          reconnect();
        }
      }, 5_000);
    }

    /**
     * Closes the connection of a page that is being left, and keeps it closed.
     *
     * A page the browser keeps after a navigation away (the back/forward cache) is not unmounted,
     * so the cleanup below never runs for it and its EventSource stayed open. Over HTTP/1.1 a
     * browser gives an origin six connections: six pages left behind held all six, and every
     * request of the page in front waited for one. Over HTTP/2 each such page still costs the
     * server a connection and a session nobody reads.
     *
     * Leaving is no failure: the retry counter is not touched and nothing is scheduled. A tab that
     * is only hidden or minimized is not left (no `pagehide`), and keeps its connection.
     */
    function park() {
      if (parked) return;
      parked = true;
      connectEpoch += 1;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (heartbeatWatchdogRef.current) {
        clearInterval(heartbeatWatchdogRef.current);
        heartbeatWatchdogRef.current = null;
      }
      if (heartbeatThrottleTimer) {
        clearTimeout(heartbeatThrottleTimer);
        heartbeatThrottleTimer = null;
      }
      cleanupEventSource();
    }

    /**
     * Connects a page shown again from the back/forward cache, as its first connection was made:
     * a new ticket, a new session, and the subscriptions sent to it. The status goes through
     * "reconnecting" to "connected", which is what a consumer takes for a reconnection, so a
     * restored screen reads again what it missed while it was away. A page shown for the first
     * time (`persisted` false) is connected by the mount and needs nothing here.
     */
    function resume(event: PageTransitionEvent) {
      if (!parked || !event.persisted) return;
      parked = false;
      // The new connection gets the time a first one gets before the watchdog doubts it, and a
      // reader of the heartbeat's age starts from now, not from before the page was left.
      lastHeartbeatRef.current = Date.now();
      setLastHeartbeat(lastHeartbeatRef.current);
      startWatchdog();
      void connect(true);
    }

    const page = typeof window !== "undefined" && typeof window.addEventListener === "function" ? window : null;
    page?.addEventListener("pagehide", park);
    page?.addEventListener("pageshow", resume);

    void connect();
    startWatchdog();

    return () => {
      cancelled = true;
      page?.removeEventListener("pagehide", park);
      page?.removeEventListener("pageshow", resume);
      reconnectRef.current = null;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (heartbeatWatchdogRef.current) {
        clearInterval(heartbeatWatchdogRef.current);
        heartbeatWatchdogRef.current = null;
      }
      if (heartbeatThrottleTimer) {
        clearTimeout(heartbeatThrottleTimer);
        heartbeatThrottleTimer = null;
      }
      cleanupEventSource();
    };
  }, [url, mock, dispatch, heartbeatTimeoutMs, disabled, ticketUrl, requestTicket, cancelSyncRetry]);

  const api = useMemo<StreamApiValue>(
    () => ({ registerSubscription, unregisterSubscription, addEventListener }),
    [registerSubscription, unregisterSubscription, addEventListener],
  );
  const status = useMemo<StreamStatusValue>(
    () => ({ connectionStatus, sessionId }),
    [connectionStatus, sessionId],
  );
  const value: StreamContextValue = {
    sessionId,
    connectionStatus,
    lastHeartbeat,
    registerSubscription,
    unregisterSubscription,
    addEventListener,
  };

  return (
    <StreamApiContext.Provider value={api}>
      <StreamStatusContext.Provider value={status}>
        <StreamContext.Provider value={value}>{children}</StreamContext.Provider>
      </StreamStatusContext.Provider>
    </StreamApiContext.Provider>
  );
}
