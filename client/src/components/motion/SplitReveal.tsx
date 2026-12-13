import type { CSSProperties, ElementType } from "react";

/**
 * Text reveal: every word rises out of its own clipping mask with a small stagger.
 * Change `replayKey` (e.g. the station id) to play it again for new content.
 */
export function SplitReveal({
  text,
  as: Tag = "span",
  className = "",
  delay = 0,
  step = 55,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  step?: number;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Tag className={`aw-split ${className}`}>
      {/* Screen readers and copy-paste get the plain sentence; the animated words are decoration. */}
      <span className="aw-sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <span key={`${word}-${index}`}>
            {index > 0 && " "}
            <span className="aw-split-mask">
              <span className="aw-split-word" style={{ "--aw-delay": `${delay + index * step}ms` } as CSSProperties}>
                {word}
              </span>
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
}
