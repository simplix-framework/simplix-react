import { describe, it, expect } from "vitest";
import { renderTemplate } from "../utils/template.js";
import {
  parseZodType,
  getDefaultValue,
  parseSchemaFields,
} from "../commands/scaffold-crud.js";
import {
  listTemplate,
  formTemplate,
  detailTemplate,
  featureIndexTemplate,
  crudPageTemplate,
  treeCrudPageTemplate,
  hubPageTemplate,
} from "../templates/ui/index.js";

// ── parseZodType ──

describe("parseZodType", () => {
  it("parses z.string()", () => {
    const result = parseZodType("z.string()");
    expect(result.tsType).toBe("string");
    expect(result.formComponent).toBe("TextField");
    expect(result.component).toBe("Text");
  });

  it("parses z.string().email()", () => {
    const result = parseZodType("z.string().email()");
    expect(result.tsType).toBe("string");
    expect(result.inputType).toBe("email");
  });

  it("parses z.string().url()", () => {
    const result = parseZodType("z.string().url()");
    expect(result.inputType).toBe("url");
  });

  it("parses z.string().min(100) as TextareaField", () => {
    const result = parseZodType("z.string().min(100)");
    expect(result.formComponent).toBe("TextareaField");
  });

  it("parses z.string().min(10) as TextField", () => {
    const result = parseZodType("z.string().min(10)");
    expect(result.formComponent).toBe("TextField");
  });

  it("parses z.number()", () => {
    const result = parseZodType("z.number()");
    expect(result.tsType).toBe("number");
    expect(result.formComponent).toBe("NumberField");
    expect(result.component).toBe("Number");
  });

  it("parses z.coerce.number()", () => {
    const result = parseZodType("z.coerce.number()");
    expect(result.tsType).toBe("number");
  });

  it("parses z.boolean()", () => {
    const result = parseZodType("z.boolean()");
    expect(result.tsType).toBe("boolean");
    expect(result.formComponent).toBe("SwitchField");
    expect(result.component).toBe("Boolean");
  });

  it("parses z.date()", () => {
    const result = parseZodType("z.date()");
    expect(result.tsType).toBe("Date");
    expect(result.formComponent).toBe("DateField");
  });

  it("parses z.coerce.date()", () => {
    const result = parseZodType("z.coerce.date()");
    expect(result.tsType).toBe("Date");
  });

  it("parses z.enum([...]) with options", () => {
    const result = parseZodType('z.enum(["active", "inactive", "pending"])');
    expect(result.tsType).toBe('"active" | "inactive" | "pending"');
    expect(result.formComponent).toBe("SelectField");
    expect(result.component).toBe("Select");
    expect(result.options).toEqual(["active", "inactive", "pending"]);
  });

  it("falls back to string for unknown types", () => {
    const result = parseZodType("z.any()");
    expect(result.tsType).toBe("string");
    expect(result.formComponent).toBe("TextField");
  });

  it("handles optional chaining", () => {
    const result = parseZodType("z.number().optional()");
    expect(result.tsType).toBe("number");
  });
});

// ── getDefaultValue ──

describe("getDefaultValue", () => {
  it('returns 0 for number', () => {
    expect(getDefaultValue("number")).toBe("0");
  });

  it('returns false for boolean', () => {
    expect(getDefaultValue("boolean")).toBe("false");
  });

  it('returns new Date() for Date', () => {
    expect(getDefaultValue("Date")).toBe("new Date()");
  });

  it('returns empty string for string', () => {
    expect(getDefaultValue("string")).toBe('""');
  });

  it('returns empty string for unknown types', () => {
    expect(getDefaultValue("unknown")).toBe('""');
  });
});

// ── parseSchemaFields ──

describe("parseSchemaFields", () => {
  it("extracts fields from a simple schema", () => {
    const content = `
      export const productSchema = z.object({
        id: z.string().uuid(),
        name: z.string().min(1),
        price: z.number().min(0),
        active: z.boolean(),
      });
    `;
    const fields = parseSchemaFields(content, "product");
    expect(fields).toHaveLength(4);
    expect(fields.map((f) => f.name)).toEqual(["id", "name", "price", "active"]);
    expect(fields[0].tsType).toBe("string");
    expect(fields[2].tsType).toBe("number");
    expect(fields[3].tsType).toBe("boolean");
  });

  it("skips nested z.object() fields", () => {
    const content = `
      export const petSchema = z.object({
        id: z.coerce.number().int(),
        name: z.string(),
        category: z.object({
          id: z.coerce.number().int(),
          name: z.string(),
        }).optional(),
        tags: z.array(z.object({
          id: z.coerce.number().int(),
          name: z.string(),
        })).optional(),
        status: z.enum(["available", "pending", "sold"]),
      });
    `;
    const fields = parseSchemaFields(content, "pet");
    const names = fields.map((f) => f.name);
    expect(names).toContain("id");
    expect(names).toContain("name");
    expect(names).toContain("status");
    expect(names).not.toContain("category");
    expect(names).not.toContain("tags");
  });

  it("deduplicates fields", () => {
    const content = `
      const petSchema = z.object({
        id: z.string(),
        name: z.string(),
      });
    `;
    const fields = parseSchemaFields(content, "pet");
    const idFields = fields.filter((f) => f.name === "id");
    expect(idFields).toHaveLength(1);
  });

  it("sets enum default to first option", () => {
    const content = `
      const orderSchema = z.object({
        status: z.enum(["placed", "approved", "delivered"]),
      });
    `;
    const fields = parseSchemaFields(content, "order");
    expect(fields[0].defaultValue).toBe('"placed"');
  });

  it("returns empty array if schema not found", () => {
    const content = `export const unrelated = 42;`;
    const fields = parseSchemaFields(content, "product");
    expect(fields).toEqual([]);
  });

  it("handles case-insensitive schema name matching", () => {
    const content = `
      export const UserSchema = z.object({
        id: z.string(),
        email: z.string().email(),
      });
    `;
    const fields = parseSchemaFields(content, "user");
    expect(fields).toHaveLength(2);
    expect(fields[1].inputType).toBe("email");
  });

  it("generates correct capitalizedName and label", () => {
    const content = `
      const itemSchema = z.object({
        firstName: z.string(),
        last_name: z.string(),
      });
    `;
    const fields = parseSchemaFields(content, "item");
    expect(fields[0].capitalizedName).toBe("FirstName");
    expect(fields[0].label).toBe("FirstName");
    expect(fields[1].capitalizedName).toBe("Last_name");
    expect(fields[1].label).toBe("Last name");
  });
});

// ── Template rendering ──

const baseCtx = {
  EntityPascal: "Product",
  entityKebab: "product",
  entity: "product",
  packageName: "@myapp/myapp-domain-product",
  domainCamel: "product",
  fieldNameList: "id, name, price",
  hasList: true,
  hasForm: true,
  hasDetail: true,
  hasCreate: true,
  hasUpdate: true,
  hasDelete: true,
  fields: [
    {
      name: "id",
      capitalizedName: "Id",
      label: "Id",
      tsType: "number",
      formComponent: "NumberField",
      inputType: "number",
      component: "Number",
      options: [],
      defaultValue: "0",
    },
    {
      name: "name",
      capitalizedName: "Name",
      label: "Name",
      tsType: "string",
      formComponent: "TextField",
      inputType: "text",
      component: "Text",
      options: [],
      defaultValue: '""',
    },
    {
      name: "price",
      capitalizedName: "Price",
      label: "Price",
      tsType: "number",
      formComponent: "NumberField",
      inputType: "number",
      component: "Number",
      options: [],
      defaultValue: "0",
    },
  ],
};

// The list row renders only what the list projection returns; the templates take that set
// separately from the write-schema fields the form and detail use.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(baseCtx as any).listFields = (baseCtx as any).fields;

describe("listTemplate", () => {
  it("renders with correct imports", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain('import { Badge, CrudList, DetailFieldWrapper,');
    expect(result).toContain('useCrudList } from "@simplix-react/ui"');
    expect(result).toContain('import { useEntityTranslation, useTranslation } from "@simplix-react/i18n/react"');
  });

  it("renders interface fields", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("id: number;");
    expect(result).toContain("name: string;");
  });

  it("uses useCrudList with mock fallback when hookList not set", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("useCrudList<Product>(useMockList)");
  });

  it("uses adaptOrvalList when hookList is set", () => {
    const result = renderTemplate(listTemplate, { ...baseCtx, hookList: "useListProduct" });
    expect(result).toContain("adaptOrvalList(useListProduct)");
  });

  it("renders CrudList compound components", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("list.filters.search");
    expect(result).toContain("list.filters.setSearch");
    expect(result).toContain("list.sort.field");
    expect(result).toContain("list.selection.selected");
    expect(result).toContain("list.pagination.page");
    expect(result).toContain("list.pagination.totalPages");
    expect(result).toContain("list.emptyReason");
  });

  it("omits a column for a field the list projection does not return", () => {
    // The scaffold's field set comes from the write schema, which is wider than the list row.
    // A column for a field the row lacks compiles to an error the generator reports as success.
    const listOnly = (baseCtx.fields as { name: string }[]).filter((f) => f.name !== "price");
    const result = renderTemplate(listTemplate, { ...baseCtx, listFields: listOnly });

    expect(result).toContain('field="name"');
    expect(result).not.toContain('field="price"');
  });

  it("labels a badge column with its enum when the row type names one", () => {
    const status = {
      name: "status",
      capitalizedName: "Status",
      label: "Status",
      tsType: "string",
      formComponent: "SelectField",
      inputType: "select",
      component: "Select",
      options: ["OPEN", "CLOSED"],
      defaultValue: '""',
      enumTypeName: "ProductStatus",
    };
    const result = renderTemplate(listTemplate, { ...baseCtx, listFields: [status] });

    expect(result).toContain('enumName="ProductStatus"');
    expect(result).toContain("enumLabel={enumLabel}");
  });

  it("leaves a badge column unlabelled when no enum name is known", () => {
    // Without a name there is no message key to look up, so the badge shows the constant
    // rather than a key that would resolve to itself.
    const status = {
      name: "status",
      capitalizedName: "Status",
      label: "Status",
      tsType: "string",
      formComponent: "SelectField",
      inputType: "select",
      component: "Select",
      options: ["OPEN", "CLOSED"],
      defaultValue: '""',
    };
    const result = renderTemplate(listTemplate, { ...baseCtx, listFields: [status] });

    expect(result).toContain('display="badge"');
    expect(result).toContain("width={120}");
    expect(result).not.toContain("enumName=");
  });

  it("uses useEntityTranslation for field labels", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain('useEntityTranslation("product")');
    expect(result).toContain('header={fieldLabel("id")}');
    expect(result).toContain('header={fieldLabel("name")}');
  });

  it("renders CrudList.Column for each field", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain('field="id"');
    expect(result).toContain('field="name"');
    expect(result).toContain('field="price"');
  });

  it("renders mock fallback when no packageName", () => {
    const result = renderTemplate(listTemplate, { ...baseCtx, packageName: null });
    expect(result).toContain("useMockList");
  });

  it("renders mock fallback when packageName set but hookList missing", () => {
    const result = renderTemplate(listTemplate, { ...baseCtx, hookList: null });
    expect(result).toContain("useMockList");
    expect(result).toContain("function useMockList");
  });

  it("renders ProductListProps with actions and onRowClick", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("actions?: RowActionDef<Product>[];");
    expect(result).toContain("actionVariant?: ActionVariant;");
    expect(result).toContain("onRowClick?: (row: Product) => void;");
  });

  it("renders onRowClick prop in CrudList.Table", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("onRowClick={onRowClick}");
  });

  it("renders card content with DetailFieldWrapper for mobile view", () => {
    const result = renderTemplate(listTemplate, baseCtx);
    expect(result).toContain("cardContent");
    expect(result).toContain("DetailFieldWrapper");
  });

  it("imports the list-row DTO and aliases the row type when listRowType is set", () => {
    const result = renderTemplate(listTemplate, { ...baseCtx, listRowType: "ProductListDTO" });
    expect(result).toContain('import type { ProductListDTO } from "@myapp/myapp-domain-product"');
    expect(result).toContain("type Product = ProductListDTO");
    expect(result).not.toContain("id: number;");
    expect(result).toContain("useCrudList<Product>");
  });
});

describe("formTemplate", () => {
  it("renders with correct imports", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain('import { useCallback, useRef, useState, type FormEvent } from "react"');
    expect(result).toContain('SaveButton, useCrudFormSubmit, useIsDirty');
    expect(result).toContain('import { useEntityTranslation, useTranslation } from "@simplix-react/i18n/react"');
  });

  it("renders FormValues interface", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain("export interface ProductFormValues");
    expect(result).toContain("id: number;");
  });

  it("renders values state with useState and updateField callback", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain("const [values, setValues] = useState<Partial<ProductFormValues>>");
    expect(result).toContain("const updateField = useCallback(");
  });

  it("uses useEntityTranslation for field labels", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain('useEntityTranslation("product")');
    expect(result).toContain('label={fieldLabel("id")}');
    expect(result).toContain('label={fieldLabel("name")}');
  });

  it("renders NumberField with null-safe onChange via updateField", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain('(v) => updateField("id", v ?? 0)');
    expect(result).toContain('(v) => updateField("price", v ?? 0)');
  });

  it("renders SaveButton and Button with variant", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain('variant="outline"');
    expect(result).toContain("<SaveButton");
  });

  it("renders enumLabel for SelectField options", () => {
    const ctxWithEnum = {
      ...baseCtx,
      fields: [
        {
          name: "status",
          capitalizedName: "Status",
          label: "Status",
          tsType: '"active" | "inactive"',
          formComponent: "SelectField",
          inputType: "text",
          component: "Select",
          options: ["active", "inactive"],
          defaultValue: '"active"',
        },
      ],
      fieldNameList: "status",
    };
    const result = renderTemplate(formTemplate, ctxWithEnum);
    expect(result).toContain('enumLabel("productStatus", "active")');
    expect(result).toContain('enumLabel("productStatus", "inactive")');
  });

  it("renders CrudForm.Actions with children", () => {
    const result = renderTemplate(formTemplate, baseCtx);
    expect(result).toContain('<CrudForm.Actions spread={!!(onBack || onCancel)}>');
    expect(result).toContain("</CrudForm.Actions>");
  });
});

describe("detailTemplate", () => {
  it("names the audit stamps only where the record declares them", () => {
    // Four of the application's detail DTOs declare neither `createdAt` nor `updatedAt`, and the
    // panel naming them there does not compile.
    const withStamps = renderTemplate(detailTemplate, { ...baseCtx, hasAuditFields: true });
    expect(withStamps).toContain("auditData=");
    expect(withStamps).toContain("displayData.createdAt");

    const without = renderTemplate(detailTemplate, { ...baseCtx, hasAuditFields: false });
    expect(without).not.toContain("auditData=");
    expect(without).not.toContain("displayData.createdAt");
    // The panel itself still renders; only the stamps go.
    expect(without).toContain("<CrudDetail");
  });

  it("renders with correct imports", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("QueryFallback");
    expect(result).toContain("CrudDelete");
    expect(result).toContain("useCrudDeleteDetail");
    expect(result).toContain("CrudDetail");
    expect(result).toContain("DetailFields");
    expect(result).toContain("usePreviousData");
    expect(result).toContain('import { useEntityTranslation, useTranslation } from "@simplix-react/i18n/react"');
  });

  it("uses useEntityTranslation for field labels", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain('useEntityTranslation("product")');
    expect(result).toContain('label={fieldLabel("id")}');
    expect(result).toContain('label={fieldLabel("name")}');
  });

  it("renders DetailFields with Detail prefix", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("DetailFields.DetailNumberField");
    expect(result).toContain("DetailFields.DetailTextField");
  });

  it("renders DefaultActions with edit and delete", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("CrudDetail.DefaultActions");
    expect(result).toContain("onEdit={onEdit}");
    expect(result).toContain("del.requestDelete");
  });

  it("renders CrudDelete confirmation dialog", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("CrudDelete");
    expect(result).toContain("del.open");
    expect(result).toContain("del.onOpenChange");
    expect(result).toContain("deleteMutation.mutate");
  });

  it("includes onEdit when hasUpdate", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("onEdit?: () => void;");
    expect(result).toContain("onEdit={onEdit}");
  });

  it("includes onDeleted when hasDelete", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("onDeleted?: () => void;");
    expect(result).toContain("onSuccess: onDeleted");
  });

  it("includes onClose and onBack props", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("onClose?: () => void;");
    expect(result).toContain("onBack?: () => void;");
  });

  it("omits onEdit when hasUpdate is false", () => {
    const result = renderTemplate(detailTemplate, { ...baseCtx, hasUpdate: false });
    expect(result).not.toContain("onEdit");
  });

  it("renders empty Actions when both hasUpdate and hasDelete are false", () => {
    const result = renderTemplate(detailTemplate, {
      ...baseCtx,
      hasUpdate: false,
      hasDelete: false,
    });
    expect(result).toContain("CrudDetail.DefaultActions");
    expect(result).not.toContain("onEdit");
    expect(result).not.toContain("onDeleted");
  });

  it("uses usePreviousData pattern and passes props to CrudDetail", () => {
    const result = renderTemplate(detailTemplate, baseCtx);
    expect(result).toContain("usePreviousData");
    expect(result).toContain("displayData");
    expect(result).toContain("isLoading={isLoading}");
    expect(result).toContain("header={header}");
    expect(result).toContain("onClose={onClose}");
  });

  it("renders BadgeField with variants and displayValue for enum fields", () => {
    const ctxWithEnum = {
      ...baseCtx,
      fields: [
        {
          name: "status",
          capitalizedName: "Status",
          label: "Status",
          tsType: '"active" | "inactive"',
          formComponent: "SelectField",
          inputType: "text",
          component: "Select",
          options: ["active", "inactive"],
          defaultValue: '"active"',
        },
      ],
    };
    const result = renderTemplate(detailTemplate, ctxWithEnum);
    expect(result).toContain("DetailFields.DetailBadgeField");
    expect(result).toContain('"active": "default"');
    expect(result).toContain('"inactive": "default"');
    expect(result).toContain('displayValue={enumLabel("productStatus", displayData.status)}');
  });
});

describe("featureIndexTemplate", () => {
  it("exports all components when all operations exist", () => {
    const result = renderTemplate(featureIndexTemplate, baseCtx);
    expect(result).toContain("ProductList");
    expect(result).toContain("ProductForm");
    expect(result).toContain("ProductFormValues");
    expect(result).toContain("ProductDetail");
  });

  it("omits list export when hasList is false", () => {
    const result = renderTemplate(featureIndexTemplate, { ...baseCtx, hasList: false });
    expect(result).not.toContain("ProductList");
    expect(result).toContain("ProductForm");
  });

  it("omits form export when hasForm is false", () => {
    const result = renderTemplate(featureIndexTemplate, { ...baseCtx, hasForm: false });
    expect(result).not.toContain("ProductForm");
    expect(result).toContain("ProductList");
  });

  it("omits detail export when hasDetail is false", () => {
    const result = renderTemplate(featureIndexTemplate, { ...baseCtx, hasDetail: false });
    expect(result).not.toContain("ProductDetail");
    expect(result).toContain("ProductList");
  });

  it("renders minimal index when all operations are false", () => {
    const result = renderTemplate(featureIndexTemplate, {
      ...baseCtx,
      hasList: false,
      hasForm: false,
      hasDetail: false,
    });
    expect(result).not.toContain("ProductList");
    expect(result).not.toContain("ProductForm");
    expect(result).not.toContain("ProductDetail");
  });
});

// ── Create-action permission gate ──

describe("create-action permission gate", () => {
  it("gates the crud page's create button on the module's permission subject", () => {
    const result = renderTemplate(crudPageTemplate, baseCtx);
    expect(result).toContain('import { useCan } from "@simplix-react/access/react"');
    expect(result).toContain('import { SUBJECTS } from "../../shared/auth/subjects"');
    expect(result).toContain('const canCreate = useCan("create", SUBJECTS.product)');
    expect(result).toContain("actions: canCreate");
    // Both header variants — page and panel — go through the same gate.
    expect(result.match(/actions: canCreate/g)).toHaveLength(2);
  });

  it("gates both of the tree page's create paths", () => {
    const result = renderTemplate(treeCrudPageTemplate, baseCtx);
    expect(result).toContain('const canCreate = useCan("create", SUBJECTS.product)');
    expect(result).toContain("actions: canCreate");
    // A tree also offers creation per row, which the header gate does not cover.
    expect(result).toContain('...(canCreate ? [{ type: "add-child" as const');
  });

  it("gates the hub page's create button", () => {
    const result = renderTemplate(hubPageTemplate, baseCtx);
    expect(result).toContain('const canCreate = useCan("create", SUBJECTS.product)');
    expect(result).toContain("{canCreate && <Button onClick={onCreateProduct }>");
  });

  it("tells the navigation which forms the page lacks, so an address naming one opens no empty pane", () => {
    for (const template of [crudPageTemplate, treeCrudPageTemplate]) {
      // A page with both forms is laid down as it always was, line for line.
      expect(renderTemplate(template, baseCtx)).toContain('const { t: tUi } = useTranslation("simplix/ui");\n\n  const nav = useCrudNavigation(search, onNavigate);\n');
      expect(renderTemplate(template, { ...baseCtx, hasCreate: false })).toContain("const nav = useCrudNavigation(search, onNavigate, { forms: { new: false } });");
      expect(renderTemplate(template, { ...baseCtx, hasUpdate: false })).toContain("const nav = useCrudNavigation(search, onNavigate, { forms: { edit: false } });");
      expect(renderTemplate(template, { ...baseCtx, hasCreate: false, hasUpdate: false })).toContain("const nav = useCrudNavigation(search, onNavigate, { forms: { new: false, edit: false } });");
    }
  });

  it("leaves no gate behind when the entity has no create operation", () => {
    for (const template of [crudPageTemplate, treeCrudPageTemplate, hubPageTemplate]) {
      const result = renderTemplate(template, { ...baseCtx, hasCreate: false });
      expect(result).not.toContain("useCan");
      expect(result).not.toContain("SUBJECTS");
    }
  });
});
