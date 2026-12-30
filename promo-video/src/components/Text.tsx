import React from "react";
import {spring, useCurrentFrame, useVideoConfig} from "remotion";
import {SPRING} from "../theme";

type WordRevealProps = {
  text: string;
  delay?: number;
  stagger?: number;
  /** Tinggi awal relatif terhadap tinggi baris (persen). */
  from?: number;
  config?: (typeof SPRING)[keyof typeof SPRING];
  style?: React.CSSProperties;
};

/**
 * Reveal per kata di dalam mask: kata naik dari bawah garis dasar dengan spring,
 * menghasilkan tipografi kinetik yang tetap terbaca (tanpa blur per kata).
 */
export const WordReveal: React.FC<WordRevealProps> = ({
  text,
  delay = 0,
  stagger = 4,
  from = 108,
  config = SPRING.snappy,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <span
      style={{
        display: "inline-flex",
        flexWrap: "wrap",
        justifyContent: "center",
        ...style,
      }}
    >
      {text.split(" ").map((word, index) => {
        const progress = spring({
          frame: frame - delay - index * stagger,
          fps,
          config,
        });
        return (
          <span
            key={`${word}-${index}`}
            style={{
              display: "inline-block",
              overflow: "hidden",
              paddingBottom: "0.12em",
              marginBottom: "-0.12em",
              marginRight: index === text.split(" ").length - 1 ? 0 : "0.26em",
            }}
          >
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - progress) * from}%)`,
                willChange: "transform",
              }}
            >
              {word}
            </span>
          </span>
        );
      })}
    </span>
  );
};

type FadeUpProps = {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: React.CSSProperties;
};

export const FadeUp: React.FC<FadeUpProps> = ({
  children,
  delay = 0,
  distance = 26,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const progress = spring({
    frame: frame - delay,
    fps,
    config: SPRING.soft,
  });

  return (
    <div
      style={{
        opacity: Math.min(1, Math.max(0, progress)),
        transform: `translateY(${(1 - progress) * distance}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
