import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {AllmovaMark} from "../components/AllmovaMark";
import {WordReveal} from "../components/Text";
import {COLORS, FONT_STACK, SPRING} from "../theme";

/** Scene 1 — Hook: tipografi kinetik cepat di atas grid + glow limau. */
export const SceneHook: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const drift = interpolate(frame, [0, 90], [0, -34]);
  const rule = spring({frame: frame - 48, fps, config: SPRING.soft});
  const pulse = 0.05 + Math.sin(frame / 16) * 0.012;

  return (
    <AbsoluteFill style={{alignItems: "center", justifyContent: "center"}}>
      <div
        style={{
          position: "absolute",
          width: 760,
          height: 760,
          opacity: pulse,
          transform: "rotate(-8deg) translateY(-40px)",
        }}
      >
        <AllmovaMark size={760} idPrefix="hook" />
      </div>

      <div
        style={{
          transform: `translateY(${drift}px)`,
          padding: "0 60px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          fontFamily: FONT_STACK,
        }}
      >
        <WordReveal
          text="Gowes, lari, hiking..."
          delay={4}
          stagger={5}
          style={{
            fontSize: 78,
            fontWeight: 800,
            color: COLORS.white,
            letterSpacing: "-0.045em",
            lineHeight: 1.08,
          }}
        />
        <div style={{height: 18}} />
        <WordReveal
          text="tapi rekamannya"
          delay={20}
          stagger={3}
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: COLORS.lime,
            letterSpacing: "-0.045em",
            lineHeight: 1.06,
          }}
        />
        <WordReveal
          text="gitu-gitu aja?"
          delay={28}
          stagger={3}
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: COLORS.lime,
            letterSpacing: "-0.045em",
            lineHeight: 1.06,
          }}
        />
        <div
          style={{
            marginTop: 46,
            width: Math.max(0, rule) * 440,
            height: 6,
            borderRadius: 3,
            background:
              "linear-gradient(90deg, rgba(163,230,53,0), #A3E635 50%, rgba(163,230,53,0))",
            boxShadow: "0 0 24px rgba(163,230,53,0.55)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
