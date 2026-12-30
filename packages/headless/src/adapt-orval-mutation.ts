import type { CrudMutation, DeletedRecord } from "./crud-mutation";

/**
 * Loose mutation shape that accepts any Orval-generated hook result.
 * Orval hooks return concretely typed `mutate` signatures (e.g. `{ petId: number }`)
 * that are incompatible with generic `Record<string, unknown>` due to contravariance.
 * We use `any` at this adapter boundary intentionally.
 */
export interface OrvalMutationLike {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mutate: (...args: any[]) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mutateAsync: (...args: any[]) => Promise<any>;
  isPending: boolean;
}

/**
 * Adapts an Orval **create** mutation (`mutate({ data: T })`) to the
 * {@link CrudMutation} interface (`mutate(values)`).
 */
export function adaptOrvalCreate<T>(
  mutation: OrvalMutationLike,
  opts?: { onSettled?: () => void },
): CrudMutation<T> {
  return {
    mutate: (values, options) =>
      mutation.mutate({ data: values }, { ...options, onSettled: opts?.onSettled }),
    mutateAsync: (values) =>
      mutation.mutateAsync({ data: values }, { onSettled: opts?.onSettled }),
    isPending: mutation.isPending,
  };
}

/**
 * Adapts an Orval **update** mutation to the {@link CrudMutation} interface
 * (`mutate({ id, dto })`).
 *
 * - With `pathParam`: sends `{ [pathParam]: id, data: { [pathParam]: id, ...dto } }` —
 *   the id is mirrored into the body because update DTOs commonly declare the
 *   id field as required, while form values only carry editable fields.
 * - Without `pathParam`: sends `{ data: dto }` (body-only update)
 *
 * @param mutation - Orval update mutation hook result
 * @param pathParam - The path parameter name used by Orval (e.g. `"petId"`).
 *   Omit for endpoints that identify the resource via the request body.
 */
export function adaptOrvalUpdate<T, TId = string>(
  mutation: OrvalMutationLike,
  pathParam?: string,
  opts?: { onSettled?: () => void },
): CrudMutation<{ id: TId; dto: T }> {
  const withId = (id: TId, dto: T) =>
    pathParam ? { ...(dto as Record<string, unknown>), [pathParam]: id } : dto;
  return {
    mutate: ({ id, dto }, options) =>
      pathParam
        ? mutation.mutate({ [pathParam]: id, data: withId(id, dto) }, { ...options, onSettled: opts?.onSettled })
        : mutation.mutate({ data: dto }, { ...options, onSettled: opts?.onSettled }),
    mutateAsync: ({ id, dto }) =>
      pathParam
        ? mutation.mutateAsync({ [pathParam]: id, data: withId(id, dto) }, { onSettled: opts?.onSettled })
        : mutation.mutateAsync({ data: dto }, { onSettled: opts?.onSettled }),
    isPending: mutation.isPending,
  };
}

/**
 * Adapts an Orval **delete** mutation (`mutate({ [pathParam]: id })`) to the
 * {@link CrudMutation} interface (`mutate(id)`).
 *
 * @param mutation - Orval delete mutation hook result
 * @param pathParam - The path parameter name used by Orval (e.g. `"petId"`)
 * @param opts - `onSettled` runs once the delete ended. One that succeeded names the record that
 *   is gone, so a refresh such as `useInvalidateEntity` of `@simplix-react/ui` does not ask for it
 *   again; a refused one names none.
 */
export function adaptOrvalDelete<TId extends string | number = string | number>(
  mutation: OrvalMutationLike,
  pathParam: string,
  opts?: { onSettled?: (deleted?: DeletedRecord) => void },
): CrudMutation<TId> {
  const settled = (id: TId) =>
    opts?.onSettled && ((_data: unknown, error: unknown) => opts.onSettled?.(error ? undefined : { deletedId: id }));
  return {
    mutate: (id, options) =>
      mutation.mutate({ [pathParam]: id }, { ...options, onSettled: settled(id) }),
    mutateAsync: (id) =>
      mutation.mutateAsync({ [pathParam]: id }, { onSettled: settled(id) }),
    isPending: mutation.isPending,
  };
}

/**
 * Adapts an Orval **order** mutation to produce a reorder callback.
 * Transforms reordered data into `[{ [idField]: id, [orderField]: index+1 }]`
 * and calls the mutation.
 *
 * @param mutation - Orval order mutation hook result (e.g. `useOrderSite()`)
 * @param idField - Row ID field name (e.g. "id")
 * @param orderField - Order field name (e.g. "displayOrder", "sortOrder")
 */
export function adaptOrvalOrder<T>(
  mutation: OrvalMutationLike,
  idField: string,
  orderField: string,
  opts?: { onSettled?: () => void },
): (items: T[]) => Promise<void> {
  return (items) =>
    new Promise<void>((resolve, reject) => {
      const orderUpdates = items.map((item, index) => ({
        [idField]: (item as Record<string, unknown>)[idField],
        [orderField]: index + 1,
      }));
      mutation.mutate(
        { data: orderUpdates },
        {
          onSuccess: () => resolve(),
          onError: (err: unknown) => reject(err),
          onSettled: opts?.onSettled,
        },
      );
    });
}
