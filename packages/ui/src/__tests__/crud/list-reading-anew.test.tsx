// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CrudList } from "../../crud/list/crud-list";
import { useCrudList, type ListHook } from "../../crud/list/use-crud-list";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
  useGroupedFigure: () => (figure: number | undefined) => figure?.toLocaleString("en"),
}));

// jsdom measures nothing, so the width that decides between the table and the cards is set here.
const width = vi.hoisted(() => ({ px: 1200 }));
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => width.px }));

afterEach(() => {
  cleanup();
  width.px = 1200;
});

interface Row {
  id: string;
}

interface Page {
  rows: Row[];
  total: number;
}

/** A server that answers a request only when the test says so, read through React Query as an application reads it. */
function heldServer() {
  const waiting: { params: unknown; answer: (page: Page) => void; refuse: (error: Error) => void }[] = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const useList: ListHook<Row> = (params) => {
    const query = useQuery<Page>({
      queryKey: ["rows", params],
      queryFn: () => new Promise((answer, refuse) => waiting.push({ params, answer, refuse })),
      placeholderData: (previous) => previous,
    });
    return {
      data: query.data?.rows,
      total: query.data?.total,
      isLoading: query.isLoading,
      error: query.error,
      isPlaceholderData: query.isPlaceholderData,
      answeredAt: query.error && query.data ? query.dataUpdatedAt : undefined,
      refetch: query.refetch,
    };
  };
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { waiting, useList, wrapper };
}

const PAGE: Page = { rows: [{ id: "1" }, { id: "2" }], total: 45 };

async function answered(options?: Parameters<typeof useCrudList<Row>>[1]) {
  const server = heldServer();
  const { result, rerender } = renderHook(({ scopeKey }: { scopeKey?: string }) => useCrudList<Row>(server.useList, { ...options, scopeKey }), {
    wrapper: server.wrapper,
    initialProps: { scopeKey: "a" },
  });
  await waitFor(() => expect(server.waiting).toHaveLength(1));
  // The first read keeps nothing, so it is the skeleton's to tell.
  expect(result.current.isReadingAnew).toBe(false);
  act(() => server.waiting[0]!.answer(PAGE));
  await waitFor(() => expect(result.current.data).toHaveLength(2));
  return { server, result, rerender };
}

describe("a list whose question changed and has not been answered", () => {
  it.each<[string, (list: ReturnType<typeof useCrudList<Row>>) => void]>([
    ["a filter", (list) => list.filters.commitValue("status.equals", "OPEN")],
    ["a search", (list) => list.filters.setSearch("kim")],
  ])("keeps its rows after %s, and says that they and their total answer the question before", async (_name, change) => {
    const { server, result } = await answered();
    act(() => change(result.current));
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    expect(result.current.data).toEqual(PAGE.rows);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isReadingAnew).toBe(true);
    expect(result.current.isCountingAnew).toBe(true);

    act(() => server.waiting[1]!.answer({ rows: [{ id: "2" }], total: 1 }));
    await waitFor(() => expect(result.current.isReadingAnew).toBe(false));
    expect(result.current.isCountingAnew).toBe(false);
    expect(result.current.data).toEqual([{ id: "2" }]);
  });

  it.each<[string, (list: ReturnType<typeof useCrudList<Row>>) => void]>([
    ["the page", (list) => list.pagination.setPage(2)],
    ["the page size", (list) => list.pagination.setPageSize(20)],
    ["the sort", (list) => list.sort.setSort("name", "desc")],
  ])("keeps the total it knows after %s, which decides only which of the rows are drawn", async (_name, change) => {
    const { server, result } = await answered();
    act(() => change(result.current));
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    expect(result.current.isReadingAnew).toBe(true);
    expect(result.current.isCountingAnew).toBe(false);
    expect(result.current.pagination.total).toBe(45);
  });

  it("counts anew where a page was turned over a filter that was not answered yet", async () => {
    const { server, result } = await answered();
    act(() => result.current.filters.commitValue("status.equals", "OPEN"));
    act(() => result.current.pagination.setPage(2));
    await waitFor(() => expect(server.waiting.length).toBeGreaterThan(1));
    expect(result.current.isCountingAnew).toBe(true);
  });

  it("counts anew where the page moved the list to another scope", async () => {
    const server = heldServer();
    const { result, rerender } = renderHook(
      ({ scope }: { scope: string }) => useCrudList<Row>((params) => server.useList({ ...params, filters: { ...(params?.filters as Record<string, unknown>), scope } }), { scopeKey: scope }),
      { wrapper: server.wrapper, initialProps: { scope: "a" } },
    );
    await waitFor(() => expect(server.waiting).toHaveLength(1));
    act(() => server.waiting[0]!.answer(PAGE));
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    rerender({ scope: "b" });
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    expect(result.current.isReadingAnew).toBe(true);
    expect(result.current.isCountingAnew).toBe(true);
  });

  it("says nothing of the same request sent again", async () => {
    const { server, result } = await answered();
    act(() => void result.current.retry?.());
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    expect(result.current.isReadingAnew).toBe(false);
    expect(result.current.isCountingAnew).toBe(false);
  });

  it("leaves a read that failed to its own state", async () => {
    const { server, result } = await answered();
    act(() => result.current.filters.commitValue("status.equals", "OPEN"));
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    act(() => server.waiting[1]!.refuse(new Error("refused")));
    await waitFor(() => expect(result.current.emptyReason).toBe("error"));
    expect(result.current.isReadingAnew).toBe(false);
    expect(result.current.isCountingAnew).toBe(false);
  });

  it("is quiet over a list hook that does not say so", () => {
    const { result } = renderHook(() => useCrudList<Row>(() => ({ data: PAGE.rows, total: 45, isLoading: false, error: null })));
    expect(result.current.isReadingAnew).toBe(false);
    expect(result.current.isCountingAnew).toBe(false);
  });
});

describe("CrudList.Table over the rows of the question before", () => {
  const view = () => document.querySelector('[data-slot="crud-list-view"]')!;
  const draw = (props: { busy?: boolean; data?: Row[]; emptyReason?: "no-filter" | null; onRowClick?: (row: Row) => void }) => (
    <CrudList>
      <CrudList.Table<Row> rowId={(row) => row.id} emptyReason={null} cardBreakpoint={640} cardTitle={({ row }) => <span>{row.id}</span>} data={PAGE.rows} {...props}>
        <CrudList.Column<Row> field="id" header="Id" />
      </CrudList.Table>
    </CrudList>
  );

  it.each([
    ["the table", 1200],
    ["the cards", 400],
  ])("marks %s busy and keeps its rows pressable", (_name, px) => {
    width.px = px;
    const onRowClick = vi.fn();
    const { rerender } = render(draw({ onRowClick }));
    expect(view().getAttribute("aria-busy")).toBeNull();
    expect(view().getAttribute("data-busy")).toBe("false");

    rerender(draw({ onRowClick, busy: true }));
    expect(view().getAttribute("aria-busy")).toBe("true");
    expect(view().getAttribute("data-busy")).toBe("true");
    act(() => screen.getByText("2").click());
    expect(onRowClick).toHaveBeenCalledWith(PAGE.rows[1]);

    rerender(draw({ onRowClick, busy: false }));
    expect(view().getAttribute("aria-busy")).toBeNull();
  });

  it("waits as for its first answer where it had no rows to keep, and never says that nothing matches", () => {
    const { rerender } = render(draw({ data: [], emptyReason: "no-filter" }));
    expect(view()).toBeNull();
    rerender(draw({ data: [], emptyReason: "no-filter", busy: true }));
    // The skeleton of a first read: rows with nothing in them, and no mark of rows kept.
    expect(view().querySelectorAll("tbody tr").length).toBeGreaterThan(0);
    expect(view().getAttribute("aria-busy")).toBeNull();
  });
});

describe("a list that was read and could not be read again", () => {
  it("keeps its rows and its total, says when they were read, and stops saying so once a read answers", async () => {
    const { server, result } = await answered();
    expect(result.current.answeredAt).toBeUndefined();
    const before = Date.now();
    let asked: unknown;
    act(() => {
      asked = result.current.retry!();
    });
    await waitFor(() => expect(server.waiting).toHaveLength(2));
    act(() => server.waiting[1]!.refuse(new Error("no answer")));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    // What the retry answers ends with the read, so a button can wait for it.
    await expect(asked).resolves.toBeDefined();
    expect(result.current.data).toEqual(PAGE.rows);
    expect(result.current.pagination.total).toBe(45);
    expect(result.current.emptyReason).toBeNull();
    expect(result.current.answeredAt).toBeLessThanOrEqual(before);
    const stood = result.current.answeredAt;

    // Asked again, the old rows are old until the answer is there.
    act(() => void result.current.retry!());
    await waitFor(() => expect(server.waiting).toHaveLength(3));
    expect(result.current.answeredAt).toBe(stood);
    act(() => server.waiting[2]!.answer({ rows: [{ id: "3" }], total: 46 }));
    await waitFor(() => expect(result.current.answeredAt).toBeUndefined());
    expect(result.current.error).toBeNull();
    expect(result.current.data).toEqual([{ id: "3" }]);
  });
});
