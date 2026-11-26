import { describe, expect, it } from "vitest";

import type { EndpointTarget } from "../meta/generation/endpoint-gen.js";
import { treeTakesParamsOf } from "../meta/scaffold-source.js";

const target = (role: string, paramsType?: string) => ({ operation: { method: "GET", path: `/unit/${role}` }, name: `get${role}`, role, paramsType }) as unknown as EndpointTarget;

describe("treeTakesParamsOf", () => {
  it("is true where the tree read states query parameters of its own", () => {
    expect(treeTakesParamsOf([target("list", "ListUnitsParams"), target("tree", "GetUnitTreeParams")])).toBe(true);
  });

  it("is false where the tree read takes none, whatever the other reads take", () => {
    expect(treeTakesParamsOf([target("list", "ListUnitsParams"), target("tree")])).toBe(false);
    expect(treeTakesParamsOf([target("list", "ListUnitsParams"), target("subtree", "GetUnitSubtreeParams")])).toBe(false);
  });

  it("is false for an entity with no tree read", () => {
    expect(treeTakesParamsOf([target("list", "ListUnitsParams")])).toBe(false);
  });
});
