/** An object a create can answer with, read by key. */
type Answer = Readonly<Record<string, unknown>>;

function isAnswer(value: unknown): value is Answer {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function idOf(value: unknown): string | undefined {
  if (typeof value === "string") return value === "" ? undefined : value;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : undefined;
  return undefined;
}

/**
 * The id of the record a create answered with, as the address of its record takes it.
 *
 * A page that opens the record it has just created reads the id here and falls back to its list
 * when there is none: a create that answers nothing, or with a shape that names no record, returns
 * `undefined` instead of an address that opens no record.
 *
 * @remarks
 * The id is read from the answer itself, and from the object under its `data` or its `body` when
 * the answer does not hold the field: a hook that hands back the response as the server sent it
 * (`{ data, status }`, or an envelope with a `body`) still names the record it created.
 *
 * @param created what the create mutation resolved with
 * @param idField the field of the record that holds its id (`productId`)
 * @returns the id as text, or `undefined` when the answer names no record
 *
 * @example
 * ```tsx
 * renderNew={() => (
 *   <ProductForm
 *     onSuccess={(created) => {
 *       const id = createdRecordId(created, "productId");
 *       if (id) showDetail(id);
 *       else showList();
 *     }}
 *   />
 * )}
 * ```
 */
export function createdRecordId(created: unknown, idField: string): string | undefined {
  if (!isAnswer(created)) return undefined;
  const own = idOf(created[idField]);
  if (own !== undefined) return own;
  for (const key of ["data", "body"] as const) {
    const inner = created[key];
    if (isAnswer(inner)) {
      const id = idOf(inner[idField]);
      if (id !== undefined) return id;
    }
  }
  return undefined;
}
