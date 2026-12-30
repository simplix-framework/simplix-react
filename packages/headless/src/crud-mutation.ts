/** Minimal mutation shape consumed by form submit helpers on every platform. */
export interface CrudMutation<TInput> {
  /** Trigger the mutation with the given input; `onError` is told when the server refuses it. */
  mutate: (input: TInput, options?: { onSuccess?: () => void; onError?: (error: unknown) => void }) => void;
  /** Promise-based mutation trigger for error handling. */
  mutateAsync: (input: TInput) => Promise<unknown>;
  /** Whether the mutation is currently in flight. */
  isPending: boolean;
}

/** What a delete that succeeded tells whoever refreshes the reads after it. */
export interface DeletedRecord {
  /** The key of the record that is gone. */
  readonly deletedId: string | number;
}
