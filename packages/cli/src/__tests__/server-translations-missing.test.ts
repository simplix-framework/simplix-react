import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  log: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), success: vi.fn(), step: vi.fn() },
}));

import { overlayServerTranslations } from "../commands/openapi.js";
import { log } from "../utils/logger.js";

describe("server translations that do not arrive", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "simplix-i18n-"));
    vi.mocked(log.warn).mockClear();
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("says the locale files hold the base locale's words, rather than returning in silence", async () => {
    await overlayServerTranslations(dir, [], ["en", "ko"], "http://localhost:8080", async () => undefined);
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining("No server translations from http://localhost:8080"));
    expect(log.info).not.toHaveBeenCalledWith("Applied server i18n translations.");
  });

  it("hands the downloader the endpoint the spec resolved", async () => {
    const downloader = vi.fn(async () => undefined);
    await overlayServerTranslations(
      dir, [], ["en"], "http://localhost:8080", downloader, "/api/v1/console/dev/i18n/messages",
    );
    expect(downloader).toHaveBeenCalledWith(
      "http://localhost:8080", [], ["en"], "/api/v1/console/dev/i18n/messages",
    );
  });
});

describe("server translations of an entity that holds a reference", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "simplix-i18n-"));
    await mkdir(join(dir, "src/locales"), { recursive: true });
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("keep only the labels of the fields the entity's own DTOs carry", async () => {
    const entity = { name: "grant", pascalName: "Grant", fields: [{ name: "roleId" }] } as never;
    const answer = new Map([["ko", { grant: { fields: { roleId: "역할", roleName: "역할 이름", permissionCode: "Permission Code" } } }]]);
    await overlayServerTranslations(dir, [entity], ["ko"], "http://localhost:8080", async () => answer);
    const ko = JSON.parse(await readFile(join(dir, "src/locales/ko.json"), "utf-8"));
    expect(ko.grant.fields).toEqual({ roleId: "역할" });
  });

  it("label a field the locale file already holds for the entity, though its field list leaves it out", async () => {
    // The contract's words: a field of a nested response the entity's own field list does not name.
    await mkdir(join(dir, "src/locales"), { recursive: true });
    await writeFile(join(dir, "src/locales/ko.json"), JSON.stringify({ grant: { fields: { roleId: "Role Id", errorCode: "Error Code" } } }));
    const entity = { name: "grant", pascalName: "Grant", fields: [{ name: "roleId" }] } as never;
    const answer = new Map([["ko", { grant: { fields: { roleId: "역할", errorCode: "오류 코드", roleName: "역할 이름" } } }]]);
    await overlayServerTranslations(dir, [entity], ["ko"], "http://localhost:8080", async () => answer);
    const ko = JSON.parse(await readFile(join(dir, "src/locales/ko.json"), "utf-8"));
    expect(ko.grant.fields).toEqual({ roleId: "역할", errorCode: "오류 코드" });
  });
});
