import { describe, expect, it } from "vitest";

import { pluralize, simplixBootNaming } from "../naming.js";

/** Resolves an operation the way the generator does: the entity from the tag, the parameters from the path. */
function resolve(context: {
  method: string;
  path: string;
  tag: string;
  responseShape?: "single" | "collection";
}) {
  return simplixBootNaming.resolveOperation({
    operationId: "operation",
    method: context.method,
    path: context.path,
    tag: context.tag,
    entityName: simplixBootNaming.resolveEntityName({
      tag: context.tag,
      paths: [],
      operations: [],
      schemaNames: [],
      extensions: {},
    }),
    pathParams: [...context.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]),
    queryParams: [],
    extensions: {},
    responseShape: context.responseShape,
  });
}

describe("pluralize", () => {
  // `Analysis` pins that the rule reads the ending only (`is` takes `es`): no irregular table is kept.
  it.each([
    ["Visit", "Visits"], ["VisitorCompany", "VisitorCompanies"], ["Day", "Days"],
    ["Inbox", "Inboxes"], ["Batch", "Batches"], ["Dish", "Dishes"],
    ["Status", "Statuses"], ["Class", "Classes"], ["Analysis", "Analysises"],
    ["SiteSettings", "SiteSettings"], ["AgreementTerms", "AgreementTerms"],
  ])("%s -> %s", (one, many) => expect(pluralize(one)).toBe(many));

  it("names the collection hooks with the plural", () => {
    expect(resolve({ method: "GET", path: "/api/v1/visitor/company/search", tag: "visitor.VisitorCompany" }).hookName).toBe(
      "listVisitorCompanies",
    );
    expect(resolve({ method: "POST", path: "/api/v1/visitor/company/search", tag: "visitor.VisitorCompany" }).hookName).toBe(
      "searchVisitorCompanies",
    );
  });
});

describe("a parameterless read", () => {
  it("names a parameterless single-record read get<E>", () => {
    // The role stays `getAll`: the role `get` means one record by its path id to the mock
    // generator and the screen scaffold, and this read has no id.
    const r = resolve({ method: "GET", path: "/api/v1/backoffice/system/site-settings", tag: "system.SiteSettings", responseShape: "single" });
    expect(r).toEqual({ role: "getAll", hookName: "getSiteSettings" });
  });

  it("keeps getAll<Es> for a collection and when the shape is not given", () => {
    expect(resolve({ method: "GET", path: "/api/v1/backoffice/visit/type", tag: "visit.VisitType", responseShape: "collection" }).hookName).toBe("getAllVisitTypes");
    expect(resolve({ method: "GET", path: "/api/v1/backoffice/visit/type", tag: "visit.VisitType" }).hookName).toBe("getAllVisitTypes");
  });
});

describe("the entity in an address", () => {
  const att = "common.agreement.AgreementDocumentAttachment";
  it.each([
    ["GET",    "/api/v1/backoffice/agreement/document/{id}/attachment/{group}/list",     "getAgreementDocumentAttachmentList"],
    ["POST",   "/api/v1/backoffice/agreement/document/{id}/attachment/{group}/upload",   "uploadAgreementDocumentAttachment"],
    ["DELETE", "/api/v1/backoffice/agreement/document/{id}/attachment/{group}/{fileId}", "deleteAgreementDocumentAttachment"],
  ])("%s %s -> %s", (method, path, name) => expect(resolve({ method, path, tag: att }).hookName).toBe(name));

  it("reads a plural last word", () =>
    expect(resolve({ method: "GET", path: "/api/v1/backoffice/host/delegating-hosts", tag: "visitor.self.DelegatingHost", responseShape: "collection" }).hookName).toBe("getAllDelegatingHosts"));

  it("reads a plural last word that closes the address, for every method", () => {
    const path = "/api/v1/backoffice/visitor/kiosk/staff-call/recipients";
    const tag = "visitor.kiosk.StaffCallRecipient";
    expect(resolve({ method: "GET", path, tag, responseShape: "collection" }).hookName).toBe("getAllStaffCallRecipients");
    expect(resolve({ method: "PUT", path, tag }).hookName).toBe("updateStaffCallRecipient");
  });

  it("counts every parameter of a segment after the entity, as an address it does not spell is counted", () => {
    // `{userId}-{size}` holds two parameters. Counted as one segment, the DELETE read as the
    // entity's own delete; the same address without the entity reads as a sub-resource.
    expect(resolve({ method: "DELETE", path: "/api/v1/user/avatar/size/{userId}-{size}", tag: "user.Avatar" }).hookName).toBe("deleteSizeAvatar");
    expect(resolve({ method: "DELETE", path: "/api/v1/user/picture/size/{userId}-{size}", tag: "user.Avatar" }).hookName).toBe("deleteSizeAvatar");
  });

  it("reads a parent's id before the entity as identifying one record", () => {
    // A PATCH under a parent id updates one record, and a tree under one is that parent's subtree:
    // both read every parameter of the address, not only those after the entity.
    expect(resolve({ method: "PATCH", path: "/api/v1/user/{id}/profile", tag: "user.UserProfile" })).toEqual({
      role: "update",
      hookName: "updateUserProfile",
    });
    expect(resolve({ method: "PATCH", path: "/api/v1/admin/policy/{policyId}/version", tag: "policy.PolicyVersion" })).toEqual({
      role: "update",
      hookName: "updatePolicyVersion",
    });
    expect(resolve({ method: "GET", path: "/api/v1/site/{siteId}/zone/tree", tag: "site.Zone" })).toEqual({
      role: "subtree",
      hookName: "getZoneSubtree",
    });
  });

  describe("an entity with a digit or an acronym", () => {
    const located = (path: string, tag: string) =>
      simplixBootNaming.locatesEntity!({
        operationId: "operation",
        method: "GET",
        path,
        tag,
        entityName: simplixBootNaming.resolveEntityName({ tag, paths: [], operations: [], schemaNames: [], extensions: {} }),
        pathParams: [],
        queryParams: [],
        extensions: {},
      });

    // The generator writes such an address with lodash's kebab case, a person often joins a digit
    // or an acronym to its word: both are the entity, over one segment or several.
    it.each([
      ["auth.OAuth2Client", "/api/v1/admin/oauth-2-client/statistics", "getOAuth2ClientStatistics"],
      ["auth.OAuth2Client", "/api/v1/admin/oauth2-client/statistics", "getOAuth2ClientStatistics"],
      ["auth.OAuth2Client", "/api/v1/admin/oauth/2/client/statistics", "getOAuth2ClientStatistics"],
      ["auth.OAuth2Client", "/api/v1/admin/oauth2/client/statistics", "getOAuth2ClientStatistics"],
      ["auth.SSOProvider", "/api/v1/admin/ssoprovider/statistics", "getSSOProviderStatistics"],
      ["auth.SSOProvider", "/api/v1/admin/sso-provider/statistics", "getSSOProviderStatistics"],
      ["cache.Level2Cache", "/api/v1/admin/level-2-cache/statistics", "getLevel2CacheStatistics"],
      ["cache.Level2Cache", "/api/v1/admin/level2-cache/statistics", "getLevel2CacheStatistics"],
    ])("%s at %s -> %s", (tag, path, name) => {
      expect(located(path, tag)).toBe(true);
      expect(resolve({ method: "GET", path, tag }).hookName).toBe(name);
    });

    it("names a read by id and a collection read the same way at either spelling", () => {
      for (const path of ["/api/v1/admin/oauth-2-client", "/api/v1/admin/oauth2-client"]) {
        expect(resolve({ method: "GET", path: `${path}/{id}`, tag: "auth.OAuth2Client" })).toEqual({ role: "get", hookName: "getOAuth2Client" });
        expect(resolve({ method: "GET", path: `${path}/search`, tag: "auth.OAuth2Client" })).toEqual({ role: "list", hookName: "listOAuth2Clients" });
      }
    });

    it("locates an entity whose name holds another character as its kebab case, as before", () => {
      expect(located("/api/v1/admin/visit_type/statistics", "visit.Visit_Type")).toBe(true);
      expect(resolve({ method: "GET", path: "/api/v1/admin/visit_type/statistics", tag: "visit.Visit_Type" })).toEqual({
        role: "statistics",
        hookName: "getVisit_TypeStatistics",
      });
    });

    it("still requires a hyphen or a segment between two ordinary words", () => {
      expect(located("/api/v1/visitor/visitorcompany/statistics", "visitor.VisitorCompany")).toBe(false);
      expect(located("/api/v1/visitor/visitor-company/statistics", "visitor.VisitorCompany")).toBe(true);
      expect(located("/api/v1/visitor/company/statistics", "visitor.VisitorCompany")).toBe(true);
    });
  });

  it("allows scope segments before the entity", () =>
    expect(resolve({ method: "GET", path: "/api/v1/backoffice/admin/audit/event/{id}", tag: "common.audit.Event" }).hookName).toBe("getEvent"));

  it("reads the entity where a parameter follows it, so its name or plural in the sub-path is the sub-path", () => {
    // Read from the later `events`, the sub-path would vanish and the read would name the collection.
    expect(resolve({ method: "GET", path: "/api/v1/backoffice/admin/audit/event/{id}/events", tag: "common.audit.Event" })).toEqual({
      role: "events",
      hookName: "getEventEvents",
    });
  });

  it("passes over a scope segment that spells the entity when no parameter follows it", () => {
    // The first `user` is a scope: `admin/user` read as a sub-path named `getUserAdminUserById`.
    expect(resolve({ method: "GET", path: "/api/v1/user/admin/user/{id}", tag: "x.User" })).toEqual({ role: "get", hookName: "getUser" });
  });

  it("takes the last occurrence where none is followed by a parameter or the address end", () =>
    expect(resolve({ method: "GET", path: "/api/v1/user/admin/user/search", tag: "x.User" })).toEqual({ role: "list", hookName: "listUsers" }));
});

describe("locatesEntity", () => {
  const locates = (path: string, entityName: string) =>
    simplixBootNaming.locatesEntity!({ operationId: "operation", method: "GET", path, entityName, pathParams: [], queryParams: [], extensions: {} });

  it("answers whether the address spells the entity, as the hook name is read", () => {
    expect(locates("/api/v1/backoffice/agreement/document/{id}/attachment/{group}/list", "agreementDocumentAttachment")).toBe(true);
    expect(locates("/api/v1/backoffice/host/delegating-hosts", "delegatingHost")).toBe(true);
    expect(locates("/visitor-host/x", "hostSelf")).toBe(false);
    // `api` is the API root, not the first word of `apiClient`.
    expect(locates("/api/v1/client/keys", "apiClient")).toBe(false);
  });
});

describe("simplixBootNaming", () => {
  const baseEntityCtx = {
    paths: [] as string[],
    operations: [] as Array<{ operationId: string; method: string; path: string }>,
    schemaNames: [] as string[],
    extensions: {} as Record<string, unknown>,
  };

  describe("resolveEntityName", () => {
    it("extracts entity name from Boot tag convention (scope.crud.Entity)", () => {
      const result = simplixBootNaming.resolveEntityName({
        ...baseEntityCtx,
        tag: "admin.crud.AccessPoint",
      });
      expect(result).toBe("accessPoint");
    });

    it("extracts entity name from two-segment tag (scope.Entity)", () => {
      const result = simplixBootNaming.resolveEntityName({
        ...baseEntityCtx,
        tag: "admin.Pet",
      });
      expect(result).toBe("pet");
    });

    it("handles single-segment tag", () => {
      const result = simplixBootNaming.resolveEntityName({
        ...baseEntityCtx,
        tag: "Order",
      });
      expect(result).toBe("order");
    });

    it("returns empty string when tag is undefined", () => {
      const result = simplixBootNaming.resolveEntityName({ ...baseEntityCtx });
      expect(result).toBe("");
    });
  it("drops a controller suffix, which a class-name tag carries into every hook", () => {
    // A controller that declares no @Tag is tagged with its class name. Left in place the suffix
    // reaches the entity and each of its hooks — `useUpdateLocaleCurrentUserRestController`.
    expect(simplixBootNaming.resolveEntityName({ ...baseEntityCtx, tag: "CurrentUserRestController" })).toBe(
      "currentUser",
    );
    expect(simplixBootNaming.resolveEntityName({ ...baseEntityCtx, tag: "SiteController" })).toBe("site");
    // `RestController` is taken first: stripping `Controller` alone would leave `CurrentUserRest`.
    expect(simplixBootNaming.resolveEntityName({ ...baseEntityCtx, tag: "StreamAdminController" })).toBe(
      "streamAdmin",
    );
    // A dotted tag is untouched.
    expect(simplixBootNaming.resolveEntityName({ ...baseEntityCtx, tag: "org.Organization" })).toBe("organization");
  });

  });

  describe("resolveOperation", () => {
    const baseContext = {
      operationId: "search_1",
      entityName: "pet",
      pathParams: [] as string[],
      queryParams: [] as string[],
      extensions: {} as Record<string, unknown>,
    };

    // --- Entity names that span several path segments ---

    it("does not read the entity's own tail as an action", () => {
      // `userSecurityProfile` is served at `/user/security-profile`. Reading the trailing
      // segment as an action gave every operation on the resource the same derived name, and
      // two of them then declared the same response type — a file that will not compile.
      const spanning = { ...baseContext, entityName: "userSecurityProfile" };

      const created = simplixBootNaming.resolveOperation({
        ...spanning,
        method: "post",
        path: "/api/v1/admin/user/security-profile/{userId}",
        pathParams: ["userId"],
      });
      const multiUpdated = simplixBootNaming.resolveOperation({
        ...spanning,
        method: "patch",
        path: "/api/v1/admin/user/security-profile",
        pathParams: [],
      });
      const updated = simplixBootNaming.resolveOperation({
        ...spanning,
        method: "put",
        path: "/api/v1/admin/user/security-profile/{userId}",
        pathParams: ["userId"],
      });

      expect(created).toEqual({ role: "create", hookName: "createUserSecurityProfile" });
      expect(multiUpdated).toEqual({ role: "multiUpdate", hookName: "multiUpdateUserSecurityProfiles" });
      expect(updated).toEqual({ role: "update", hookName: "updateUserSecurityProfile" });
      expect(new Set([created.hookName, multiUpdated.hookName, updated.hookName]).size).toBe(3);
    });

    it("still reads a real action on a segment-spanning entity", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "userSecurityProfile",
        method: "patch",
        path: "/api/v1/admin/user/security-profile/{userId}/unlock",
        pathParams: ["userId"],
      });
      expect(result).toEqual({ role: "unlock", hookName: "unlockUserSecurityProfile" });
    });

    it("reads a sub-path under a collection served in the plural as its own read", () => {
      const counts = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "accountEvent",
        method: "get",
        path: "/api/v1/visitor-report/account-events/counts",
        pathParams: [],
      });
      expect(counts).toEqual({ role: "counts", hookName: "getAccountEventCounts" });
      const byCategory = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "category",
        method: "get",
        path: "/api/v1/categories/summary",
        pathParams: [],
      });
      expect(byCategory).toEqual({ role: "summary", hookName: "getCategorySummary" });
    });

    it("reads a path that closes on the plural as the collection itself", () => {
      // The plural closing the path is the entity, not an action on it: read as an action it
      // repeated the entity's words, `getVisitorSpiOptionSpiOptions`.
      const options = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "visitorSpiOption",
        method: "get",
        path: "/api/v1/visitor/spi/options",
        pathParams: [],
      });
      expect(options).toEqual({ role: "getAll", hookName: "getAllVisitorSpiOptions" });
    });

    it("keeps the unpaged read of a collection served in the plural", () => {
      const all = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "accountEvent",
        method: "get",
        path: "/api/v1/visitor-report/account-events",
        pathParams: [],
      });
      expect(all).toEqual({ role: "getAll", hookName: "getAllAccountEvents" });
    });

    // --- GET patterns ---

    it("resolves GET /search as list", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet/search",
        pathParams: [],
      });
      expect(result).toEqual({ role: "list", hookName: "listPets" });
    });

    it("resolves GET /{id} as get", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet/{id}",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "get", hookName: "getPet" });
    });

    it("resolves GET /{id}/edit as getForEdit", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet/{id}/edit",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "getForEdit", hookName: "getPetForEdit" });
    });

    it("resolves GET /tree as tree", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet/tree",
        pathParams: [],
      });
      expect(result).toEqual({ role: "tree", hookName: "getPetTree" });
    });

    it("resolves GET /tree/{id} as subtree", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet/tree/{id}",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "subtree", hookName: "getPetSubtree" });
    });

    it("resolves GET with no path param as getAll", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "get",
        path: "/api/v1/pet",
        pathParams: [],
      });
      expect(result).toEqual({ role: "getAll", hookName: "getAllPets" });
    });

    // --- GET nested sub-resource where the compound entity name is split
    //     across the path by a parent path param (e.g. policyVersion under
    //     /policy/{policyId}/version). The trailing "version" completes the
    //     entity name and must NOT be treated as a custom sub-path action. ---

    it("resolves GET /policy/{policyId}/version/{versionId} as get for split compound entity policyVersion", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyVersion",
        method: "get",
        path: "/api/v1/admin/policy/{policyId}/version/{versionId}",
        pathParams: ["policyId", "versionId"],
      });
      expect(result).toEqual({ role: "get", hookName: "getPolicyVersion" });
    });

    // --- GET where the entity's own leading word is also a segment of the API root.
    //     `apiClient` splits to prefixes { "api" }, and every Boot path starts `/api/v1/…`, so
    //     the prefix fallback matched the root and read the rest of the base path as an action.
    //     The entity then had no `get` role at all: no detail widget, no CRUD page, and a page
    //     barrel that rendered to nothing while the run reported success. ---

    it("resolves GET /{id} as get when the entity's first word is also the API root segment", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "apiClient",
        method: "get",
        path: "/api/v1/admin/service-account/{apiClientId}",
        pathParams: ["apiClientId"],
      });
      expect(result).toEqual({ role: "get", hookName: "getApiClient" });
    });

    it("resolves the same for the longer entities sharing that first word", () => {
      expect(
        simplixBootNaming.resolveOperation({
          ...baseContext,
          entityName: "apiClientCall",
          method: "get",
          path: "/api/v1/admin/service-account-call/{apiClientCallId}",
          pathParams: ["apiClientCallId"],
        }),
      ).toEqual({ role: "get", hookName: "getApiClientCall" });

      expect(
        simplixBootNaming.resolveOperation({
          ...baseContext,
          entityName: "apiClientSecretChange",
          method: "get",
          path: "/api/v1/admin/service-account-secret-change/{id}",
          pathParams: ["id"],
        }),
      ).toEqual({ role: "get", hookName: "getApiClientSecretChange" });
    });

    it("still reads a genuine sub-path action for such an entity", () => {
      // The guard removes the API root from the candidates, not the fallback itself: a real
      // action after the entity's own segment is still an action.
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "apiClient",
        method: "get",
        path: "/api/v1/admin/api-client/statistics",
        pathParams: [],
      });
      expect(result).toEqual({ role: "statistics", hookName: "getApiClientStatistics" });
    });

    it("resolves GET /policy/{policyId}/version as getAll for split compound entity policyVersion", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyVersion",
        method: "get",
        path: "/api/v1/admin/policy/{policyId}/version",
        pathParams: ["policyId"],
      });
      expect(result).toEqual({ role: "getAll", hookName: "getAllPolicyVersions" });
    });

    // --- GET sub-path action with item/collection siblings: the item variant
    //     (trailing path param) must be distinct from the collection variant,
    //     which otherwise collapses to the same hook name. ---

    it("resolves GET /user/me/social-connections as collection sub-path action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "user",
        method: "get",
        path: "/api/v1/user/me/social-connections",
        pathParams: [],
      });
      expect(result).toEqual({ role: "meSocialConnections", hookName: "getUserMeSocialConnections" });
    });

    it("resolves GET /user/me/social-connections/{provider} as distinct item sub-path action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "user",
        method: "get",
        path: "/api/v1/user/me/social-connections/{provider}",
        pathParams: ["provider"],
      });
      expect(result).toEqual({
        role: "meSocialConnectionsByProvider",
        hookName: "getUserMeSocialConnectionsByProvider",
      });
    });

    // --- POST patterns ---

    it("resolves POST /create as create", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "post",
        path: "/api/v1/pet/create",
        pathParams: [],
      });
      expect(result).toEqual({ role: "create", hookName: "createPet" });
    });

    it("resolves POST /search as search", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "post",
        path: "/api/v1/pet/search",
        pathParams: [],
      });
      expect(result).toEqual({ role: "search", hookName: "searchPets" });
    });

    it("resolves POST /{id}/unpair as custom action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "accessPoint",
        method: "post",
        path: "/api/v1/access-point/{id}/unpair",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "unpair", hookName: "unpairAccessPoint" });
    });

    it("resolves POST /{id}/pair/{targetId} as custom action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "accessPoint",
        method: "post",
        path: "/api/v1/access-point/{id}/pair/{targetId}",
        pathParams: ["id", "targetId"],
      });
      expect(result).toEqual({ role: "pair", hookName: "pairAccessPoint" });
    });

    it("resolves POST fallback as create", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "post",
        path: "/api/v1/pet",
        pathParams: [],
      });
      expect(result).toEqual({ role: "create", hookName: "createPet" });
    });

    // --- PUT patterns ---

    it("resolves PUT as update", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "put",
        path: "/api/v1/pet/{id}",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "update", hookName: "updatePet" });
    });

    it("resolves PUT /{id}/zones as custom updateZones action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "floor",
        method: "put",
        path: "/api/v1/floor/{id}/zones",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "updateZones", hookName: "updateZonesFloor" });
    });

    it("resolves PUT /{id}/placements as custom updatePlacements action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "floor",
        method: "put",
        path: "/api/v1/floor/{id}/placements",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "updatePlacements", hookName: "updatePlacementsFloor" });
    });

    // --- DELETE patterns ---

    it("resolves DELETE /{id} as delete", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "delete",
        path: "/api/v1/pet/{id}",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "delete", hookName: "deletePet" });
    });

    it("resolves DELETE /batch as batchDelete", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "delete",
        path: "/api/v1/pet/batch",
        pathParams: [],
      });
      expect(result).toEqual({ role: "batchDelete", hookName: "batchDeletePets" });
    });

    it("resolves DELETE /{id} under a namespaced path as delete", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "product",
        method: "delete",
        path: "/api/v1/licensing/products/{productId}",
        pathParams: ["productId"],
      });
      expect(result).toEqual({ role: "delete", hookName: "deleteProduct" });
    });

    it("resolves DELETE sub-resource /entity/{id}/groups/{groupId}", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "user",
        method: "delete",
        path: "/api/v1/user/{id}/groups/{groupId}",
        pathParams: ["id", "groupId"],
      });
      expect(result).toEqual({ role: "deleteGroups", hookName: "deleteGroupsUser" });
    });

    it("resolves DELETE of an owned singleton as a sub-resource delete", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "userAvatar",
        method: "delete",
        path: "/api/v1/admin/user/account/{userId}/avatar",
        pathParams: ["userId"],
      });
      expect(result).toEqual({ role: "deleteAvatar", hookName: "deleteAvatarUserAvatar" });
    });

    // --- PATCH patterns ---

    it("resolves PATCH /batch as batchUpdate", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "patch",
        path: "/api/v1/pet/batch",
        pathParams: [],
      });
      expect(result).toEqual({ role: "batchUpdate", hookName: "batchUpdatePets" });
    });

    it("resolves PATCH with custom suffix as custom action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "floor",
        method: "patch",
        path: "/api/v1/floor/order",
        pathParams: [],
      });
      expect(result).toEqual({ role: "order", hookName: "orderFloor" });
    });

    it("resolves PATCH /{id}/password as custom action", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "floor",
        method: "patch",
        path: "/api/v1/floor/{id}/password",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "password", hookName: "passwordFloor" });
    });

    it("resolves PATCH /entity (no param) as multiUpdate", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "patch",
        path: "/api/v1/pet",
        pathParams: [],
      });
      expect(result).toEqual({ role: "multiUpdate", hookName: "multiUpdatePets" });
    });

    it("resolves PATCH /{id} as update", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        method: "patch",
        path: "/api/v1/pet/{id}",
        pathParams: ["id"],
      });
      expect(result).toEqual({ role: "update", hookName: "updatePet" });
    });

    // --- GET subpath with mismatched entity name (tag qualifier suffix) ---

    it("resolves GET /policy/summary when entity is policyOverview", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyOverview",
        method: "get",
        path: "/api/v1/policy/summary",
        pathParams: [],
      });
      expect(result).toEqual({ role: "summary", hookName: "getPolicyOverviewSummary" });
    });

    it("resolves GET /policy/health when entity is policyOverview", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyOverview",
        method: "get",
        path: "/api/v1/policy/health",
        pathParams: [],
      });
      expect(result).toEqual({ role: "health", hookName: "getPolicyOverviewHealth" });
    });

    it("resolves GET /policy/recent-activity when entity is policyOverview", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyOverview",
        method: "get",
        path: "/api/v1/policy/recent-activity",
        pathParams: [],
      });
      expect(result).toEqual({ role: "recentActivity", hookName: "getPolicyOverviewRecentActivity" });
    });

    it("resolves GET /policy/relationships when entity is policyOverview", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        entityName: "policyOverview",
        method: "get",
        path: "/api/v1/policy/relationships",
        pathParams: [],
      });
      expect(result).toEqual({ role: "relationships", hookName: "getPolicyOverviewRelationships" });
    });

    // --- Fallback ---

    it("falls back to operationId for unknown methods", () => {
      const result = simplixBootNaming.resolveOperation({
        ...baseContext,
        operationId: "customOp",
        method: "options",
        path: "/api/v1/pet",
        pathParams: [],
      });
      expect(result).toEqual({ role: "customOp", hookName: "customOp" });
    });
  });
});
