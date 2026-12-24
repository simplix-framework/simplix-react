import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18nConfig } from "../create-i18n-config.js";
import { buildModuleTranslations, getModuleTranslationRegistry } from "../module-translations.js";
import { getDomainTranslationRegistry } from "../domain-translations.js";

type Loader = () => Promise<{ default: Record<string, unknown> }>;

const panel = (en: Loader, ko: Loader) =>
  buildModuleTranslations({ namespace: "first", locales: ["en", "ko"], components: { panel: { en, ko } } });
const arrives = (title: string): Loader => async () => ({ default: { title } });
const brokeOff = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));

/** What became of the start so far. */
function watched(ready: Promise<void>) {
  const state = { now: "waiting" };
  ready.then(
    () => (state.now = "ready"),
    () => (state.now = "failed"),
  );
  return state;
}

describe("i18nReady when a file does not arrive", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (getModuleTranslationRegistry() as Map<string, unknown>).clear();
    (getDomainTranslationRegistry() as Map<string, unknown>).clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("asks again for a file of the language on screen", async () => {
    const ko = vi.fn<Loader>().mockImplementationOnce(brokeOff).mockImplementation(arrives("제목"));
    const { adapter, i18nReady } = createI18nConfig({ defaultLocale: "ko", moduleTranslations: [panel(arrives("Title"), ko)] });
    const state = watched(i18nReady);
    await vi.advanceTimersByTimeAsync(400);
    expect(state.now).toBe("waiting");
    await vi.advanceTimersByTimeAsync(100);
    expect(state.now).toBe("ready");
    expect(adapter.t("first/panel:title")).toBe("제목");
  });

  it("fails once the language on screen did not arrive three times", async () => {
    const ko = vi.fn<Loader>(brokeOff);
    const { i18nReady } = createI18nConfig({ defaultLocale: "ko", moduleTranslations: [panel(arrives("Title"), ko)] });
    const state = watched(i18nReady);
    await vi.advanceTimersByTimeAsync(2_500);
    expect(state.now).toBe("failed");
    expect(ko).toHaveBeenCalledTimes(3);
  });

  it("starts without a language nobody reads, and draws it once it arrives", async () => {
    const told = vi.spyOn(console, "error").mockImplementation(() => {});
    let open = false;
    const en = vi.fn<Loader>(() => (open ? arrives("Title")() : brokeOff()));
    const { adapter, i18nReady } = createI18nConfig({ defaultLocale: "ko", moduleTranslations: [panel(en, arrives("제목"))] });
    const state = watched(i18nReady);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(state.now).toBe("ready");
    await vi.advanceTimersByTimeAsync(40_000);
    expect(told).toHaveBeenCalledTimes(1);
    open = true;
    await vi.advanceTimersByTimeAsync(40_000);
    await adapter.setLocale("en");
    expect(adapter.t("first/panel:title")).toBe("Title");
  });

  it("does not wait for a language nobody reads that hangs", async () => {
    const { i18nReady } = createI18nConfig({ defaultLocale: "ko", moduleTranslations: [panel(() => new Promise(() => {}), arrives("제목"))] });
    const state = watched(i18nReady);
    await vi.advanceTimersByTimeAsync(1_900);
    expect(state.now).toBe("waiting");
    await vi.advanceTimersByTimeAsync(100);
    expect(state.now).toBe("ready");
  });
});
