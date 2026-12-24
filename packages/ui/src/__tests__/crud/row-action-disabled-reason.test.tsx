// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

import { RowActionCell } from "../../crud/shared/row-actions";
import { UIProvider } from "../../provider/ui-provider";

interface Row {
  readonly id: string;
}

const row: Row = { id: "r1" };

const onAct = vi.fn();

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});

function cell(variant: "icon" | "outline", reason: string | null = "이 화면은 아직 만들지 않았습니다") {
  return render(
    <UIProvider>
      <RowActionCell<Row>
        row={row}
        variant={variant}
        actions={[
          {
            type: "delete",
            label: "취소",
            onClick: onAct,
            disabled: () => true,
            disabledReason: () => reason ?? undefined,
          },
        ]}
      />
    </UIProvider>,
  );
}

describe("a disabled row action says why", () => {
  /** A disabled button takes no focus and hears no press, so its reason was a mouse's alone. */
  it.each([
    ["icon", "취소: 이 화면은 아직 만들지 않았습니다"],
    ["outline", "이 화면은 아직 만들지 않았습니다"],
  ] as const)("on the focus and on a press, and does nothing (%s)", async (variant, reason) => {
    cell(variant);
    const button = screen.getByRole("button", { name: "취소" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    act(() => button.focus());
    expect(document.activeElement).toBe(button);
    expect((await screen.findByRole("tooltip")).textContent).toBe(reason);
    act(() => button.blur());
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    fireEvent.click(button);
    expect((await screen.findByRole("tooltip")).textContent).toBe(reason);
    expect(onAct).not.toHaveBeenCalled();
  });

  it("stays a disabled button where it has no reason", () => {
    cell("outline", null);
    expect((screen.getByRole("button", { name: "취소" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
