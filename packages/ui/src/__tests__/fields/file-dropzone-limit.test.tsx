// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { FileDropzone } from "../../fields/file-attachment/atoms/file-dropzone";
import en from "../../locales/en.json";
import ko from "../../locales/ko.json";
import { UIProvider } from "../../provider/ui-provider";

afterEach(cleanup);

/** What the zone of a field says of its limits, one text a limit, in one language. */
async function limitsOf(locale: "en" | "ko", props: Omit<ComponentProps<typeof FileDropzone>, "currentCount" | "onDrop">): Promise<string[]> {
  const adapter = new I18nextAdapter({
    defaultLocale: locale,
    fallbackLocale: locale,
    locales: [{ code: locale, name: locale, englishName: locale }],
    resources: { [locale]: { "simplix/ui": (locale === "en" ? en : ko) as Record<string, unknown> } },
  });
  await adapter.initialize();
  const { container } = render(
    <I18nProvider adapter={adapter}>
      <UIProvider>
        <FileDropzone {...props} currentCount={0} onDrop={() => undefined} />
      </UIProvider>
    </I18nProvider>,
  );
  const said = [...container.querySelectorAll('[data-slot="file-dropzone-pill"]')].map((one) => one.textContent ?? "");
  cleanup();
  return said;
}

/** What the zone of a field that takes `maxFiles` files says of their number. */
const limitOf = async (locale: "en" | "ko", maxFiles: number) => (await limitsOf(locale, { multiple: maxFiles > 1, maxFiles }))[0] ?? "";

describe("the limit of files a zone states", () => {
  it("is one file, or up to several", async () => {
    expect(await limitOf("en", 1)).toContain("One file");
    expect(await limitOf("en", 3)).toContain("Up to 3 files");
  });

  it("is one sentence for every number in a language without a plural", async () => {
    expect(await limitOf("ko", 1)).toContain("최대 1개");
    expect(await limitOf("ko", 3)).toContain("최대 3개");
  });
});

describe("the types a zone states", () => {
  it("are written in the zone, by the endings a reader knows", async () => {
    expect(await limitsOf("ko", { maxSizeLabel: "개당 5 GB", allowedExtensions: ["mp4", "webm", "mov"] })).toEqual(["개당 5 GB", "MP4 · WEBM · MOV"]);
    expect(await limitsOf("ko", { allowedExtensions: ["jpg", "jpeg", "png"] })).toEqual(["JPG · PNG"]);
  });

  it("are the field's own words where it is limited by media types, and none where it cannot name them", async () => {
    expect(await limitsOf("ko", { types: "PDF" })).toEqual(["PDF"]);
    expect(await limitsOf("ko", { types: "" })).toEqual([]);
  });

  it("are all, said as such, where the field has no limit", async () => {
    expect(await limitsOf("ko", {})).toEqual(["모든 확장자 허용"]);
  });
});
