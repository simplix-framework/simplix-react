import type { DeletedRecord } from "@simplix-react/headless";
import { type Query, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

/**
 * Whether a query reads under an API prefix: its first key element is a string starting with it.
 *
 * Generated query keys lead with the route (`['/api/v1/company/4']`, `['/api/v1/company/search',
 * params]`), so a prefix is every read of one entity.
 *
 * @param apiPrefix - The entity's base path, such as a generated `<entity>EntityPath`.
 * @returns A predicate for `invalidateQueries`.
 */
export function readsUnder(apiPrefix: string): (query: Query) => boolean {
  return (query) => typeof query.queryKey[0] === "string" && query.queryKey[0].startsWith(apiPrefix);
}

/**
 * Returns a stable callback that invalidates all queries whose first key
 * element starts with the given URL prefix.
 *
 * Returns a Promise that resolves when all matching queries have been
 * refetched. Callers that need to sequence state resets after invalidation
 * (e.g. clearing draft state in inline editors) should `await` the result.
 * Fire-and-forget callers (e.g. `onSettled: invalidate`) are unaffected
 * by the return type change.
 *
 * Works with Orval-generated query keys like:
 * - `['/api/v1/company/4']` (detail)
 * - `['/api/v1/company/search', params]` (list)
 *
 * A Meta-generated domain exports each entity's prefix as `<entity>EntityPath`; pass that rather
 * than typing the route.
 *
 * After a delete, name the record that is gone: its reads are only marked as old, since the record
 * still stands on screen at that moment and the server would answer that it is not found.
 * `adaptOrvalDelete(…, { onSettled: invalidate })` names it by itself.
 */
export function useInvalidateEntity(apiPrefix: string): InvalidateEntity {
  const queryClient = useQueryClient();
  return useCallback(
    (settled?: unknown) => {
      const isRead = readsUnder(apiPrefix);
      if (!isDeletedRecord(settled)) return queryClient.invalidateQueries({ predicate: isRead });
      const isOfRecord = readsOfRecord(`${apiPrefix}/${settled.deletedId}`, String(settled.deletedId));
      const isGone = (query: Query) => isRead(query) && isOfRecord(query);
      void queryClient.invalidateQueries({ predicate: isGone, refetchType: "none" });
      return queryClient.invalidateQueries({ predicate: (query) => isRead(query) && !isGone(query) });
    },
    [queryClient, apiPrefix],
  );
}

/** Asks for the reads of an entity again: all of them, or all but those of a record just deleted. */
export interface InvalidateEntity {
  (): Promise<void>;
  (deleted: DeletedRecord | undefined): Promise<void>;
}

/**
 * Whether a query reads one record: at its own address, at one below it (`/edit`, `/usages`), or at an address
 * of the entity that takes the record's key as a parameter, as the question before a delete asks what it takes away
 * (`/deletion-impact?petIds=…`).
 */
function readsOfRecord(recordPath: string, id: string): (query: Query) => boolean {
  return ({ queryKey: [address, params] }) =>
    typeof address === "string" && (address === recordPath || address.startsWith(`${recordPath}/`) || namesRecord(params, id));
}

/**
 * A parameter that names records: `id`, `petId`, `petIds`. A number under any other name is no key, and a search
 * condition (`petId.equals`) is none either: it narrows a list, which has to be read again to lose the deleted row.
 */
const KEY_PARAMETER = /(?:^id|Id)s?$/;

function namesRecord(params: unknown, id: string): boolean {
  if (typeof params !== "object" || params === null) return false;
  return Object.entries(params).some(([name, value]) => KEY_PARAMETER.test(name) && [value].flat().some((one) => String(one) === id));
}

/** A mutation's own `onSettled` hands its answer where a delete names its record, so the argument is judged by its shape. */
function isDeletedRecord(settled: unknown): settled is DeletedRecord {
  return typeof settled === "object" && settled !== null && "deletedId" in settled;
}
