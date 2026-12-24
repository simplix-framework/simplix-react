import { describe, expect, it } from "vitest";

import { crudPageTemplate, detailTemplate, formTemplate, treeCrudPageTemplate } from "../templates/ui/index.js";
import { renderTemplate } from "../utils/template.js";

/** The context of an entity with every operation, as the scaffold command hands it to the screens. */
const ctx = {
  EntityPascal: "Product",
  entityKebab: "product",
  entity: "product",
  entityPath: "/api/v1/product",
  packageName: "@myapp/domain-product",
  moduleNamespace: "catalog",
  rowIdField: "productId",
  hasList: true,
  hasForm: true,
  hasDetail: true,
  hasCreate: true,
  hasUpdate: true,
  hasDelete: true,
  hookGet: "useGetProduct",
  hookCreate: "useCreateProduct",
  hookUpdate: "useUpdateProduct",
  hookDelete: "useDeleteProduct",
  deletePathParam: "productId",
  fields: [],
  detailFields: [],
  listFields: [],
};

describe("a generated page after a create", () => {
  it("opens the record it created, and its list when the create named none", () => {
    const page = renderTemplate(crudPageTemplate, ctx);
    expect(page).toContain('const id = createdRecordId(created, "productId");');
    expect(page).toContain("if (id) showDetail(id);\n    else showList();");
    // Both presentations of the new form: the full page and the panel beside the list.
    expect(page.match(/onSuccess=\{openCreated\}/g)).toHaveLength(2);
    expect(page).not.toContain("onSuccess={showList}");
    expect(page).toMatch(/import \{[^}]*\bcreatedRecordId\b[^}]*\} from "@simplix-react\/ui";/);
  });

  it("opens the created record of a tree, after the parent it was added under is put away", () => {
    const page = renderTemplate(treeCrudPageTemplate, ctx);
    expect(page).toContain('const id = createdRecordId(created, "productId");');
    expect(page.match(/onSuccess=\{\(created\) => \{ setNewParentId\(null\); openCreated\(created\); \}\}/g)).toHaveLength(2);
    expect(page).toMatch(/import \{[^}]*\bcreatedRecordId\b[^}]*\} from "@simplix-react\/ui";/);
  });

  it("returns to the list where the page draws no record", () => {
    for (const template of [crudPageTemplate, treeCrudPageTemplate]) {
      const page = renderTemplate(template, { ...ctx, hasDetail: false });
      expect(page).not.toContain("createdRecordId");
      expect(page).not.toContain("openCreated");
    }
    expect(renderTemplate(crudPageTemplate, { ...ctx, hasDetail: false }).match(/onSuccess=\{showList\}/g)).toHaveLength(2);
  });

  it("leaves a page that creates nothing as it was", () => {
    for (const template of [crudPageTemplate, treeCrudPageTemplate]) {
      const page = renderTemplate(template, { ...ctx, hasCreate: false });
      expect(page).not.toContain("createdRecordId");
      expect(page).not.toContain("openCreated");
    }
  });

  it("is told what the save answered by the form", () => {
    const form = renderTemplate(formTemplate, ctx);
    expect(form).toContain("onSuccess?: (saved?: unknown) => void;");
  });
});

describe("a generated record and form whose read failed", () => {
  it("say that the read failed and offer to read again, in the record", () => {
    const detail = renderTemplate(detailTemplate, ctx);
    expect(detail).toContain("const { data, isLoading, isError, refetch } = useGetProduct(");
    expect(detail).toContain('<QueryFallback isLoading={isLoading} isError={isError} onRetry={() => void refetch()} notFoundMessage="Product not found." />');
  });

  it("say that the read failed and offer to read again, in the edit form", () => {
    const form = renderTemplate(formTemplate, ctx);
    expect(form).toContain("const { data, isLoading, isError, refetch } = isEdit ? (useGetProduct(");
    expect(form).toContain(": { data: null, isLoading: false, isError: false, refetch: () => {} };");
    expect(form).toContain('<QueryFallback isLoading={isLoading} isError={isError} onRetry={() => void refetch()} notFoundMessage="Product not found." />');
  });

  it("compile where the domain gives no read hook yet", () => {
    const detail = renderTemplate(detailTemplate, { ...ctx, hookGet: undefined });
    expect(detail).toContain("const isError = false;");
    expect(detail).toContain("const refetch = () => {};");
    const form = renderTemplate(formTemplate, { ...ctx, hookGet: undefined });
    expect(form).toContain("const isError = false;");
    expect(form).toContain("const refetch = () => {};");
  });
});
