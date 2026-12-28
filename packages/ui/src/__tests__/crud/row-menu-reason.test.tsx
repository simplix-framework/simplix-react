// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { RowActionCell } from "../../crud/shared/row-actions";
import { UIProvider } from "../../provider/ui-provider";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});

const REASON = "A visit is still ahead.";

/** The entry of the open menu: whether it keeps its row whole, whether its name is faded, and what it says. */
function entry(name: string) {
  const item = screen.getAllByRole("menuitem").find((one) => one.textContent?.startsWith(name))!;
  const label = item.querySelector("[data-faded]") ?? item.querySelector("span > span")!;
  return { explained: item.getAttribute("data-part-explained"), faded: label.getAttribute("data-faded"), text: item.textContent };
}

async function openMenu() {
  const button = screen.getAllByRole("button").find((one) => one.getAttribute("aria-label")?.includes("common.moreActions"))!;
  await act(async () => void fireEvent.keyDown(button, { key: "Enter" }));
}

describe("an entry of a row's menu that cannot be taken", () => {
  it("fades its name and leaves the reason to be read", async () => {
    render(
      <UIProvider>
        <RowActionCell
          row={{ id: "r1" }}
          variant="icon"
          fold="all"
          actions={[
            { type: "delete", label: "Erase", onClick: () => undefined, disabled: () => true, disabledReason: () => REASON },
            { type: "edit", label: "Merge", onClick: () => undefined, disabled: () => true },
          ]}
        />
      </UIProvider>,
    );
    await openMenu();
    expect(entry("Erase")).toEqual({ explained: "true", faded: "true", text: `Erase${REASON}` });
    // With nothing to say the whole entry stays faded, as the menu draws it.
    expect(entry("Merge").explained).not.toBe("true");
  });
});
