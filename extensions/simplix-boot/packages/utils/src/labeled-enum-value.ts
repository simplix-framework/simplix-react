/**
 * A labeled enum value as the Boot backend sends it.
 *
 * The server serializes an enum implementing `LabeledEnum` as an object, not a bare string, so
 * a response field holding one is `LabeledEnumValue<"ACTIVE" | "RETIRED">` rather than the union
 * itself. Comparing such a field to a bare string is a type error, which is the point: it was
 * previously a silent runtime falsehood.
 *
 * The two members are the whole contract. `LabeledEnum` is annotated
 * `@JsonFormat(shape = OBJECT)` with `name()` bound to `value`, and the framework's serde test
 * asserts the serialized object carries exactly `value` and `label`.
 */
export interface LabeledEnumValue<T extends string = string> {
  value: T;
  label: string;
}

/**
 * A record as a request writes it: every labeled enum as its constant, at any depth.
 *
 * A type both a response and a request reach is generated in the response shape, so its enum
 * fields are {@link LabeledEnumValue}. A body built by hand sets the constant, which is what the
 * write takes; `Written<SaveDTO>` is the type of that body, with nothing else about the DTO changed.
 *
 * @typeParam T the generated type the request is declared with
 */
export type Written<T> = T extends LabeledEnumValue<infer E>
  ? E
  : T extends readonly (infer Item)[]
    ? Written<Item>[]
    : T extends object
      ? { [Key in keyof T]: Written<T[Key]> }
      : T;
