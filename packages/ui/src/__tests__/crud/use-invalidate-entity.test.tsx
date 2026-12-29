// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { type InvalidateEntity, useInvalidateEntity } from "../../crud/form/use-invalidate-entity";

afterEach(cleanup);

const PETS = "/api/v1/pet";
const READS = { list: `${PETS}/search`, open: `${PETS}/p1`, usages: `${PETS}/p1/usages`, namesake: `${PETS}/p10`, other: "/api/v1/shop/p1" };

/** Reads a list, two records and the usages of the first, as a list with a record open beside it does. */
async function standing() {
  const asked: string[] = [];
  let invalidate: InvalidateEntity = () => Promise.resolve();
  function Reads() {
    invalidate = useInvalidateEntity(PETS);
    for (const [name, address] of Object.entries(READS)) {
      // eslint-disable-next-line react-hooks/rules-of-hooks -- the reads are the same at every drawing
      useQuery({ queryKey: [address], queryFn: () => { asked.push(name); return name; }, staleTime: Infinity });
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
    expect(await after((invalidate) => invalidate())).toEqual(["list", "namesake", "open", "usages"]);
  });

  it("asks no more for a record just deleted, and holds its reads as old", async () => {
    const { after, client } = await standing();
    expect(await after((invalidate) => invalidate({ deletedId: "p1" }))).toEqual(["list", "namesake"]);
    expect([READS.open, READS.usages].map((address) => client.getQueryState([address])?.isInvalidated)).toEqual([true, true]);
  });

  it("asks for all of them where a delete was refused, and where a mutation hands its answer", async () => {
    const refused = await standing();
    expect(await refused.after((invalidate) => invalidate(undefined))).toHaveLength(4);
    cleanup();
    const answered = await standing();
    // A mutation calls its `onSettled` with what the server answered, which names no deleted record.
    expect(await answered.after((invalidate) => {
      const onSettled: (data: { id: string }) => unknown = invalidate;
      return onSettled({ id: "p1" }) as Promise<void>;
    })).toHaveLength(4);
  });
});
