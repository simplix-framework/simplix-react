import { slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { mediaEmbedStyle } from "./media-embed.style";

/** Props for the {@link MediaEmbed} component. */
export interface MediaEmbedProps {
  /**
   * `video` renders a native player for a self-hosted stream (playback-end
   * observable); `frame` embeds an external player or document viewer.
   */
  kind: "video" | "frame";
  /** Media/document source URL. */
  src: string;
  /** What the media is, as a screen reader names the frame or the player. */
  title?: string;
  /** Fires when a `video` finishes playing (completion tracking). */
  onEnded?: () => void;
  /** Fires when a `video` cannot be played: a source that did not load, or a codec the browser has none for. */
  onError?: () => void;
  /** Frame height, in CSS pixels or as a CSS length (`70vh`); `video`/16:9 frames size themselves. Defaults to 384 for document frames. */
  height?: number | string;
  /** Render `frame` at a 16:9 aspect (external video embeds); defaults to false. */
  widescreen?: boolean;
  className?: string;
}

/**
 * Bordered media container for in-app content: a native video player for
 * self-hosted streams or an iframe for external embeds and document viewers.
 * Centralizes the border/rounding/aspect handling so call sites never place
 * raw `<video>`/`<iframe>` tags.
 *
 * @example
 * ```tsx
 * <MediaEmbed kind="video" src={signedUrl} onEnded={markWatched} />
 * <MediaEmbed kind="frame" src={youtubeEmbedUrl} widescreen />
 * ```
 */
export function MediaEmbed({
  kind,
  src,
  title,
  onEnded,
  onError,
  height,
  widescreen = false,
  className,
}: MediaEmbedProps) {
  if (kind === "video") {
    return (
      <video
        src={src}
        controls
        playsInline
        aria-label={title}
        onEnded={onEnded}
        onError={onError}
        className={cn("w-full", className)}
        style={height ? { height } : undefined}
        {...slotAttributes(mediaEmbedStyle, {})}
      />
    );
  }
  return (
    <iframe
      src={src}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      className={cn("w-full", widescreen && "aspect-video", className)}
      style={!widescreen ? { height: height ?? 384 } : undefined}
      {...slotAttributes(mediaEmbedStyle, {})}
    />
  );
}
