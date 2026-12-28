// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { useHoldRecordPlace, useOpenDialogCount } from "../../crud/patterns/use-record-on-phone";
import { ConfirmDialog } from "../../crud/shared/confirm-dialog";

afterEach(cleanup);

const Count = () => <output>{useOpenDialogCount()}</output>;
const Command = ({ open }: { readonly open: boolean }) => {
  useHoldRecordPlace(open);
  return null;
};
const count = () => screen.getByText(/^\d+$/).textContent;

it("counts the dialogs that stand open, a confirmation among them, and each only while it is open", () => {
  const draw = (command: boolean, confirm: boolean) => (
    <>
      <Count />
      <Command open={command} />
      <ConfirmDialog open={confirm} onOpenChange={() => {}} title="Save it?" onConfirm={() => {}} />
    </>
  );
  const { rerender } = render(draw(false, false));
  expect(count()).toBe("0");
  rerender(draw(false, true));
  expect(count()).toBe("1");
  rerender(draw(true, true));
  expect(count()).toBe("2");
  rerender(draw(true, false));
  expect(count()).toBe("1");
  rerender(draw(false, false));
  expect(count()).toBe("0");
});
