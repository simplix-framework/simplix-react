// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createElement, type ComponentProps, type ReactNode } from "react";

import { StreamProvider, useStreamApi, useStreamContext, useStreamStatus } from "../stream-provider";
import type { StreamProtocol } from "../types";
import { appendStreamLog } from "../stream-log";

vi.mock("../stream-log", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../stream-log")>()),
  appendStreamLog: vi.fn(),
}));

// ── Mock EventSource ──

type ESEventListener = (event: MessageEvent | Event) => void;

class MockEventSource {
  static instances: MockEventSource[] = [];

  url: string;
  readyState = 0;
  onerror: ((e: Event) => void) | null = null;
  private eventListeners = new Map<string, Set<ESEventListener>>();

  constructor(url: string) {
    this.url = url;
    this.readyState = 1; // OPEN
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: ESEventListener) {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(listener);
  }

  removeEventListener(type: string, listener: ESEventListener) {
    this.eventListeners.get(type)?.delete(listener);
  }

  close() {
    this.readyState = 2; // CLOSED
  }

  // Test helper: simulate server event
  __emit(type: string, data?: string) {
    const listeners = this.eventListeners.get(type);
    if (listeners) {
      const event = data !== undefined
        ? new MessageEvent(type, { data })
        : new Event(type);
      listeners.forEach((cb) => cb(event));
    }
  }

  // Test helper: simulate connection error
  __triggerError() {
    if (this.onerror) {
      this.onerror(new Event("error"));
    }
  }

  static reset() {
    MockEventSource.instances = [];
  }

  static get latest(): MockEventSource | undefined {
    return MockEventSource.instances[MockEventSource.instances.length - 1];
  }
}

// ── Test helpers ──

function createWrapper(props: Record<string, unknown> = {}) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(StreamProvider, { ...props, children } as unknown as ComponentProps<typeof StreamProvider>);
  };
}

describe("StreamProvider", () => {
  let originalEventSource: typeof EventSource;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    MockEventSource.reset();
    originalEventSource = globalThis.EventSource;
    originalFetch = globalThis.fetch;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("ok"));
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.EventSource = originalEventSource;
    globalThis.fetch = originalFetch;
  });

  describe("useStreamContext", () => {
    it("throws when used outside StreamProvider", () => {
      expect(() => {
        renderHook(() => useStreamContext());
      }).toThrow("useStreamContext must be used within a StreamProvider");
    });

    it("provides context when used inside StreamProvider", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ mock: { enabled: true } }),
      });

      expect(result.current).toBeDefined();
      expect(result.current.connectionStatus).toBeDefined();
    });
  });

  describe("narrow hooks", () => {
    it("throw outside a StreamProvider naming the hook that was called", () => {
      expect(() => renderHook(() => useStreamApi())).toThrow("useStreamApi must be used within a StreamProvider");
      expect(() => renderHook(() => useStreamStatus())).toThrow("useStreamStatus must be used within a StreamProvider");
    });

    it("do not re-render their caller on heartbeats, while useStreamContext still does", () => {
      let apiRenders = 0;
      let statusRenders = 0;
      let contextRenders = 0;
      const wrapper = createWrapper();
      renderHook(() => { apiRenders += 1; return useStreamApi(); }, { wrapper });
      renderHook(() => { statusRenders += 1; return useStreamStatus(); }, { wrapper });
      renderHook(() => { contextRenders += 1; return useStreamContext(); }, { wrapper });
      // Move the clock first: a heartbeat stamped with the mount time equals the initial state and renders nothing.
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const settled = { api: apiRenders, status: statusRenders, context: contextRenders };

      for (const es of MockEventSource.instances) {
        act(() => {
          es.__emit("heartbeat");
        });
      }
      act(() => {
        vi.advanceTimersByTime(1100);
      });

      expect(apiRenders).toBe(settled.api);
      expect(statusRenders).toBe(settled.status);
      expect(contextRenders).toBeGreaterThan(settled.context);
    });

    it("keep the subscribe functions by reference and hand a new status value when the connection moves", () => {
      const { result: api, rerender: rerenderApi } = renderHook(() => useStreamApi(), { wrapper: createWrapper() });
      const first = api.current;
      rerenderApi();
      expect(api.current).toBe(first);

      const { result: status } = renderHook(() => useStreamStatus(), { wrapper: createWrapper() });
      const before = status.current.connectionStatus;
      act(() => {
        MockEventSource.latest!.__triggerError();
      });
      expect(status.current.connectionStatus).not.toBe(before);
    });
  });

  describe("mock mode", () => {
    it("sets connected status and mock session id", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ mock: { enabled: true } }),
      });

      expect(result.current.connectionStatus).toBe("connected");
      expect(result.current.sessionId).toBe("mock-session");
    });

    it("dispatches generator data at configured interval", () => {
      const generator = vi.fn().mockReturnValue({ value: 42 });
      const listenerCb = vi.fn();

      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({
          mock: {
            enabled: true,
            generators: { "test-resource": generator },
            intervalMs: 200,
          },
        }),
      });

      // Register a listener
      act(() => {
        result.current.addEventListener("test-resource", listenerCb);
      });

      // Advance past interval
      act(() => {
        vi.advanceTimersByTime(250);
      });

      expect(generator).toHaveBeenCalled();
      expect(listenerCb).toHaveBeenCalledWith({ value: 42 });
    });

    it("uses default interval of 1000ms when not specified", () => {
      const generator = vi.fn().mockReturnValue("data");
      const listenerCb = vi.fn();

      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({
          mock: {
            enabled: true,
            generators: { res: generator },
          },
        }),
      });

      act(() => {
        result.current.addEventListener("res", listenerCb);
      });

      // Advance 500ms - should not have dispatched yet
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(listenerCb).not.toHaveBeenCalled();

      // Advance to 1100ms total
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(listenerCb).toHaveBeenCalled();
    });

    it("cleans up mock timer on unmount", () => {
      const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");

      const { unmount } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({
          mock: { enabled: true, generators: { a: () => 1 }, intervalMs: 100 },
        }),
      });

      unmount();

      expect(clearIntervalSpy).toHaveBeenCalled();
      clearIntervalSpy.mockRestore();
    });

    it("does not create EventSource in mock mode", () => {
      renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ mock: { enabled: true } }),
      });

      expect(MockEventSource.instances.length).toBe(0);
    });
  });

  describe("real EventSource connection", () => {
    it("creates EventSource with default URL and timezone param", () => {
      renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      expect(MockEventSource.instances.length).toBe(1);
      const es = MockEventSource.latest!;
      expect(es.url).toContain("/api/stream/connect");
      expect(es.url).toContain("timezone=");
    });

    it("creates EventSource with custom URL", () => {
      renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ url: "/custom/sse?token=abc" }),
      });

      const es = MockEventSource.latest!;
      // URL already has ?, so should use &
      expect(es.url).toContain("/custom/sse?token=abc&timezone=");
    });

    it("starts with connecting status", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      expect(result.current.connectionStatus).toBe("connecting");
    });

    it("transitions to connected on connected event", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "sess-123" } }),
        );
      });

      expect(result.current.connectionStatus).toBe("connected");
      expect(result.current.sessionId).toBe("sess-123");
    });

    it("handles reconnected event", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "reconnected",
          JSON.stringify({ payload: { sessionId: "sess-456" } }),
        );
      });

      expect(result.current.connectionStatus).toBe("connected");
      expect(result.current.sessionId).toBe("sess-456");
    });

    it("dispatches data events to listeners", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const cb = vi.fn();
      act(() => {
        result.current.addEventListener("my-resource", cb);
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "data",
          JSON.stringify({ resource: "my-resource", payload: { x: 1 } }),
        );
      });

      expect(cb).toHaveBeenCalledWith({ x: 1 });
    });

    it("handles heartbeat events", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const initialHeartbeat = result.current.lastHeartbeat;

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit("heartbeat");
      });

      // lastHeartbeat is throttled, advance timer to flush
      act(() => {
        vi.advanceTimersByTime(1100);
      });

      expect(result.current.lastHeartbeat).toBeGreaterThanOrEqual(initialHeartbeat);
    });

    it("handles gap events and dispatches to __gap__ listeners", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const gapCb = vi.fn();
      act(() => {
        result.current.addEventListener("__gap__orders", gapCb);
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "gap",
          JSON.stringify({ payload: { resource: "orders", reason: "timeout" } }),
        );
      });

      expect(gapCb).toHaveBeenCalledWith({
        resource: "orders",
        reason: "timeout",
      });
    });

    it("handles error events", () => {
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit("error", "Server error occurred");
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "[stream] SSE error event:",
        "Server error occurred",
      );

      consoleErrorSpy.mockRestore();
    });

    it("handles error events without data", () => {
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      // Emit error event without data (MessageEvent with no data => data is "")
      act(() => {
        es.__emit("error");
      });

      // Should not call console.error when data is falsy
      expect(consoleErrorSpy).not.toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });

    it("reconnects on EventSource onerror with backoff", () => {
      renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const firstEs = MockEventSource.latest!;
      expect(MockEventSource.instances.length).toBe(1);

      // Trigger error to force reconnect
      act(() => {
        firstEs.__triggerError();
      });

      expect(firstEs.readyState).toBe(2); // CLOSED

      // Advance past backoff delay (first retry: ~1s with jitter)
      act(() => {
        vi.advanceTimersByTime(2000);
      });

      expect(MockEventSource.instances.length).toBe(2);
    });

    it("shows reconnecting status after disconnect", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;

      // First connect
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "s1" } }),
        );
      });
      expect(result.current.connectionStatus).toBe("connected");

      // Trigger error
      act(() => {
        es.__triggerError();
      });
      expect(result.current.connectionStatus).toBe("disconnected");

      // Advance past backoff
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(result.current.connectionStatus).toBe("reconnecting");
    });

    it("cleans up on unmount", () => {
      const { unmount } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      expect(es.readyState).toBe(1); // OPEN

      unmount();

      expect(es.readyState).toBe(2); // CLOSED
    });

    it("cleans up retry timer on unmount during reconnect backoff", () => {
      const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

      const { unmount } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;

      // Trigger error to start reconnect backoff (sets retryTimerRef)
      act(() => {
        es.__triggerError();
      });

      // Unmount while backoff timer is still pending
      unmount();

      expect(clearTimeoutSpy).toHaveBeenCalled();
      clearTimeoutSpy.mockRestore();
    });

    it("cleans up heartbeat throttle timer on unmount", () => {
      const { unmount } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;

      // Connect and trigger a heartbeat to start the throttle timer
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "s-hb" } }),
        );
      });

      // Emit a heartbeat - this starts the throttle timer inside touchHeartbeat
      act(() => {
        es.__emit("heartbeat");
      });

      // Unmount while the heartbeat throttle timer (1s) is still pending
      unmount();

      // Should not throw; cleanup should clear the throttle timer
      expect(es.readyState).toBe(2);
    });

    it("heartbeat watchdog forces reconnect after timeout", () => {
      renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ heartbeatTimeoutMs: 5000 }),
      });

      const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      expect(MockEventSource.instances.length).toBe(1);

      // Advance past heartbeat timeout + watchdog interval (5s check interval)
      act(() => {
        vi.advanceTimersByTime(11000);
      });

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        "[stream] Heartbeat timeout, forcing reconnect",
      );

      consoleWarnSpy.mockRestore();
    });
  });

  describe("addEventListener / dispatch", () => {
    it("adds and removes listeners correctly", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ mock: { enabled: true } }),
      });

      const cb1 = vi.fn();
      const cb2 = vi.fn();

      let unsubscribe1: () => void;
      let unsubscribe2: () => void;

      act(() => {
        unsubscribe1 = result.current.addEventListener("res-a", cb1);
        unsubscribe2 = result.current.addEventListener("res-a", cb2);
      });

      // Both should receive dispatched data from mock generator
      createWrapper({
        mock: { enabled: true, generators: { "res-a": () => "data" }, intervalMs: 50 },
      });
      // Instead of re-creating, let's test via the addEventListener return value
      // by reusing the existing context

      // Unsubscribe cb1
      act(() => {
        unsubscribe1!();
      });

      // Clean up remaining
      act(() => {
        unsubscribe2!();
      });
    });

    it("removes resource map entry when last listener is unsubscribed", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ mock: { enabled: true } }),
      });

      let unsubscribe: () => void;
      act(() => {
        unsubscribe = result.current.addEventListener("solo-resource", vi.fn());
      });

      act(() => {
        unsubscribe!();
      });

      // Adding again should not cause issues
      act(() => {
        result.current.addEventListener("solo-resource", vi.fn());
      });
    });
  });

  describe("subscription registry", () => {
    it("registers and unregisters subscriptions", async () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      // Connect first
      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "sess-1" } }),
        );
      });

      act(() => {
        result.current.registerSubscription("sub-1", {
          resource: "users",
          params: { page: "1" },
        });
      });

      // Advance to flush the debounced sync
      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/stream/sessions/sess-1/subscriptions",
        expect.objectContaining({
          method: "PUT",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
          }),
        }),
      );

      // Unregister and verify sync is called again
      act(() => {
        result.current.unregisterSubscription("sub-1");
      });

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // Should have been called multiple times
      expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    });

    it("does not sync when subscriptionSync is false", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ subscriptionSync: false }),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "sess-2" } }),
        );
      });

      act(() => {
        result.current.registerSubscription("sub-1", { resource: "orders" });
      });

      act(() => {
        vi.advanceTimersByTime(100);
      });

      // fetch should not have been called for subscription sync
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it("deduplicates subscriptions by resource", async () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "sess-3" } }),
        );
      });

      act(() => {
        result.current.registerSubscription("sub-1", { resource: "users" });
        result.current.registerSubscription("sub-2", { resource: "users" });
        result.current.registerSubscription("sub-3", { resource: "orders" });
      });

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // Check the body sent to fetch - should deduplicate "users"
      const lastCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.at(-1);
      const body = JSON.parse(lastCall![1].body);
      const resources = body.subscriptions.map((s: { resource: string }) => s.resource);
      // "users" appears only once (deduplication), plus "orders"
      expect(resources).toEqual(["users", "orders"]);
    });

    it("syncs subscriptions when sessionId becomes available", async () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper(),
      });

      // Register subscription BEFORE connection
      act(() => {
        result.current.registerSubscription("sub-1", { resource: "events" });
      });

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // No session yet, fetch should not be called with actual subscription sync
      const callCountBefore = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length;

      // Now connect
      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "sess-delayed" } }),
        );
      });

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // Should have synced now
      const callCountAfter = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length;
      expect(callCountAfter).toBeGreaterThan(callCountBefore);
    });

    it("never syncs to the session of a connection that was disabled (sign-out, then another sign-in)", async () => {
      let disabled = false;
      function Wrapper({ children }: { children: ReactNode }) {
        return createElement(StreamProvider, { disabled, children });
      }
      const { result, rerender } = renderHook(() => useStreamContext(), { wrapper: Wrapper });

      act(() => {
        MockEventSource.latest!.__emit("connected", JSON.stringify({ payload: { sessionId: "sess-first-account" } }));
      });
      expect(result.current.sessionId).toBe("sess-first-account");

      // Sign-out: the app disables the stream.
      disabled = true;
      rerender();
      expect(result.current.sessionId).toBeNull();

      // Sign-in as another account: the stream is enabled again and the next page subscribes
      // before the new connection has announced its session.
      disabled = false;
      rerender();
      act(() => {
        result.current.registerSubscription("sub-1", { resource: "visits" });
      });
      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      const urls = () => (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
      expect(urls()).not.toContain("/api/stream/sessions/sess-first-account/subscriptions");

      act(() => {
        MockEventSource.latest!.__emit("connected", JSON.stringify({ payload: { sessionId: "sess-second-account" } }));
      });
      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      expect(urls()).toEqual(["/api/stream/sessions/sess-second-account/subscriptions"]);
    });

    it("forgets the session of a connection that dropped until the next one announces its own", async () => {
      const { result } = renderHook(() => useStreamContext(), { wrapper: createWrapper() });

      act(() => {
        MockEventSource.latest!.__emit("connected", JSON.stringify({ payload: { sessionId: "sess-dropped" } }));
      });
      act(() => {
        MockEventSource.latest!.__triggerError();
      });
      expect(result.current.sessionId).toBeNull();

      act(() => {
        result.current.registerSubscription("sub-1", { resource: "visits" });
      });
      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      expect(globalThis.fetch).not.toHaveBeenCalled();
    });
  });

  describe("subscription sync retry", () => {
    const SYNC_URL = (sessionId: string) => `/api/stream/sessions/${sessionId}/subscriptions`;
    const fetchMock = () => globalThis.fetch as ReturnType<typeof vi.fn>;
    const syncUrls = () => fetchMock().mock.calls.map((c) => c[0] as string);
    const answer = (status: number) => () => Promise.resolve(new Response(null, { status }));
    const logSummaries = () =>
      vi.mocked(appendStreamLog).mock.calls.map((c) => c[0].summary ?? "");

    function announce(sessionId: string, event = "connected") {
      act(() => {
        MockEventSource.latest!.__emit(event, JSON.stringify({ payload: { sessionId } }));
      });
    }

    async function advance(ms: number) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    }

    /** A provider with one subscription registered before the connection announces its session. */
    function renderSubscribed(props: Record<string, unknown> = {}) {
      const rendered = renderHook(() => useStreamContext(), {
        // The watchdog is kept out of these tests: they wait longer than a heartbeat without sending one.
        wrapper: createWrapper({ heartbeatTimeoutMs: 3_600_000, ...props }),
      });
      act(() => {
        rendered.result.current.registerSubscription("sub-1", { resource: "visits" });
      });
      return rendered;
    }

    beforeEach(() => {
      vi.mocked(appendStreamLog).mockClear();
      // No jitter: the reconnect backoff is exactly 1 s, 2 s, 4 s, ...
      vi.spyOn(Math, "random").mockReturnValue(0.5);
    });

    afterEach(() => {
      vi.mocked(Math.random).mockRestore();
    });

    it("sends exactly one request when the first one succeeds", async () => {
      renderSubscribed();
      announce("sess-1");
      await advance(60_000);

      expect(syncUrls()).toEqual([SYNC_URL("sess-1")]);
      expect(MockEventSource.instances.length).toBe(1);
    });

    it("sends the request again 1 s after a 500, and stops once it succeeds", async () => {
      fetchMock().mockImplementationOnce(answer(500));
      renderSubscribed();
      announce("sess-1");

      await advance(0);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      await advance(999);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      await advance(1);
      expect(fetchMock()).toHaveBeenCalledTimes(2);

      await advance(60_000);
      expect(syncUrls()).toEqual([SYNC_URL("sess-1"), SYNC_URL("sess-1")]);
      expect(MockEventSource.instances.length).toBe(1);
      expect(logSummaries()).toContain("Subscription sync failed (HTTP 500); retry 1 of 3 in 1000ms");
    });

    it("sends the request again 1 s after a network error, and stops once it succeeds", async () => {
      fetchMock().mockImplementationOnce(() => Promise.reject(new TypeError("Failed to fetch")));
      renderSubscribed();
      announce("sess-1");

      await advance(0);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      await advance(999);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      await advance(1);
      expect(fetchMock()).toHaveBeenCalledTimes(2);

      await advance(60_000);
      expect(fetchMock()).toHaveBeenCalledTimes(2);
      expect(MockEventSource.instances.length).toBe(1);
      expect(logSummaries()).toContain("Subscription sync failed (Failed to fetch); retry 1 of 3 in 1000ms");
    });

    it("waits 1 s, 2 s and 4 s between attempts, then reconnects when the fourth fails", async () => {
      fetchMock().mockImplementation(answer(500));
      const { result } = renderSubscribed();
      announce("sess-1");

      await advance(0);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      await advance(1000);
      expect(fetchMock()).toHaveBeenCalledTimes(2);
      await advance(1999);
      expect(fetchMock()).toHaveBeenCalledTimes(2);
      await advance(1);
      expect(fetchMock()).toHaveBeenCalledTimes(3);
      await advance(3999);
      expect(fetchMock()).toHaveBeenCalledTimes(3);
      expect(result.current.connectionStatus).toBe("connected");
      await advance(1);
      expect(fetchMock()).toHaveBeenCalledTimes(4);

      // The fourth failure closes the connection and opens a new one after the reconnect backoff.
      expect(result.current.connectionStatus).toBe("disconnected");
      expect(result.current.sessionId).toBeNull();
      expect(MockEventSource.instances[0].readyState).toBe(2);
      expect(MockEventSource.instances.length).toBe(1);
      await advance(1000);
      expect(MockEventSource.instances.length).toBe(2);
      expect(fetchMock()).toHaveBeenCalledTimes(4);
      expect(logSummaries()).toContain("Subscription sync failed (HTTP 500) after 4 attempts; reconnecting");
    });

    it("stops at maxConsecutiveRetries when the subscription keeps failing across reconnects", async () => {
      fetchMock().mockImplementation(answer(500));
      const { result } = renderSubscribed({ maxConsecutiveRetries: 2 });

      announce("sess-1");
      await advance(7000); // four attempts, then reconnect #1 (backoff 1 s)
      await advance(1000);
      expect(MockEventSource.instances.length).toBe(2);

      announce("sess-2");
      await advance(7000); // four attempts, then reconnect #2 (backoff 2 s)
      await advance(2000);
      expect(MockEventSource.instances.length).toBe(3);

      announce("sess-3");
      await advance(7000); // four attempts, then the cap
      expect(logSummaries()).toContain("Max retries (2) reached; stopped reconnecting");

      await advance(600_000);
      expect(MockEventSource.instances.length).toBe(3);
      expect(fetchMock()).toHaveBeenCalledTimes(12);
      expect(result.current.connectionStatus).toBe("disconnected");
    });

    it("keeps retrying and reconnecting with maxConsecutiveRetries={Infinity}", async () => {
      fetchMock().mockImplementation(answer(500));
      renderSubscribed({ maxConsecutiveRetries: Infinity });

      for (let cycle = 1; cycle <= 6; cycle++) {
        announce(`sess-${cycle}`);
        await advance(7000);
        await advance(10_000);
        expect(MockEventSource.instances.length).toBe(cycle + 1);
      }
      expect(logSummaries().some((s) => s.startsWith("Max retries"))).toBe(false);
    });

    it("sends the waiting retry to the new session only, when the session changes meanwhile", async () => {
      fetchMock().mockImplementationOnce(answer(500));
      renderSubscribed();
      announce("sess-old");
      await advance(500);
      expect(syncUrls()).toEqual([SYNC_URL("sess-old")]);

      announce("sess-new", "reconnected");
      await advance(60_000);

      expect(syncUrls()).toEqual([SYNC_URL("sess-old"), SYNC_URL("sess-new")]);
    });

    it("drops the waiting retry when the connection drops", async () => {
      fetchMock().mockImplementationOnce(answer(500));
      renderSubscribed();
      announce("sess-old");
      await advance(500);

      act(() => {
        MockEventSource.latest!.__triggerError();
      });
      // Past the retry (1 s after the failure) and short of the reconnect (1 s after the drop).
      await advance(900);

      expect(syncUrls()).toEqual([SYNC_URL("sess-old")]);
      expect(MockEventSource.instances.length).toBe(1);
    });

    it("schedules nothing for a late failure of an attempt sent to an old session", async () => {
      let failOld!: (response: Response) => void;
      fetchMock().mockImplementationOnce(() => new Promise<Response>((resolve) => { failOld = resolve; }));
      renderSubscribed();
      announce("sess-old");
      await advance(0);

      announce("sess-new", "reconnected");
      await advance(0);
      expect(syncUrls()).toEqual([SYNC_URL("sess-old"), SYNC_URL("sess-new")]);

      await act(async () => {
        failOld(new Response(null, { status: 500 }));
      });
      await advance(60_000);

      expect(syncUrls()).toEqual([SYNC_URL("sess-old"), SYNC_URL("sess-new")]);
      expect(MockEventSource.instances.length).toBe(1);
    });

    it("drops the waiting retry and sends the new list once when the subscription list changes", async () => {
      fetchMock().mockImplementationOnce(answer(500));
      const { result } = renderSubscribed();
      announce("sess-1");
      await advance(500);
      expect(fetchMock()).toHaveBeenCalledTimes(1);

      act(() => {
        result.current.registerSubscription("sub-2", { resource: "alarms" });
      });
      await advance(60_000);

      expect(fetchMock()).toHaveBeenCalledTimes(2);
      const body = JSON.parse(fetchMock().mock.calls[1][1].body);
      expect(body.subscriptions.map((s: { resource: string }) => s.resource)).toEqual(["visits", "alarms"]);
    });

    it.each([401, 403])("neither retries nor reconnects on a %i", async (status) => {
      fetchMock().mockImplementation(answer(status));
      const { result } = renderSubscribed();
      announce("sess-1");
      await advance(60_000);

      expect(fetchMock()).toHaveBeenCalledTimes(1);
      expect(MockEventSource.instances.length).toBe(1);
      expect(result.current.connectionStatus).toBe("connected");
      expect(logSummaries()).toContain(`Subscription sync refused (HTTP ${status}); not retried`);

      // The next sync that is asked for is sent.
      act(() => {
        result.current.registerSubscription("sub-2", { resource: "alarms" });
      });
      await advance(0);
      expect(fetchMock()).toHaveBeenCalledTimes(2);
    });

    it("sends nothing after the provider is disabled while a retry is waiting", async () => {
      fetchMock().mockImplementation(answer(500));
      // createWrapper reads the props at each render, so the change below reaches the provider.
      const props = { disabled: false, heartbeatTimeoutMs: 3_600_000 };
      const { result, rerender } = renderHook(() => useStreamContext(), { wrapper: createWrapper(props) });
      act(() => {
        result.current.registerSubscription("sub-1", { resource: "visits" });
      });
      announce("sess-1");
      await advance(500);
      expect(fetchMock()).toHaveBeenCalledTimes(1);

      props.disabled = true;
      rerender();
      expect(vi.getTimerCount()).toBe(0);
      await advance(60_000);

      expect(fetchMock()).toHaveBeenCalledTimes(1);
      expect(MockEventSource.instances.length).toBe(1);
    });

    it("sends nothing and leaves no timer after an unmount while a retry is waiting", async () => {
      fetchMock().mockImplementation(answer(500));
      const { unmount } = renderSubscribed();
      announce("sess-1");
      // Past the heartbeat throttle, so the retry is the only timer of the provider left to clear.
      await advance(1500);
      expect(fetchMock()).toHaveBeenCalledTimes(2);

      unmount();
      expect(vi.getTimerCount()).toBe(0);
      await advance(60_000);

      expect(fetchMock()).toHaveBeenCalledTimes(2);
      expect(MockEventSource.instances.length).toBe(1);
    });

    it("sends a failed request once in mock mode, as before", async () => {
      fetchMock().mockImplementation(answer(500));
      renderSubscribed({ mock: { enabled: true } });
      await advance(60_000);

      expect(syncUrls()).toEqual([SYNC_URL("mock-session")]);
    });

    describe("consecutive-retry counter", () => {
      /** Two failed connections in a row: the next backoff would be 4 s. */
      async function failTwice() {
        act(() => {
          MockEventSource.latest!.__triggerError();
        });
        await advance(1000);
        act(() => {
          MockEventSource.latest!.__triggerError();
        });
        await advance(2000);
        expect(MockEventSource.instances.length).toBe(3);
      }

      /** The connection drops; a counter at 0 gives a backoff of 1 s. */
      async function expectBackoffOfOneSecond() {
        const before = MockEventSource.instances.length;
        act(() => {
          MockEventSource.latest!.__triggerError();
        });
        await advance(999);
        expect(MockEventSource.instances.length).toBe(before);
        await advance(1);
        expect(MockEventSource.instances.length).toBe(before + 1);
      }

      it("is reset at connect when nothing is registered", async () => {
        renderHook(() => useStreamContext(), { wrapper: createWrapper({ heartbeatTimeoutMs: 3_600_000 }) });
        await failTwice();
        announce("sess-1");
        await expectBackoffOfOneSecond();
        expect(fetchMock()).not.toHaveBeenCalled();
      });

      it("is reset at connect when subscriptionSync is false", async () => {
        renderSubscribed({ subscriptionSync: false });
        await failTwice();
        announce("sess-1");
        await expectBackoffOfOneSecond();
        expect(fetchMock()).not.toHaveBeenCalled();
      });

      it("is reset when the subscription request succeeds", async () => {
        renderSubscribed();
        await failTwice();
        announce("sess-1");
        await advance(0);
        expect(fetchMock()).toHaveBeenCalledTimes(1);
        await expectBackoffOfOneSecond();
      });

      it("is not reset by a connection whose subscription request has not succeeded", async () => {
        fetchMock().mockImplementation(answer(500));
        renderSubscribed();
        await failTwice();
        announce("sess-1");
        await advance(0);

        act(() => {
          MockEventSource.latest!.__triggerError();
        });
        await advance(3999);
        expect(MockEventSource.instances.length).toBe(3);
        await advance(1);
        expect(MockEventSource.instances.length).toBe(4);
      });
    });
  });

  describe("custom protocol", () => {
    it("uses custom protocol parsers", () => {
      const customProtocol: StreamProtocol = {
        parseConnected: (data: string) => {
          const obj = JSON.parse(data);
          return { sessionId: obj.sid };
        },
        parseData: (data: string) => {
          const obj = JSON.parse(data);
          return { resource: obj.type, payload: obj.body };
        },
        parseGap: (data: string) => {
          const obj = JSON.parse(data);
          return { resource: obj.res, reason: obj.msg };
        },
      };

      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({ protocol: customProtocol }),
      });

      const es = MockEventSource.latest!;

      // Test custom connected parser
      act(() => {
        es.__emit("connected", JSON.stringify({ sid: "custom-session" }));
      });

      expect(result.current.sessionId).toBe("custom-session");

      // Test custom data parser
      const cb = vi.fn();
      act(() => {
        result.current.addEventListener("my-type", cb);
      });

      act(() => {
        es.__emit("data", JSON.stringify({ type: "my-type", body: { val: 99 } }));
      });

      expect(cb).toHaveBeenCalledWith({ val: 99 });

      // Test custom gap parser
      const gapCb = vi.fn();
      act(() => {
        result.current.addEventListener("__gap__items", gapCb);
      });

      act(() => {
        es.__emit("gap", JSON.stringify({ res: "items", msg: "overflow" }));
      });

      expect(gapCb).toHaveBeenCalledWith({ resource: "items", reason: "overflow" });
    });
  });

  describe("custom event names", () => {
    it("uses custom SSE event type names", () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({
          eventNames: {
            connected: "CONNECTED",
            reconnected: "RECONNECTED",
            data: "DATA",
            heartbeat: "HEARTBEAT",
            gap: "GAP",
            error: "ERROR",
          },
        }),
      });

      const es = MockEventSource.latest!;

      // Use custom event name
      act(() => {
        es.__emit(
          "CONNECTED",
          JSON.stringify({ payload: { sessionId: "custom-name-sess" } }),
        );
      });

      expect(result.current.sessionId).toBe("custom-name-sess");
      expect(result.current.connectionStatus).toBe("connected");
    });
  });

  describe("custom subscriptionSync config", () => {
    it("uses custom sync URL and method", async () => {
      const { result } = renderHook(() => useStreamContext(), {
        wrapper: createWrapper({
          subscriptionSync: {
            url: (sid: string) => `/custom/sync/${sid}`,
            method: "POST",
            body: (subs: unknown[]) => ({ data: subs }),
          },
        }),
      });

      const es = MockEventSource.latest!;
      act(() => {
        es.__emit(
          "connected",
          JSON.stringify({ payload: { sessionId: "s-custom" } }),
        );
      });

      act(() => {
        result.current.registerSubscription("id-1", { resource: "test" });
      });

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/custom/sync/s-custom",
        expect.objectContaining({
          method: "POST",
        }),
      );

      const body = JSON.parse(
        (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1].body,
      );
      expect(body).toEqual({ data: [{ resource: "test" }] });
    });
  });
});
