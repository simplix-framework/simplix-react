// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dispositionFileName, namedBlobOf, savedFileName } from "../../fields/file-attachment/file-name";

describe("dispositionFileName", () => {
  it.each([
    ['inline; filename="photo.jpg"', "photo.jpg"],
    ["attachment; filename=photo.jpg", "photo.jpg"],
    ["inline; filename=\"=?UTF-8?Q?=EC=82=AC=EC=A7=84.jpg?=\"; filename*=UTF-8''%EC%82%AC%EC%A7%84.jpg", "사진.jpg"],
    ['inline; filename="a \\"b\\".pdf"', 'a "b".pdf'],
    ['inline; filename="C:\\\\files\\\\a.pdf"', "a.pdf"],
    // The bytes of 「사진.jpg」 in UTF-8, as a header is read: one character a byte.
    [`inline; filename="${String.fromCharCode(...new TextEncoder().encode("사진.jpg"))}"`, "사진.jpg"],
    ["inline; filename=\"b.pdf\"; filename*=UTF-8''%E0%A4%A", "b.pdf"],
  ])("%s", (header, name) => {
    expect(dispositionFileName(header)).toBe(name);
  });

  it.each([null, "", "inline", 'inline; filename=""', 'inline; filename="??.jpg"'])("reads no name from %s", (header) => {
    expect(dispositionFileName(header)).toBeUndefined();
  });
});

describe("the name a file is saved under", () => {
  // The answer's bytes are the page's own Blob: jsdom's File takes no Blob of Node's fetch.
  const answer = (type: string, disposition?: string) =>
    ({ headers: new Headers(disposition ? { "content-disposition": disposition } : {}), blob: () => Promise.resolve(new Blob(["x"], { type })) }) as unknown as Response;

  it("is the known name, then the one the bytes came with", async () => {
    const blob = await namedBlobOf(answer("image/jpeg", 'inline; filename="photo.jpg"'));
    expect([blob.type, blob.size]).toEqual(["image/jpeg", 1]);
    expect(savedFileName(blob)).toBe("photo.jpg");
    expect(savedFileName(blob, "site plan.jpg")).toBe("site plan.jpg");
    expect(savedFileName(blob, "")).toBe("photo.jpg");
  });

  it.each([
    ["image/jpeg", "image.jpg"],
    ["image/svg+xml", "image.svg"],
    ["image/vnd.microsoft.icon", "image.ico"],
    ["application/pdf", "file.pdf"],
    ["application/octet-stream", "file"],
  ])("is of its kind and type where neither is there: %s", async (type, name) => {
    expect(savedFileName(await namedBlobOf(answer(type)))).toBe(name);
  });
});
