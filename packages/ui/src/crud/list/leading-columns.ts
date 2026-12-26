/**
 * The columns in the order a table of this width draws them: the ones that lead below it
 * (`leadsBelow`) first, each group in its declared order. A width of 0 is a table not measured yet,
 * which draws the declared order.
 *
 * @param columns - The columns drawn, in the order they are declared.
 * @param width - The width of the table's container in px.
 */
export function leadingFirst<C extends { readonly leadsBelow?: number }>(columns: readonly C[], width: number): readonly C[] {
  const leads = (column: C) => width > 0 && column.leadsBelow !== undefined && width < column.leadsBelow;
  return columns.some(leads) ? [...columns.filter(leads), ...columns.filter((column) => !leads(column))] : columns;
}
