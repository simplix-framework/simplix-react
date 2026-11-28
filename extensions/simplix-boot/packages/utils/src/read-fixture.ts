import type { Written } from "./labeled-enum-value.js";

/** A record a fixture may leave fields out of, at any depth. */
export type Sparse<T> = T extends readonly (infer Item)[] ? Sparse<Item>[] : T extends object ? { [Key in keyof T]?: Sparse<T[Key]> } : T;

/**
 * A record as a test writes it: an enum by its constant where the server sends it with its label,
 * and only the fields its case reads.
 *
 * @typeParam T the generated type of the record the server answers with
 */
export type Fixture<T> = Sparse<Written<T>>;

/**
 * Hands a record a test wrote to the code under test as the record the server answered with.
 *
 * A generated response type holds an enum as a labeled value, so a fixture written with the
 * constant does not type-check against it, and a cast at every fixture hides a field the test
 * misspelled. The fixture is checked as {@link Fixture} instead: a wrong constant or an unknown
 * field is a type error. It is sound for code that reads an enum through `resolveBootEnum`, which
 * takes the constant and the labeled value alike.
 *
 * @typeParam T the generated type the code under test reads
 * @param written the record as the test writes it
 * @returns the same record, typed as the server's answer
 */
export function readFixture<T>(written: Fixture<T>): T {
  return written as unknown as T;
}
