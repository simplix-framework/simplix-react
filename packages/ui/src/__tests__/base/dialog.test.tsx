// @vitest-environment jsdom
import { createRef, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The close and maximize labels resolve through the ui catalogue; with the hook mocked to echo
// its key, an assertion on "common.close" proves the label came from the catalogue and is not a
// hardcoded English string.
vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
}));

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "../../base/overlay/dialog";
import { drawnClasses } from "../helpers/drawn-classes";

afterEach(cleanup);

function OpenedFromState() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Read
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <p>Text</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

describe("Dialog", () => {
  it("hands the focus back to the element that opened it when it has no trigger", async () => {
    render(<OpenedFromState />);
    const opener = screen.getByText("Read");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByText("Text")).toBeDefined();
    expect(document.activeElement).not.toBe(opener);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByText("Text")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("opens on trigger click", () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <p>Body</p>
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getByText("Body")).toBeDefined();
  });

  it("renders with defaultOpen", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <p>Visible</p>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("Visible")).toBeDefined();
  });

  it("shows close button by default, named from the catalogue", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <p>Content</p>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole("button", { name: "common.close" })).toBeDefined();
  });

  it("hides close button when showCloseButton=false", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent showCloseButton={false}>
          <DialogTitle>T</DialogTitle>
          <p>Content</p>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.queryByRole("button", { name: "common.close" })).toBeNull();
  });
});

describe("DialogContent maximize toggle", () => {
  it("names the toggle from the catalogue and swaps the name once maximized", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent maximizable>
          <DialogTitle>T</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "common.maximize" }));
    expect(screen.getByRole("button", { name: "common.restore" })).toBeDefined();
  });
});

describe("DialogContent", () => {
  it("forwards ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Dialog defaultOpen>
        <DialogContent ref={ref}>
          <DialogTitle>T</DialogTitle>
          <p>Content</p>
        </DialogContent>
      </Dialog>,
    );
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it("merges custom className", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent className="my-dialog">
          <DialogTitle>T</DialogTitle>
          <p>Content</p>
        </DialogContent>
      </Dialog>,
    );
    const content = screen.getByRole("dialog");
    expect(drawnClasses(content)).toContain("my-dialog");
  });
});

describe("DialogOverlay", () => {
  it("is rendered when dialog is open", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    // Overlay is rendered via Portal by DialogContent
    const overlay = document.querySelector("[data-state='open']");
    expect(overlay).not.toBeNull();
  });
});

describe("DialogHeader", () => {
  it("renders header container", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>My Title</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("My Title")).toBeDefined();
  });

  it("merges custom className", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogHeader className="my-header">
            <DialogTitle>T</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    // Content is rendered in a portal, search document.body
    const header = document.body.querySelector(".my-header");
    expect(header).not.toBeNull();
    expect(drawnClasses(header)).toContain("flex");
  });
});

describe("DialogFooter", () => {
  it("renders footer container", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogFooter>
            <button>OK</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("OK")).toBeDefined();
  });

  it("merges custom className", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogFooter className="my-footer">
            <button>OK</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );
    const footer = document.body.querySelector(".my-footer");
    expect(footer).not.toBeNull();
    expect(drawnClasses(footer)).toContain("flex");
  });
});

describe("DialogTitle", () => {
  it("renders title text", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Hello Dialog</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("Hello Dialog")).toBeDefined();
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLHeadingElement>();
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle ref={ref}>T</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(ref.current).toBeInstanceOf(HTMLHeadingElement);
  });

  it("merges custom className", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle className="my-title">T</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const title = screen.getByText("T");
    expect(drawnClasses(title)).toContain("my-title");
    expect(drawnClasses(title)).toContain("text-lg");
  });
});

describe("DialogDescription", () => {
  it("renders description text", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogDescription>Description text</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("Description text")).toBeDefined();
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLParagraphElement>();
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogDescription ref={ref}>D</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    expect(ref.current).toBeInstanceOf(HTMLParagraphElement);
  });

  it("merges custom className", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogDescription className="my-desc">D</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    const desc = screen.getByText("D");
    expect(drawnClasses(desc)).toContain("my-desc");
    expect(drawnClasses(desc)).toContain("text-muted-foreground");
  });
});

describe("DialogClose", () => {
  it("renders close button", () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogClose>Close Me</DialogClose>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByText("Close Me")).toBeDefined();
  });
});
