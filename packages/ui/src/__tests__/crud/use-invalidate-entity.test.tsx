// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { type InvalidateEntity, useInvalidateEntity } from "../../crud/form/use-invalidate-entity";

afterEach(cleanup);

const PETS = "/api/v1/pet";
const READS: Readonly<Record<string, readonly unknown[]>> = {
  list: [`${PETS}/search`, { page: 7, "name.contains": "p1" }],
  open: [`${PETS}/p1`],
  usages: [`${PETS}/p1/usages`],
  impact: [`${PETS}/deletion-impact`, { petIds: ["p1"] }],
  litter: [`${PETS}/search`, { "parentId.equals": "p1" }],
  namesake: [`${PETS}/p10`],
  other: ["/api/v1/shop/p1", { petId: "p1" }],
};

/** Reads a list, two records and the usages of the first, as a list with a record open beside it does. */
async function standing() {
  const asked: string[] = [];
  let invalidate: InvalidateEntity = () => Promise.resolve();
  function Reads() {
    invalidate = useInvalidateEntity(PETS);
    for (const [name, queryKey] of Object.entries(READS)) {
      // eslint-disable-next-line react-hooks/rules-of-hooks -- the reads are the same at every drawing
      useQuery({ queryKey, queryFn: () => { asked.push(name); return name; }, staleTime: Infinity });
    }
    return null;
  }
  const client = new QueryClient();
  await act(async () => {
    render(<QueryClientProvider client={client}><Reads /></QueryClientProvider>);
  });
  asked.length = 0;
  return {
    client,
    after: async (run: (one: InvalidateEntity) => Promise<void>) => {
      await act(() => run(invalidate));
      return [...asked].sort();
    },
  };
}

describe("useInvalidateEntity", () => {
  it("asks for every read of the entity again", async () => {
    const { after } = await standing();
    expect(await after((invalidate) => invalidate())).toEqual(["impact", "list", "litter", "namesake", "open", "usages"]);
  });

  it("asks no more for a record just deleted, by its address or by a parameter, and holds its reads as old", async () => {
    const { after, client } = await standing();
    expect(await after((invalidate) => invalidate({ deletedId: "p1" }))).toEqual(["list", "litter", "namesake"]);
    expect([READS.open, READS.usages, READS.impact, READS.other].map((queryKey) => client.getQueryState(queryKey)?.isInvalidated)).toEqual([true, true, true, false]);
  });

  it("asks again for a list narrowed to the deleted record, which is a list still", async () => {
    const { after, client } = await standing();
    expect(await after((invalidate) => invalidate({ deletedId: "p1" }))).toContain("litter");
    expect(client.getQueryState(READS.litter)?.isInvalidated).toBe(false);
  });

  it("takes no number of a list for the key of the record", async () => {
    const { after } = await standing();
    expect(await after((invalidate) => invalidate({ deletedId: 7 }))).toHaveLength(6);
  });

  it("asks for all of them where a delete was refused, and where a mutation hands its answer", async () => {
    const refused = await standing();
    expect(await refused.after((invalidate) => invalidate(undefined))).toHaveLength(6);
    cleanup();
    const answered = await standing();
    // A mutation calls its `onSettled` with what the server answered, which names no deleted record.
    expect(await answered.after((invalidate) => {
      const onSettled: (data: { id: string }) => unknown = invalidate;
      return onSettled({ id: "p1" }) as Promise<void>;
    })).toHaveLength(6);
  });
});
