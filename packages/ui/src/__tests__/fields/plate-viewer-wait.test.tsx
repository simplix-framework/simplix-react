// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const impl = vi.hoisted(() => ({ load: async (): Promise<unknown> => ({}) }));
// The renderer's own module, loaded as slowly or as badly as a test says.
vi.mock("../../utils/lazy-data", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../utils/lazy-data")>();
  return { ...original, createLazyData: () => original.createLazyData(() => impl.load()) };
});

const VALUE = JSON.stringify([
  { type: "h2", children: [{ text: "Rules" }] },
  { type: "p", children: [{ text: "안전" , bold: true }, { text: "모를 쓰세요" }] },
  { type: "ul", children: [{ type: "li", children: [{ text: "one" }] }, { type: "li", children: [{ text: "two" }] }] },
  { type: "p", children: [{ text: "" }] },
]);
const Formatted = () => <p>formatted</p>;
const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));

/** The viewer as a page that has not shown a document yet holds it. */
async function freshViewer() {
  vi.resetModules();
  return import("../../fields/plate-editor/plate-viewer");
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PlateViewer until its renderer has arrived", () => {
  it("holds the place of the document as one busy status, and draws the document in it", async () => {
    let arrive: (module: unknown) => void = () => undefined;
    impl.load = () => new Promise((resolve) => (arrive = resolve));
    const { PlateViewer } = await freshViewer();
    render(<PlateViewer value={VALUE} />);
    await settle();
    const waiting = screen.getByRole("status");
    expect(waiting.getAttribute("aria-busy")).toBe("true");
    expect(waiting.getAttribute("aria-label")).toBeTruthy();
    arrive({ PlateViewerImpl: Formatted });
    await settle();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("formatted")).toBeTruthy();
  });

  it("draws a document at once whose renderer was loaded ahead", async () => {
    impl.load = async () => ({ PlateViewerImpl: Formatted });
    const { PlateViewer, preloadPlateViewer } = await freshViewer();
    await preloadPlateViewer();
    render(<PlateViewer value={VALUE} />);
    expect(screen.getByText("formatted")).toBeTruthy();
  });

  it("draws the words of a document whose renderer could not be fetched, and formats them once it is", async () => {
    const load = vi.fn<() => Promise<unknown>>().mockRejectedValueOnce(new Error("broke off")).mockResolvedValue({ PlateViewerImpl: Formatted });
    impl.load = load;
    const { PlateViewer } = await freshViewer();
    const { container } = render(<PlateViewer value={VALUE} />);
    await settle();
    expect(screen.queryByRole("status")).toBeNull();
    expect(Array.from(container.querySelectorAll("p")).map((line) => line.textContent)).toEqual(["Rules", "안전모를 쓰세요", "one\ntwo"]);
    await act(async () => vi.advanceTimersByTimeAsync(1_000));
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.getByText("formatted")).toBeTruthy();
  });

  it("never rejects a load made ahead", async () => {
    impl.load = () => Promise.reject(new Error("broke off"));
    const { preloadPlateViewer } = await freshViewer();
    await expect(preloadPlateViewer()).resolves.toBeUndefined();
  });
});
