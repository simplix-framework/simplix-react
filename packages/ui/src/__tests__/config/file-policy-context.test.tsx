// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { FilePolicyContext, useResolvedFileFieldConfig } from "../../config/file-policy-context";
import type { FileFieldConfig } from "../../fields/file-attachment/types";

function resolve(policy: FileFieldConfig | undefined, config: FileFieldConfig | undefined) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FilePolicyContext.Provider value={policy}>{children}</FilePolicyContext.Provider>
  );
  return renderHook(() => useResolvedFileFieldConfig(config), { wrapper }).result.current;
}

describe("useResolvedFileFieldConfig", () => {
  it("returns the field's config unchanged when no policy is injected", () => {
    const config = { deleteOnSave: true };

    expect(resolve(undefined, config)).toBe(config);
  });

  it("lets the policy win per limit and the field's config fill the gaps", () => {
    const resolved = resolve({ maxAttachments: 3 }, { maxAttachments: 9, maxFileSize: 2048 });

    expect(resolved).toMatchObject({ maxAttachments: 3, maxFileSize: 2048 });
  });

  it("keeps the field's deleteOnSave when a policy that does not name it is injected", () => {
    const resolved = resolve({ maxAttachments: 3 }, { deleteOnSave: true });

    expect(resolved?.deleteOnSave).toBe(true);
  });

  it("takes deleteOnSave from the policy when it names it, as it does every other key", () => {
    expect(resolve({ deleteOnSave: true }, { deleteOnSave: false })?.deleteOnSave).toBe(true);
  });
});
