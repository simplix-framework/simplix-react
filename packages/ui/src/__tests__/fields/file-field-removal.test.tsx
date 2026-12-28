// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi, FileFieldConfig } from "../../fields/file-attachment/types";

afterEach(cleanup);

const stored = (id: string) => ({ attachmentId: id, originalName: `${id}.pdf`, mimeType: "application/pdf" }) as AttachmentRecord;

/** What the client throws for a request the server answered with `status`. */
const answered = (status: number, message: string) => Object.assign(new Error(message), { status });

function setup(options: { upload?: FileFieldApi["upload"]; initial?: AttachmentRecord[]; config?: FileFieldConfig } = {}) {
  const onChange = vi.fn();
  const api = { upload: options.upload ?? vi.fn(), list: vi.fn(), delete: vi.fn().mockResolvedValue(undefined) } as FileFieldApi;
  const { container } = render(
    <FileField label="Attachment" value={[]} initialAttachments={options.initial ?? []} onChange={onChange} api={api} config={{ maxAttachments: 1, deleteOnSave: true, ...options.config }} />,
  );
  const choose = (selector: string, name: string) =>
    act(async () => {
      fireEvent.change(container.querySelector(selector) as HTMLInputElement, { target: { files: [new File(["x"], name, { type: "application/pdf" })] } });
    });
  return {
    api,
    container,
    held: () => onChange.mock.lastCall?.[0].map((one: AttachmentRecord) => one.attachmentId),
    pick: (name: string) => choose('input[type="file"]:not([data-replace-file])', name),
    pickInPlace: (name: string) => choose("input[data-replace-file]", name),
    press: (name: RegExp) => act(async () => { fireEvent.click(screen.getAllByRole("button", { name })[0]!); }),
  };
}

const said = () => [...document.querySelectorAll('[data-slot="held-removal"]')].map((one) => one.textContent).join(" ");
const question = () => screen.queryByRole("dialog") ?? screen.queryByRole("alertdialog");

describe("a stored file taken out of a field that deletes on save", () => {
  it("is said to go with the save, and comes back from the same line", async () => {
    const { api, held, press } = setup({ initial: [stored("a")] });
    expect(said()).toBe("");
    await press(/delete/i);
    expect(question()).toBeNull();
    expect(said()).toContain("file.held.message");
    expect(held()).toEqual([]);
    await press(/restore/i);
    expect(said()).toBe("");
    expect(held()).toEqual(["a"]);
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("is still said to go once another file took its place, and waits for that place to be put back", async () => {
    const { pick, press } = setup({ initial: [stored("a")], upload: async () => stored("b") });
    await press(/delete/i);
    await pick("b.pdf");
    expect(said()).toContain("file.held.message");
    expect(screen.queryByRole("button", { name: /restore/i })).toBeNull();
  });

  it("comes back to the place it stood in among several", async () => {
    const { held, press } = setup({ initial: [stored("a"), stored("b")], config: { maxAttachments: 5 } });
    await press(/action\.delete/);
    expect(held()).toEqual(["b"]);
    await press(/restore/i);
    expect(held()).toEqual(["a", "b"]);
  });

  it("is asked about, and never held, where the field deletes at once", async () => {
    const { press } = setup({ initial: [stored("a")], config: { deleteOnSave: false } });
    await press(/delete/i);
    expect(question()).not.toBeNull();
    expect(said()).toBe("");
  });
});

describe("a file that could not be uploaded", () => {
  it("is taken out without a question, since it is nowhere but in the row", async () => {
    const { container, pick, press } = setup({ upload: async () => { throw answered(400, "not a video"); } });
    await pick("a.pdf");
    await press(/action\.delete/);
    expect(question()).toBeNull();
    expect(container.querySelector('[data-status="error"]')).toBeNull();
    expect(said()).toBe("");
  });

  it.each([400, 413, 415, 422])("offers another file where the server refused this one (%i)", async (status) => {
    const { container, pick } = setup({ upload: async () => { throw answered(status, "not a video"); } });
    await pick("a.pdf");
    const names = [...container.querySelectorAll('[data-status="error"] button')].map((one) => one.getAttribute("aria-label"));
    expect(names).toEqual(["file.action.replace", "file.action.preview", "file.action.delete"]);
  });

  it.each([
    ["the server was not reached", () => new Error("Failed to fetch")],
    ["the server broke", () => answered(500, "HTTP 500")],
    ["the sign-in had ended", () => answered(401, "expired")],
    ["the server asks for another try", () => answered(429, "busy")],
  ])("is offered again where %s", async (_when, reason) => {
    const { container, pick } = setup({ upload: async () => { throw reason(); } });
    await pick("a.pdf");
    const names = [...container.querySelectorAll('[data-status="error"] button')].map((one) => one.getAttribute("aria-label"));
    expect(names).toEqual(["file.action.retry", "file.action.preview", "file.action.delete"]);
  });

  it("gives its place to the file chosen in its stead, in a field that is full with it", async () => {
    const upload = vi.fn<FileFieldApi["upload"]>().mockRejectedValueOnce(answered(400, "not a video")).mockResolvedValueOnce(stored("b"));
    const { container, held, pick, pickInPlace, press } = setup({ upload });
    await pick("a.pdf");
    await press(/action\.replace/);
    await pickInPlace("b.pdf");
    expect(upload.mock.calls.map(([file]) => file.name)).toEqual(["a.pdf", "b.pdf"]);
    expect(container.querySelector('[data-status="error"]')).toBeNull();
    expect(held()).toEqual(["b"]);
  });

  it("stays where the file chosen in its stead is one the field does not take", async () => {
    const upload = vi.fn<FileFieldApi["upload"]>().mockRejectedValue(answered(400, "not a video"));
    const { container, pick, pickInPlace, press } = setup({ upload, config: { allowedExtensions: ["pdf"] } });
    await pick("a.pdf");
    await press(/action\.replace/);
    await pickInPlace("b.exe");
    expect(upload).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-status="error"]')?.textContent).toContain("a.pdf");
    expect(question()).not.toBeNull();
  });
});
