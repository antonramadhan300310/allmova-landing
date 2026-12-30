import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {AllmovaMark} from "../components/AllmovaMark";
import {FadeUp, WordReveal} from "../components/Text";
import {VIDEO_WORDMARK} from "../brand";
import {COLORS, FONT_STACK, SPRING} from "../theme";

const BUTTON_WIDTH = 664;
const BUTTON_HEIGHT = 124;

/** Scene 6 — Penutup: logo membesar, CTA, dan pill alamat situs. */
export const SceneCta: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const logoIn = spring({frame: frame - 6, fps, config: {damping: 14, mass: 0.9, stiffness: 80}});
  const buttonIn = spring({frame: frame - 34, fps, config: SPRING.snappy});
  const breathe = (Math.sin((frame - 20) / 18) + 1) / 2;
  const shimmer = interpolate(frame, [52, 88], [-320, 760], {
    easing: Easing.inOut(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 570,
          width: 820,
          height: 820,
          marginLeft: -410,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(163,230,53,0.34), rgba(163,230,53,0.10) 52%, transparent 74%)",
          opacity: logoIn * (0.75 + breathe * 0.25),
          transform: `scale(${0.85 + logoIn * 0.15 + breathe * 0.03})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 580,
          width: 620,
          height: 620,
          marginLeft: -310,
          borderRadius: "50%",
          border: "1px solid rgba(163,230,53,0.16)",
          opacity: logoIn,
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 470,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          opacity: Math.min(1, Math.max(0, logoIn)),
          transform: `scale(${0.45 + logoIn * 0.55})`,
        }}
      >
        <AllmovaMark size={240} idPrefix="cta" />
      </div>

      <div
        style={{
          position: "absolute",
          top: 698,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          fontFamily: FONT_STACK,
        }}
      >
        <WordReveal
          text={VIDEO_WORDMARK}
          delay={16}
          stagger={0}
          from={80}
          style={{
            fontSize: 58,
            fontWeight: 800,
            color: COLORS.white,
            letterSpacing: "0.2em",
            paddingLeft: "0.2em",
            transform: "skewX(-8deg)",
          }}
        />
      </div>

      <FadeUp delay={24} distance={16}>
        <div
          style={{
            position: "absolute",
            top: 784,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: FONT_STACK,
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: "0.22em",
            color: "rgba(163,230,53,0.92)",
          }}
        >
          Every Move Matters.
        </div>
      </FadeUp>

      <div
        style={{
          position: "absolute",
          top: 902,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          fontFamily: FONT_STACK,
        }}
      >
        <WordReveal
          text="Download Gratis"
          delay={22}
          stagger={4}
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: COLORS.white,
            letterSpacing: "-0.045em",
            lineHeight: 1.06,
          }}
        />
        <WordReveal
          text="Sekarang"
          delay={30}
          stagger={4}
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: COLORS.white,
            letterSpacing: "-0.045em",
            lineHeight: 1.06,
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          top: 1170,
          left: (1080 - BUTTON_WIDTH) / 2,
          width: BUTTON_WIDTH,
          height: BUTTON_HEIGHT,
          borderRadius: 999,
          background: COLORS.lime,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          overflow: "hidden",
          fontFamily: FONT_STACK,
          opacity: Math.min(1, Math.max(0, buttonIn)),
          transform: `scale(${0.82 + buttonIn * 0.18 + (buttonIn > 1 ? (buttonIn - 1) * 0.1 : 0)})`,
          boxShadow: `0 26px 60px rgba(163,230,53,${0.26 + breathe * 0.12})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: shimmer,
            width: 180,
            transform: "rotate(18deg)",
            background:
              "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)",
          }}
        />
        <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
          <path
            d="M19 7v15"
            stroke={COLORS.ink}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="m12 16 7 7 7-7"
            stroke={COLORS.ink}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 30h20"
            stroke={COLORS.ink}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </svg>
        <span
          style={{
            fontSize: 44,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: COLORS.ink,
          }}
        >
          allmova.vercel.app
        </span>
      </div>

      <FadeUp delay={46} distance={16}>
        <div
          style={{
            position: "absolute",
            top: 1350,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            fontFamily: FONT_STACK,
            fontSize: 28,
            fontWeight: 500,
            color: COLORS.muted,
          }}
        >
          <span>Tersedia untuk Android</span>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              background: "rgba(161,161,170,0.7)",
            }}
          />
          <span>Gratis Tanpa Ribet</span>
        </div>
      </FadeUp>
    </AbsoluteFill>
  );
};
