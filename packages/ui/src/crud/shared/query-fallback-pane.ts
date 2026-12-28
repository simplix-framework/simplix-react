import { createContext, type ComponentType } from "react";

import type { QueryFallbackProps } from "./query-fallback";

/** What draws a {@link QueryFallback} that stands in the place of a whole pane (a dialog, a side pane, a page). */
export type QueryFallbackPane = ComponentType<QueryFallbackProps>;

/** The pane a {@link QueryFallback} would leave empty, undefined where it stands inside something drawn. */
export const QueryFallbackPaneContext = createContext<QueryFallbackPane | undefined>(undefined);

/**
 * Names what draws a {@link QueryFallback} that takes the place of everything a pane holds.
 *
 * <p>A form returns the fallback until its record is read, so in a pane the fallback is all there is:
 * a spinner or a sentence alone would leave the pane with no title and no way out. A host that opens
 * records in a pane gives a component that draws the state with both. {@link CrudDetail} and
 * {@link CrudForm} take the name away from what they hold, since a fallback inside them has a frame.
 */
export const QueryFallbackPaneProvider = QueryFallbackPaneContext.Provider;
