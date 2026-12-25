// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
}));

vi.mock("../../provider/ui-provider", () => {
  const mockSectionShell = ({ title, children }: { title?: React.ReactNode; children?: React.ReactNode }) => (
    <section>
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
  const mockComponents = {
    Button: (props: Record<string, unknown>) => <button {...props} />,
    SectionShell: mockSectionShell,
  };
  return {
    useUIComponents: () => mockComponents,
    useFlatUIComponents: () => mockComponents,
  };
});

import React from "react";
import { CrudDetail } from "../../crud/detail/crud-detail";

describe("CrudDetail (DetailRoot)", () => {
  it("renders with data-testid", () => {
    render(<CrudDetail>Content here</CrudDetail>);
    expect(screen.getByTestId("crud-detail")).toBeTruthy();
  });

  it("renders children", () => {
    render(<CrudDetail>Hello Detail</CrudDetail>);
    expect(screen.getByText("Hello Detail")).toBeTruthy();
  });

  it("renders header when provided", () => {
    render(
      <CrudDetail header={<span>My Header</span>}>
        Body
      </CrudDetail>,
    );
    expect(screen.getByText("My Header")).toBeTruthy();
  });

  it("renders close button when onClose is provided", () => {
    const onClose = vi.fn();
    render(
      <CrudDetail onClose={onClose}>
        Body
      </CrudDetail>,
    );
    // The close button wraps an XIcon svg
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(buttons[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders footer when provided", () => {
    render(
      <CrudDetail footer={<div>Footer Content</div>}>
        Body
      </CrudDetail>,
    );
    expect(screen.getByText("Footer Content")).toBeTruthy();
  });

  it("does not render footer slot when not provided", () => {
    const { container } = render(<CrudDetail>Body</CrudDetail>);
    const footerSlot = container.querySelector("[data-crud-slot='footer']");
    expect(footerSlot).toBeNull();
  });

  it("shows loading overlay when isLoading is true", () => {
    render(<CrudDetail isLoading={true}>Content</CrudDetail>);
    const output = screen.getByRole("status");
    expect(output.getAttribute("aria-busy")).toBe("true");
  });

  it("does not show loading overlay when isLoading is false", () => {
    const { container } = render(<CrudDetail isLoading={false}>Content</CrudDetail>);
    expect(container.querySelector("[aria-busy]")).toBeNull();
    expect(container.querySelector('[data-crud-slot="body"]')?.firstElementChild?.className).not.toMatch(/\bmin-h-/);
  });

  // The content is as low as its padding or a row of tabs until the record is read. The circle in its
  // middle was cut by the scrolling body, or lay over the tabs.
  it("gives the loading circle room of its own, below what already stands and in view", () => {
    render(<CrudDetail isLoading />);
    const veil = screen.getByRole("status");
    expect(veil.parentElement?.className).toMatch(/(^| )min-h-44( |$)/);
    expect(veil.className).not.toContain("items-center");
    const circle = veil.firstElementChild?.className ?? "";
    expect(circle).toMatch(/(^| )mt-32( |$)/);
    expect(circle).toMatch(/(^| )sticky top-32( |$)/);
  });

  it("sets the close on the head's first line, whatever the head's height", () => {
    const { container } = render(
      <CrudDetail onClose={vi.fn()} header={<div>Title<br />Subtitle</div>}>
        Body
      </CrudDetail>,
    );
    const head = container.querySelector('[data-crud-slot="header"]');
    expect(head?.className).toContain("items-start");
    expect(head?.className).not.toContain("items-center");
  });

  it("marks the actions row bare when all it holds is the close the header draws", () => {
    const { container } = render(
      <CrudDetail onClose={vi.fn()} footer={<CrudDetail.DefaultActions onClose={vi.fn()} />}>
        Body
      </CrudDetail>,
    );
    const row = container.querySelector('[data-part="crud-detail-actions"]');
    expect(row?.getAttribute("data-part-bare")).toBe("true");
  });

  it("draws the actions row when it holds a command beside that close", () => {
    const { container } = render(
      <CrudDetail onClose={vi.fn()} footer={<CrudDetail.DefaultActions onClose={vi.fn()} onEdit={vi.fn()} />}>
        Body
      </CrudDetail>,
    );
    expect(container.querySelector('[data-part="crud-detail-actions"]')?.getAttribute("data-part-bare")).toBe("false");
  });

  it("draws the actions row when an extra action is handed to it", () => {
    const { container } = render(
      <CrudDetail onClose={vi.fn()} footer={<CrudDetail.DefaultActions onClose={vi.fn()}><button type="button">Approve</button></CrudDetail.DefaultActions>}>
        Body
      </CrudDetail>,
    );
    expect(container.querySelector('[data-part="crud-detail-actions"]')?.getAttribute("data-part-bare")).toBe("false");
  });

  it("draws the footer close when the header draws none", () => {
    const { container } = render(
      <CrudDetail header={<div>Title</div>} footer={<CrudDetail.DefaultActions onClose={vi.fn()} />}>
        Body
      </CrudDetail>,
    );
    expect(container.querySelector('[data-part="crud-detail-actions"]')?.getAttribute("data-part-bare")).toBe("false");
  });

  it("does not render header bar when neither onClose nor header provided", () => {
    const { container } = render(<CrudDetail>Content</CrudDetail>);
    const headerSlot = container.querySelector("[data-crud-slot='header']");
    expect(headerSlot).toBeNull();
  });
});

describe("CrudDetail.Section", () => {
  it("renders section with title", () => {
    render(
      <CrudDetail.Section title="Basic Info">
        <div>Field A</div>
      </CrudDetail.Section>,
    );
    expect(screen.getByText("Basic Info")).toBeTruthy();
    expect(screen.getByText("Field A")).toBeTruthy();
  });

  it("rules the gutter of a two-column section whose fields all share a row", () => {
    const { container } = render(
      <CrudDetail.Section title="Basic Info" layout="two-column">
        <div>Field A</div>
        <div>Field B</div>
      </CrudDetail.Section>,
    );
    expect(container.querySelectorAll(".grid-column-rule").length).toBe(1);
  });

  it("leaves a field that claims the whole row unruled", () => {
    // A rule beside a value that spans both columns would sit in the middle of it.
    const { container } = render(
      <CrudDetail.Section title="Basic Info" layout="two-column">
        <div>Field A</div>
        <div className="col-span-full">A fingerprint</div>
      </CrudDetail.Section>,
    );
    expect(container.querySelectorAll("[class*=border-l]").length).toBe(0);
  });

  // ── The label column belongs to the section, not to the field ──

  it("draws a single-column section as a label track and a value track", () => {
    const { container } = render(
      <CrudDetail.Section title="Basic Info">
        <div>Field A</div>
      </CrudDetail.Section>,
    );
    const body = container.querySelector("[class*='grid-cols-']");
    expect(body?.className).toContain("grid-cols-[auto_minmax(0,1fr)]");
  });

  it("doubles a two-column section's tracks, one pair per column", () => {
    const { container } = render(
      <CrudDetail.Section title="Basic Info" layout="two-column">
        <div>Field A</div>
        <div>Field B</div>
      </CrudDetail.Section>,
    );
    const body = container.querySelector("[class*='grid-cols-']");
    // The pair a field subgrids into is the section's, so a column's labels share one track. The
    // column count `Grid` would have drawn has to lose to the doubled list, or the tracks are two
    // where the fields expect four.
    expect(body?.className).toContain(
      "@sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
    );
    expect(body?.className).not.toContain("@sm:grid-cols-2");
  });

  it("hands the pair to the inline fields and the cell to everything else", () => {
    const { container } = render(
      <CrudDetail.Section title="Basic Info" layout="two-column">
        <div>Field A</div>
      </CrudDetail.Section>,
    );
    const body = container.querySelector("[class*='grid-cols-']");
    // Only a field whose label sits in the first track subgrids; a chart, a table or a block in
    // the same section takes the pair as one cell and lays out inside it as it always did.
    expect(body?.className).toContain(
      "[&>[data-field-layout=inline]]:grid-cols-subgrid",
    );
    expect(body?.className).toContain("[&>*:not(.col-span-full)]:col-span-2");
  });
});

describe("CrudDetail.Actions", () => {
  it("renders children", () => {
    render(
      <CrudDetail.Actions>
        <button>Action 1</button>
      </CrudDetail.Actions>,
    );
    expect(screen.getByText("Action 1")).toBeTruthy();
  });

  it("accepts className prop", () => {
    const { container } = render(
      <CrudDetail.Actions className="custom-class">
        <button>Action</button>
      </CrudDetail.Actions>,
    );
    const el = container.firstElementChild;
    expect(el?.className).toContain("custom-class");
  });
});

describe("CrudDetail.DefaultActions", () => {
  it("renders back button when onBack is provided", () => {
    const onBack = vi.fn();
    render(<CrudDetail.DefaultActions onBack={onBack} />);
    const backBtn = screen.getByText("common.back");
    expect(backBtn).toBeTruthy();
    fireEvent.click(backBtn.closest("button")!);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders close button when onClose is provided (not onBack)", () => {
    const onClose = vi.fn();
    render(<CrudDetail.DefaultActions onClose={onClose} />);
    const closeBtn = screen.getByText("common.close");
    expect(closeBtn).toBeTruthy();
    fireEvent.click(closeBtn.closest("button")!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders edit button when onEdit is provided", () => {
    const onEdit = vi.fn();
    render(<CrudDetail.DefaultActions onEdit={onEdit} />);
    const editBtn = screen.getByText("common.edit");
    expect(editBtn).toBeTruthy();
    fireEvent.click(editBtn.closest("button")!);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("renders delete button when onDelete is provided", () => {
    const onDelete = vi.fn();
    const { container } = render(<CrudDetail.DefaultActions onDelete={onDelete} />);
    const buttons = container.querySelectorAll("button");
    expect(buttons.length).toBe(1);
    fireEvent.click(buttons[0]);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("names the delete button", () => {
    const { container } = render(<CrudDetail.DefaultActions onDelete={vi.fn()} />);
    // An icon-only button reaches assistive technology unnamed — the reader
    // cannot tell what it removes.
    expect(container.textContent).toContain("common.delete");
  });

  it("accepts a custom delete label", () => {
    const { container } = render(
      <CrudDetail.DefaultActions onDelete={vi.fn()} deleteLabel="Remove order" />,
    );
    expect(container.textContent).toContain("Remove order");
  });

  it("disables edit and delete when isPending", () => {
    const { container } = render(
      <CrudDetail.DefaultActions
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        isPending={true}
      />,
    );
    const buttons = container.querySelectorAll("button");
    for (const btn of Array.from(buttons)) {
      expect(btn).toHaveProperty("disabled", true);
    }
  });

  it("renders nothing on left when no onBack or onClose", () => {
    const { container } = render(<CrudDetail.DefaultActions onEdit={vi.fn()} />);
    expect(container.textContent).not.toContain("common.back");
    expect(container.textContent).not.toContain("common.close");
  });

  it("accepts custom labels", () => {
    render(
      <CrudDetail.DefaultActions
        onBack={vi.fn()}
        onEdit={vi.fn()}
        backLabel="Go back"
        editLabel="Modify"
      />,
    );
    expect(screen.getByText("Go back")).toBeTruthy();
    expect(screen.getByText("Modify")).toBeTruthy();
  });
});
