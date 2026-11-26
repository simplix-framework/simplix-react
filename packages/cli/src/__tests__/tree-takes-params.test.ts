import { describe, expect, it } from "vitest";

import type { EndpointTarget } from "../meta/generation/endpoint-gen.js";
import { treeOrderParentParamOf, treeTakesParamsOf } from "../meta/scaffold-source.js";

const target = (role: string, paramsType?: string, queryParams: readonly string[] = []) =>
  ({ operation: { method: "GET", path: `/unit/${role}` }, name: `get${role}`, role, paramsType, queryParams: queryParams.map((name) => ({ name })) }) as unknown as EndpointTarget;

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

describe("treeOrderParentParamOf", () => {
  it("names the one query parameter of a tree's order operation, which is the parent", () => {
    expect(treeOrderParentParamOf([target("tree"), target("order", "OrderUnitParams", ["parentId"])])).toBe("parentId");
  });

  it("names none for an order that states no parameter or several", () => {
    expect(treeOrderParentParamOf([target("tree"), target("order")])).toBeUndefined();
    expect(treeOrderParentParamOf([target("tree"), target("order", "OrderUnitParams", ["parentId", "scope"])])).toBeUndefined();
  });

  it("names none for an entity that is no tree, whatever its order states", () => {
    expect(treeOrderParentParamOf([target("list"), target("order", "OrderUnitParams", ["groupId"])])).toBeUndefined();
  });
});
