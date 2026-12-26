// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CropModal, type CropModalProps } from "../../fields/image-attachment/components/crop-modal";

beforeEach(() => {
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:picked", revokeObjectURL: () => undefined }));
});

afterEach(cleanup);

const picked = new File(["not a picture"], "photo.jpg", { type: "image/jpeg" });

function setup(more: Partial<CropModalProps> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(<CropModal open file={picked} onClose={onClose} onSave={onSave} {...more} />);
  const image = () => document.querySelector("img");
  const save = () => screen.getByRole("button", { name: /save/i }) as HTMLButtonElement;
  return { onSave, onClose, image, save };
}

describe("CropModal", () => {
  it("says that a file which is no picture cannot be opened, and saves nothing of it", () => {
    const { onSave, image, save } = setup();
    fireEvent.error(image()!);

    expect(screen.getByRole("alert").textContent).toBe("file.crop.unreadable");
    expect(image()).toBeNull();
    expect(save().disabled).toBe(true);
    fireEvent.click(save());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("draws the frame of the picture before over no other file", () => {
    const sized = (value: number) => ({ configurable: true, get: () => value });
    Object.defineProperties(HTMLElement.prototype, { clientWidth: sized(400), clientHeight: sized(300), offsetWidth: sized(400), offsetHeight: sized(300) });
    try {
      const props = { open: true, onClose: vi.fn(), onSave: vi.fn(), ratios: [1], initialRatio: 1 } satisfies Partial<CropModalProps>;
      const { rerender } = render(<CropModal {...props} file={picked} />);
      const frame = () => document.querySelector(".cursor-move");
      fireEvent.load(document.querySelector("img")!);
      expect(frame()).not.toBeNull();
      rerender(<CropModal {...props} file={new File(["no picture"], "next.jpg", { type: "image/jpeg" })} />);
      expect(frame()).toBeNull();
      fireEvent.error(document.querySelector("img")!);
      expect(screen.getByRole("alert").textContent).toBe("file.crop.unreadable");
      expect(frame()).toBeNull();
    } finally {
      for (const key of ["clientWidth", "clientHeight", "offsetWidth", "offsetHeight"]) Reflect.deleteProperty(HTMLElement.prototype, key);
    }
  });

  it("saves only once the picture was read", () => {
    const { onSave, onClose, image, save } = setup();
    expect(save().disabled).toBe(true);
    fireEvent.load(image()!);
    expect(save().disabled).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(save());
    expect(onSave).toHaveBeenCalledWith(null);
    expect(onClose).toHaveBeenCalled();
  });

  it("offers every ratio, and no choice where the picture's place has one shape", () => {
    setup();
    expect(screen.getByRole("group", { name: "file.crop.aspectLabel" }).querySelectorAll("button")).toHaveLength(4);
    cleanup();
    setup({ ratios: [1], initialRatio: 1 });
    expect(screen.queryByRole("group", { name: "file.crop.aspectLabel" })).toBeNull();
  });

  it("tells the size the crop is saved at, not the one it is drawn at", () => {
    const sized = (name: string, value: number) => vi.spyOn(HTMLElement.prototype, name as "clientWidth", "get").mockReturnValue(value);
    sized("clientWidth", 300);
    sized("clientHeight", 200);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(1200);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(800);
    const { onSave, image, save } = setup({ ratios: [1], initialRatio: 1 });
    fireEvent.load(image()!);

    // Seven tenths of the shorter side as it is drawn (140 of 200), four times as many pixels of the photo.
    expect(screen.getByTitle("file.crop.areaLabel").textContent).toBe("560 × 560 px");
    fireEvent.click(save());
    expect(onSave).toHaveBeenCalledWith({ x: 320, y: 120, width: 560, height: 560 });
    vi.restoreAllMocks();
  });
});
