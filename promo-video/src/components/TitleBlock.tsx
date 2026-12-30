import React from "react";
import {COLORS, FONT_STACK, SAFE} from "../theme";
import {FadeUp, WordReveal} from "./Text";

export type TitleLine = {
  text: string;
  color?: string;
  size?: number;
  weight?: number;
};

type TitleBlockProps = {
  lines: TitleLine[];
  sub?: string;
  top?: number;
  delay?: number;
  subDelay?: number;
};

/**
 * Blok judul seragam untuk semua scene: baris pertama kecil (eyebrow),
 * baris kedua besar beraksen limau, lalu subteks abu-abu.
 */
export const TitleBlock: React.FC<TitleBlockProps> = ({
  lines,
  sub,
  top = SAFE.top,
  delay = 4,
  subDelay = 14,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: SAFE.side,
        right: SAFE.right,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        fontFamily: FONT_STACK,
      }}
    >
      {lines.map((line, index) => (
        <WordReveal
          key={line.text}
          text={line.text}
          delay={delay + index * 5}
          stagger={3}
          style={{
            fontSize: line.size ?? (index === 0 ? 58 : 86),
            fontWeight: line.weight ?? (index === 0 ? 700 : 800),
            color: line.color ?? (index === 0 ? "rgba(255,255,255,0.92)" : COLORS.lime),
            letterSpacing: index === 0 ? "-0.02em" : "-0.045em",
            lineHeight: 1.06,
            marginTop: index === 0 ? 0 : 4,
          }}
        />
      ))}
      {sub ? (
        <FadeUp delay={subDelay} distance={22} style={{marginTop: 22}}>
          <div
            style={{
              fontSize: 36,
              fontWeight: 500,
              lineHeight: 1.42,
              color: COLORS.muted,
              letterSpacing: "-0.01em",
              maxWidth: 820,
              whiteSpace: "pre-line",
            }}
          >
            {sub}
          </div>
        </FadeUp>
      ) : null}
    </div>
  );
};
