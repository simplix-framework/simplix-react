import { afterEach, describe, expect, it, vi } from "vitest";
import { getSpecProfile } from "@simplix-react/cli";

import "../index.js";

const EMPTY = { entities: {} };

function stubFetch() {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(EMPTY) });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("the i18n endpoint of the simplix-boot profile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("downloads from the endpoint the CLI hands it", async () => {
    const fetchMock = stubFetch();
    const downloader = getSpecProfile("simplix-boot")?.i18nDownloader;

    await downloader?.("http://localhost:8080", [], ["en"], "/api/v1/console/dev/i18n/messages");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/console/dev/i18n/messages",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("downloads from the profile's endpoint when it is handed none", async () => {
    const fetchMock = stubFetch();
    const profile = getSpecProfile("simplix-boot");

    await profile?.i18nDownloader?.("http://localhost:8080", [], ["en"]);

    expect(profile?.i18nEndpoint).toBe("/api/v1/dev/i18n/messages");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/dev/i18n/messages",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
