import { useSyncExternalStore } from "react";
import { generateLocalId } from "./local-id";

export interface Toast {
  id: string;
  type: "success" | "warning" | "error" | "info";
  message: string;
  action?: ToastAction;
}

/**
 * What the toast's one action does: go somewhere, or run something on the spot (an undo).
 *
 * <p>A `run` action closes the toast after it runs, so pressing 「실행 취소」 twice cannot undo
 * twice.
 */
export type ToastAction = { label: string; href: string } | { label: string; run: () => void };

const MAX_TOASTS = 5;
const AUTO_DISMISS_MS: Record<Toast["type"], number | null> = {
  success: 5000,
  info: 5000,
  warning: 10000,
  // Errors linger longer but still auto-dismiss: a permanent toast survives
  // route changes and can sit over action buttons indefinitely.
  error: 15000,
};
/** The least time of a toast that offers an action: read, decided about and reached. */
const ACTION_DISMISS_MS = 10000;
/** The least time left to a toast once it is let go of, so it never vanishes in the moment the pointer leaves it. */
const RELEASED_DISMISS_MS = 2000;

// Module-level state
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** When the running timer of a toast ends, and what a held toast has left. */
const endsAt = new Map<string, number>();
const timeLeft = new Map<string, number>();
/** What holds a toast on screen: the pointer over it, the focus inside it. */
type ToastHold = "pointer" | "focus";
const holds = new Map<string, Set<ToastHold>>();

function emit() {
  listeners.forEach((l) => l());
}

function dismissAfter(id: string, ms: number) {
  endsAt.set(id, Date.now() + ms);
  timers.set(
    id,
    setTimeout(() => removeToast(id), ms),
  );
}

/** Stops what runs for a toast and forgets it. */
function forgetTimer(id: string) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  endsAt.delete(id);
  timeLeft.delete(id);
  holds.delete(id);
}

function hold(id: string, by: ToastHold) {
  const held = holds.get(id) ?? new Set<ToastHold>();
  holds.set(id, held.add(by));
  const timer = timers.get(id);
  if (!timer) return;
  clearTimeout(timer);
  timers.delete(id);
  timeLeft.set(id, (endsAt.get(id) ?? 0) - Date.now());
}

function release(id: string, by: ToastHold) {
  const held = holds.get(id);
  held?.delete(by);
  if (held && held.size > 0) return;
  holds.delete(id);
  const left = timeLeft.get(id);
  if (left === undefined) return;
  timeLeft.delete(id);
  dismissAfter(id, Math.max(left, RELEASED_DISMISS_MS));
}

/**
 * The handlers a container spreads on the element of a toast: it stays on screen while the pointer is over it
 * or the focus is inside it, and what was left of its time runs on afterwards. A toast that vanished under the
 * pointer took its action away in the moment of the press, which then fell on the screen below.
 *
 * @param id - the toast the element draws
 */
export function toastHoldProps(id: string): {
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
} {
  return {
    onPointerEnter: () => hold(id, "pointer"),
    onPointerLeave: () => release(id, "pointer"),
    onFocus: () => hold(id, "focus"),
    onBlur: () => release(id, "focus"),
  };
}

function generateId(): string {
  return `toast-${generateLocalId()}`;
}

/**
 * Raises a toast. One that says the same as a toast still on screen is not raised a second time.
 *
 * @returns the id of the toast on screen, which {@link removeToast} withdraws: a failure that the next attempt has
 * overcome is not left standing beside its success
 */
export function addToast(toast: Omit<Toast, "id">): string {
  const standing = toasts.find(
    (t) => t.type === toast.type && t.message === toast.message,
  );
  if (standing) return standing.id;

  const id = generateId();
  const newToast: Toast = { ...toast, id };

  toasts = [...toasts, newToast];

  // Enforce max visible toasts
  if (toasts.length > MAX_TOASTS) {
    const removed = toasts[0];
    toasts = toasts.slice(1);
    forgetTimer(removed.id);
  }

  // Auto-dismiss
  const duration = AUTO_DISMISS_MS[toast.type];
  if (duration !== null) dismissAfter(id, toast.action ? Math.max(duration, ACTION_DISMISS_MS) : duration);

  emit();
  return id;
}

export function removeToast(id: string) {
  forgetTimer(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/**
 * Runs a toast's `run` action and closes the toast; a link action is followed by the container.
 *
 * @param id - the toast whose action was pressed
 */
export function runToastAction(id: string) {
  const toast = toasts.find((t) => t.id === id);
  if (toast?.action && "run" in toast.action) {
    toast.action.run();
    removeToast(id);
  }
}

export function useToastStore() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => toasts,
  );
}
