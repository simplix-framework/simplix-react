import { Component, type ComponentType, lazy, type LazyExoticComponent, type ReactNode, Suspense, useEffect } from "react";

/** A component whose code is fetched the first time it is drawn. */
export interface LatePart<C> {
  /** The component to draw. */
  readonly current: () => LazyExoticComponent<Drawable<C>>;
  /** Lets a fetch that failed be made again; nothing is dropped of one on its way or done. */
  readonly again: () => void;
}

// The bound `lazy` itself takes: any props, which the part's own type then states.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Drawable<C> = C extends ComponentType<any> ? C : never;

/**
 * Names a component whose code is a file of its own, for a {@link LatePartSlot} to draw. `lazy` keeps
 * a failure for as long as the page lives, so a part the connection lost once stayed lost on every
 * screen that drew it later. The failed one is kept until {@link LatePart.again} is called, and never
 * replaced as it is drawn: React draws a failed tree once more before it gives up, which would fetch
 * without end.
 *
 * @param load fetches the component
 */
export function latePart<C>(load: () => Promise<C>): LatePart<C> {
  let part: LazyExoticComponent<Drawable<C>> | undefined;
  let lost = false;
  return {
    current: () =>
      (part ??= lazy(() =>
        load().then(
          (component) => ({ default: component as Drawable<C> }),
          (error: unknown) => {
            lost = true;
            throw error;
          },
        ),
      )),
    again: () => {
      if (!lost) return;
      lost = false;
      part = undefined;
    },
  };
}

/** Props for the {@link LatePartSlot} component. */
export interface LatePartSlotProps<C> {
  readonly part: LatePart<C>;
  /** Drawn while the part's code is on its way. */
  readonly pending: ReactNode;
  /**
   * Drawn in the part's place where it could not be fetched or drawn; `retry` fetches it again.
   * `retried` says that it was fetched again and lost again, as a file that a deploy replaced is
   * for as long as this page stands.
   */
  readonly failed: (retry: () => void, retried: boolean) => ReactNode;
  /** Draws the part. */
  readonly children: (part: LazyExoticComponent<Drawable<C>>) => ReactNode;
}

/** Tries once more as the connection comes back, for as long as the failure stands. */
function RetryOnReturn({ retry }: { readonly retry: () => void }) {
  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);
  return null;
}

/**
 * The place of a part whose code comes on its own. The part's failure stays in its place: without a
 * boundary of its own it took the whole screen with it, and everything typed on the form around it.
 */
export class LatePartSlot<C> extends Component<LatePartSlotProps<C>, { readonly lost: boolean; readonly retried: boolean }> {
  constructor(props: LatePartSlotProps<C>) {
    super(props);
    // A form opened after another one lost the part asks for it anew.
    props.part.again();
    this.state = { lost: false, retried: false };
  }

  static getDerivedStateFromError(): { readonly lost: boolean } {
    return { lost: true };
  }

  private readonly retry = (): void => {
    this.props.part.again();
    this.setState({ lost: false, retried: true });
  };

  override render(): ReactNode {
    if (this.state.lost) {
      return (
        <>
          <RetryOnReturn retry={this.retry} />
          {this.props.failed(this.retry, this.state.retried)}
        </>
      );
    }
    return <Suspense fallback={this.props.pending}>{this.props.children(this.props.part.current())}</Suspense>;
  }
}
